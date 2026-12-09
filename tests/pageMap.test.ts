/*
 * Copyright 2026 Christian Grobmeier
 * Modifications copyright 2026 arvn
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { describe, expect, it } from "vitest";
import { exportedFountainLines } from "../src/export/exportedText";
import { DEFAULT_CLEAN_EXPORT_OPTIONS_PDF } from "../src/export/fountain";
import { layoutScreenplay } from "../src/export/screenplayLayout";
import {
  buildOutline,
  pageLabel,
  rowsWithPages,
  sceneRows,
} from "../src/scenes/outline";
import { EMPTY_SCENE_FILTERS, sceneFile } from "../src/scenes/model";
import { pageAt, pageFrom, withPages } from "../src/screenplay/pageMap";
import { parseFountain } from "../src/screenplay/parser";
import { calculateStatistics } from "../src/screenplay/statistics";
import {
  formatPageCount,
  formatScreenplayStatus,
} from "../src/screenplay/status";
import { computePageMap, type PageMapRequest } from "../src/workers/pageLayout";

const OPTIONS = {
  cleanExport: DEFAULT_CLEAN_EXPORT_OPTIONS_PDF,
  markCapitalsAsAction: false,
  pageSize: "us-letter",
  continued: true,
  indentAction: true,
} as const;

function mapOf(
  sources: string | string[],
  options: Partial<PageMapRequest> = {},
) {
  const map = computePageMap({
    ...OPTIONS,
    sources: typeof sources === "string" ? [sources] : sources,
    ...options,
  });
  if (map === null) throw new Error("no layout");
  return map;
}
const lineOf = (source: string, text: string): number => {
  const line = source.split("\n").indexOf(text);
  if (line === -1) throw new Error(`no line ${text}`);
  return line;
};
/** `count` one-line action paragraphs, each two lines with its blank. */
const action = (count: number, name = "Action"): string =>
  Array.from({ length: count }, (_, at) => `${name} ${at}.`).join("\n\n");

