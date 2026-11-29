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

import { describe, expect, it, vi } from "vitest";
import type { HeadingCache } from "obsidian";

vi.mock("obsidian", () => ({ Notice: class {} }));

const { isSupported, mergeHeadings, nearestLine, rowAtLine } =
  await import("../src/integrations/obsidianOutline");
const { computeOutline } = await import("../src/workers/statisticsCompute");

const TEXT = `---
screenplay: true
---

# Act 1

= The start.

INT. **HOUSE** - DAY

= [[Plan#Amy hides]]

Action.

/*
# Cut heading

INT. CUT - DAY
*/

## Chase

.FIELD
`;

const rows = () => computeOutline({ source: TEXT, pageSize: "us-letter" });
const lineOf = (text: string): number => TEXT.split("\n").indexOf(text);
const heading = (text: string, level: number, line: string): HeadingCache => {
  const at = { line: lineOf(line), col: 0, offset: TEXT.indexOf(line) };
  return { heading: text, level, position: { start: at, end: at } };
};

describe("scenes in Obsidian's Outline (#377)", () => {
  it("finds headings and scenes, with clean titles and synopses", () => {
    expect(
      rows().map(({ kind, title, synopsis, line, text }) => [
        kind,
        title,
        synopsis,
        line,
        text,
      ]),
    ).toEqual([
      ["heading", "Act 1", "The start.", lineOf("# Act 1"), "# Act 1"],
      [
        "scene",
        "INT. HOUSE - DAY",
        "Amy hides",
        lineOf("INT. **HOUSE** - DAY"),
        "INT. **HOUSE** - DAY",
      ],
      ["heading", "Chase", "", lineOf("## Chase"), "## Chase"],
      ["scene", "FIELD", "", lineOf(".FIELD"), ".FIELD"],
    ]);
    expect(rows()[0]?.page).toBeCloseTo(1, 1);
  });

  it("adds the scenes in order, leaving out headings in a boneyard", () => {
    const own = [
      heading("Act 1", 1, "# Act 1"),
      heading("Cut heading", 1, "# Cut heading"),
      heading("Chase", 2, "## Chase"),
    ];
    const merged = mergeHeadings(own, rows());
    expect(
      merged.map(({ heading: text, level, brass }) => [
        text,
        level,
        brass?.kind ?? null,
      ]),
    ).toEqual([
      ["Act 1", 1, "heading"],
      ["INT. HOUSE - DAY", 7, "scene"],
      ["Chase", 2, "heading"],
      ["FIELD", 7, "scene"],
    ]);
    // Obsidian's own objects aren't changed.
    expect(own[0]).not.toHaveProperty("brass");
    expect(merged[0]).not.toBe(own[0]);
  });

  it("uses Brass's headings for a .fountain file", () => {
    expect(
      mergeHeadings(null, rows()).map(({ heading: text, level }) => [
        text,
        level,
      ]),
    ).toEqual([
      ["Act 1", 1],
      ["INT. HOUSE - DAY", 7],
      ["Chase", 2],
      ["FIELD", 7],
    ]);
  });

  it("finds the row the cursor is in", () => {
    const items = mergeHeadings(null, rows()).map((item) => ({
      heading: item,
    }));
    const at = (line: number) => rowAtLine(items, line)?.heading.heading;
    expect(at(0)).toBeUndefined();
    expect(at(lineOf("# Act 1"))).toBe("Act 1");
    expect(at(lineOf("Action."))).toBe("INT. HOUSE - DAY");
    expect(at(lineOf("## Chase"))).toBe("Chase");
    expect(at(999)).toBe("FIELD");
    expect(rowAtLine([], 5)).toBeUndefined();
  });

  it("finds a row's line after the text above it changed", () => {
    const lines = ["A", "INT. A", "x", "y", "INT. A", "z"];
    const find = (text: string, line: number) =>
      nearestLine(text, line, lines.length, (at) => lines[at] ?? "");
    expect(find("INT. A", 1)).toBe(1);
    expect(find("INT. A", 2)).toBe(1);
    expect(find("INT. A", 5)).toBe(4);
    expect(find("INT. A", 50)).toBe(50);
    expect(find("Gone", 3)).toBe(3);
  });

  it("uses an Outline only if it has all the parts it needs", () => {
    const run = () => undefined;
    const view = {
      update: run,
      getHeadings: run,
      findActiveHeading: run,
      renderSearchMatches: run,
      findCorrespondingLeaf: run,
      tree: { infinityScroll: { invalidate: run } },
      cachedHeadingDom: [],
    };
    expect(isSupported(view)).toBe(true);
    for (const key of Object.keys(view))
      expect(isSupported({ ...view, [key]: undefined })).toBe(false);
    expect(isSupported({ ...view, tree: {} })).toBe(false);
    expect(isSupported(null)).toBe(false);
  });
});