describe("pages as in the PDF (#385)", () => {
  it("counts the pages the PDF's layout makes", () => {
    const speech =
      "INT. BARN - DAY\n\nShe runs to the door and waits there for a while.\n\nBLAKE\n(quietly)\nI don't think anyone is coming for us tonight. Not now. Maybe later, when it's dark outside.\n\nJEN\nNo.\n\n";
    for (const times of [1, 7, 23, 60]) {
      const text = speech.repeat(times);
      const layout = layoutScreenplay(
        parseFountain(text),
        "us-letter",
        undefined,
        undefined,
        { continued: true },
      );
      const map = mapOf(text);
      expect(map.pages).toBe(layout.pages.length);
      expect(map.length).toBeGreaterThan(map.pages - 1);
      expect(map.length).toBeLessThanOrEqual(map.pages);
    }
  });

  it("has 54 lines on a page", () => {
    // 27 paragraphs take 53 lines, and 28 take 55.
    expect(mapOf(action(27)).pages).toBe(1);
    expect(mapOf(action(27)).length).toBeCloseTo(53 / 54, 5);
    expect(mapOf(action(28)).pages).toBe(2);
    expect(mapOf(action(28)).length).toBeCloseTo(1 + 1 / 54, 5);
  });

  it("says where each line is, also around page breaks", () => {
    const text = action(60);
    const map = mapOf(text);
    const at = (name: string) => pageFrom(map, 0, lineOf(text, name));
    expect(at("Action 0.")).toBe(1);
    expect(at("Action 1.")).toBeCloseTo(1 + 2 / 54, 5);
    expect(at("Action 26.")).toBeCloseTo(1 + 52 / 54, 5);
    expect(at("Action 27.")).toBe(2);
    expect(at("Action 54.")).toBe(3);
    // The blank line before a page break is still on the page before.
    expect(pageAt(map, 0, lineOf(text, "Action 27.") - 1)).toBe(1);
    expect(pageAt(map, 0, lineOf(text, "Action 27."))).toBe(2);
  });

  it("doesn't count the title page or print headings", () => {
    const body = `# Act 1\n\n= Synopsis\n\nINT. A - DAY\n\n${action(60)}\n\n# Act 2\n\nEXT. B - DAY\n\nEnd.\n\n# Empty`;
    const note = `---\ntitle: Night\nscreenplay: true\n---\n\n${body}`;
    const map = mapOf(note);
    expect(map.pages).toBe(mapOf(body).pages);
    expect(mapOf(`Title: Night\nAuthor: Me\n\n${body}`).pages).toBe(map.pages);
    // A heading is where the next printed line is.
    expect(pageFrom(map, 0, lineOf(note, "# Act 1"))).toBe(1);
    expect(pageFrom(map, 0, lineOf(note, "# Act 2"))).toBe(
      pageFrom(map, 0, lineOf(note, "EXT. B - DAY")),
    );
    // The cursor there is still where the line before it printed.
    expect(pageAt(map, 0, 0)).toBe(1);
    expect(pageFrom(map, 0, lineOf(note, "# Empty"))).toBeCloseTo(
      map.length + 1,
      5,
    );
  });

  it("keeps to the note's lines when a clean PDF leaves lines out", () => {
    const note = [
      "---",
      "screenplay: true",
      "---",
      "",
      "",
      "- [ ] task one",
      "",
      "%% a comment",
      "over lines %%",
      "",
      "INT. BARN - DAY",
      "",
      "BLAKE",
      "Same line.",
      "",
      "[&gun]",
      "",
      "- [ ] task two",
      "- [ ] task three",
      "",
      "BLAKE",
      "Same line.",
      "",
      "She [&gun|aims] // not this",
      "",
      "```",
      "code",
      "```",
      "",
      "The end.",
    ];
    const map = mapOf(note.join("\n"));
    expect(map.parts[0]?.lines).toEqual([10, 12, 13, 20, 21, 23, 29]);
    expect(map.parts[0]?.pages[0]).toBe(1);
    // In order down the page, one blank line between blocks.
    expect(
      map.parts[0]?.pages.map((page) => Math.round((page - 1) * 54)),
    ).toEqual([0, 2, 3, 5, 6, 8, 10]);
  });

  it("gives every exported line its line in the source", () => {
    const source = [
      "A",
      "- [ ] task",
      "",
      "[&x]",
      "",
      "B [&y|text]",
      "%% gone %%",
      "```",
      "code",
      "```",
      "C",
    ].join("\r\n");
    const lines = source.split("\r\n");
    for (const clean of [true, false])
      for (const codeBlocks of ["keep", "unwrap", "remove"]) {
        const { text, origins } = exportedFountainLines(source, {
          clean,
          cleanExport: { ...OPTIONS.cleanExport, codeBlocks },
          markCapitalsAsAction: true,
        });
        const out = text.split("\n").map((line) => line.trimEnd());
        expect(origins).toHaveLength(out.length);
        expect([...origins].sort((a, b) => a - b)).toEqual(origins);
        for (const [at, line] of out.entries())
          if (["A", "C", "code"].includes(line))
            expect(lines[origins[at] ?? -1]).toBe(line);
      }
  });

  it("goes on from one note of a project to the next", () => {
    const one = `---\na: b\n---\n\n${action(40, "One")}\n`;
    const two = `# Two\r\n\r\n${action(40, "Two").replaceAll("\n", "\r\n")}`;
    const three = "---\nc: d\n---\n\n# Nothing printed\n";
    const map = mapOf([one, two, three]);
    const joined = mapOf(`${action(40, "One")}\n\n${action(40, "Two")}`);
    expect(map.pages).toBe(joined.pages);
    expect(map.parts.map(({ lines }) => lines.length)).toEqual([40, 40, 0]);
    expect(map.parts[0]?.lines[0]).toBe(4);
    expect(map.parts[1]?.lines[0]).toBe(2);
    expect(map.parts[1]?.pages[0]).toBeGreaterThan(2.4);
    // The cursor at the top of the second note isn't on page 1.
    expect(pageAt(map, 1, 0)).toBe(2);
    expect(pageFrom(map, 1, 0)).toBe(map.parts[1]?.pages[0]);
    expect(pageFrom(map, 0, 9999)).toBe(map.parts[1]?.pages[0]);
    expect(pageFrom(map, 2, 0)).toBeCloseTo(map.length + 1, 5);
  });

  it("places speeches split over pages, dual dialogue and wrylies", () => {
    const long = Array.from(
      { length: 30 },
      (_, at) => `This is sentence number ${at} of it.`,
    ).join(" ");
    const note = `${action(20)}\n\nBLAKE\n(slowly)\n${long}\nAnother line here.\n\nJEN\nNo.\n\nBLAKE ^\nYes.\n\nAfter.`;
    const map = mapOf(note);
    const at = (text: string) => pageFrom(map, 0, lineOf(note, text));
    // Every printed line has a place, in the order it's read.
    expect(map.parts[0]?.lines).toContain(lineOf(note, "(slowly)"));
    expect(map.parts[0]?.lines).toContain(lineOf(note, "Another line here."));
    expect(at("(slowly)")).toBeCloseTo(at("BLAKE") + 1 / 54, 5);
    expect(at("Another line here.")).toBeGreaterThan(2);
    expect(at("JEN")).toBe(at("BLAKE ^"));
    expect(at("No.")).toBe(at("Yes."));
    expect(at("After.")).toBeGreaterThan(at("Yes."));
  });

  it("follows the page size and the other settings", () => {
    const text = action(200);
    expect(mapOf(text, { pageSize: "a4" }).pages).toBeLessThan(
      mapOf(text).pages,
    );
    const tasks = "- [ ] a task\n\n".repeat(200) + "The end.";
    expect(mapOf(tasks).pages).toBe(1);
    expect(
      mapOf(tasks, {
        cleanExport: { ...OPTIONS.cleanExport, removeTasks: false },
      }).pages,
    ).toBeGreaterThan(5);
    // The last text is kept, but never used for another text or setting.
    expect(mapOf(tasks).pages).toBe(1);
    expect(mapOf(text).pages).toBe(8);
  });

  it("counts nothing for an empty script, and gives up on a bad one", () => {
    for (const empty of ["", "---\nscreenplay: true\n---\n", "# Act 1"]) {
      const map = mapOf(empty);
      expect([map.pages, map.length]).toEqual([0, 0]);
      expect(pageAt(map, 0, 5)).toBe(1);
      expect(pageFrom(map, 0, 5)).toBe(1);
    }
    expect(
      computePageMap({
        ...OPTIONS,
        sources: [`BLAKE\n(${"long ".repeat(600)})\nHello.`],
      }),
    ).toBeNull();
  });

  it("stays on the last page after a full one", () => {
    const map = { pages: 2, length: 2, parts: [{ lines: [0], pages: [1] }] };
    expect(Math.floor(pageFrom(map, 0, 50))).toBe(2);
  });
});

describe("showing the pages (#385)", () => {
  const note = `# Act 1\n\nINT. A - DAY\n\n${action(60)}\n\n## Late\n\nINT. B - DAY\n\nEnd.`;

  it("uses them in both outlines, or else the estimates", () => {
    const map = mapOf(note);
    const file = sceneFile("a.md", note);
    const late = pageFrom(map, 0, lineOf(note, "INT. B - DAY"));
    const pages = (pageMap: typeof map | null) =>
      buildOutline([file], EMPTY_SCENE_FILTERS, pageMap)[0]?.children.map(
        ({ page }) => page,
      );
    expect(pages(map)).toEqual([1, late]);
    expect(pages(null)).toEqual([file.scenes[0]?.page, file.sections[1]?.page]);

    const rows = sceneRows(file);
    const paged = rowsWithPages(rows, map, 0);
    expect(pageLabel(paged[paged.length - 1]?.page ?? 0)).toBe(pageLabel(late));
    // Nothing new to show: the same rows, so nothing is drawn again.
    expect(rowsWithPages(paged, map, 0)).toBe(paged);
    expect(rowsWithPages(rows, null, 0)).toBe(rows);
    // Each scene runs to the next one, the last to the end (#440).
    const scenes = paged.filter((row) => row.kind === "scene");
    expect(scenes[0]?.length).toBeCloseTo(late - 1, 5);
    expect(scenes[1]?.length).toBeCloseTo(map.length + 1 - late, 5);
    expect(paged.find((row) => row.kind === "heading")?.length).toBeUndefined();
  });

  it("shows the PDF's whole pages, and ~ only for an estimate", () => {
    const statistics = calculateStatistics(parseFountain(note));
    const map = mapOf(note);
    const counted = withPages(statistics, map, 2);
    expect(counted.printedPages).toBe(3);
    expect(counted.estimatedRuntimeMinutes).toBeCloseTo(map.length * 2, 5);
    expect(formatPageCount(counted)).toBe("3");
    expect(formatPageCount(statistics)).toMatch(/^~/u);
    expect(withPages(statistics, null, 2)).toBe(statistics);
    const fields = {
      estimatedPages: true,
      estimatedRuntime: false,
      words: false,
      scenes: false,
    };
    expect(formatScreenplayStatus(counted, { ...fields, currentPage: 2 })).toBe(
      "Screenplay · p. 2 of 3",
    );
    expect(
      formatScreenplayStatus({ ...counted, printedPages: 1 }, fields),
    ).toBe("Screenplay · 1 page");
  });
});
