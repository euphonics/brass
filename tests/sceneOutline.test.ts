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
import {
  EMPTY_SCENE_FILTERS,
  editSynopsis,
  sceneFile,
} from "../src/scenes/model";
import {
  buildOutline,
  outlineText,
  pageLabel,
  type OutlineNode,
} from "../src/scenes/outline";
import { estimateScreenplayPages } from "../src/screenplay/estimator";
import { parseFountain } from "../src/screenplay/parser";

const EXAMPLE = `# Act 1

= Act 1 synopsis here

## The First Sequence

= First sequence synopsis here

INT. HOUSE - DAY

= Scene synopsis here

Scene action and other content

EXT. HOUSE - DAY

= Second synopsis here

Scene action and other content

### Subheading in first sequence

EXT. FIELD - DAY

= Field synopsis here

Scene action and other content
`;

const draw = (nodes: OutlineNode[], depth = 0): string[] =>
  nodes.flatMap((node) => [
    `${" ".repeat(depth)}${node.title}${node.synopsis ? ` = ${node.synopsis}` : ""}`,
    ...draw(node.children, depth + 1),
  ]);

const outline = (
  text: string,
  filters: Partial<typeof EMPTY_SCENE_FILTERS> = {},
): string[] =>
  draw(
    buildOutline([sceneFile("Film.md", text)], {
      ...EMPTY_SCENE_FILTERS,
      ...filters,
    }),
  );

describe("scenes outline (#369)", () => {
  it("nests headings, and sluglines under the heading they follow", () => {
    expect(outline(EXAMPLE)).toEqual([
      "Act 1 = Act 1 synopsis here",
      " The First Sequence = First sequence synopsis here",
      "  INT. HOUSE - DAY = Scene synopsis here",
      "  EXT. HOUSE - DAY = Second synopsis here",
      "  Subheading in first sequence",
      "   EXT. FIELD - DAY = Field synopsis here",
    ]);
  });

  it("goes back out for a higher heading, and keeps loose scenes on top", () => {
    expect(
      outline("INT. A - DAY\n\n### Deep\n\nINT. B - DAY\n\n# Act 2\n\n.HALL"),
    ).toEqual(["INT. A - DAY", "Deep", " INT. B - DAY", "Act 2", " HALL"]);
  });

  it("leaves out tags and headings in boneyards, notes and code", () => {
    expect(
      outline("#tag\n\n/*\n# Cut\n*/\n\n```\n# Code\n```\n\n# Real"),
    ).toEqual(["Real"]);
  });

  it("puts a row for each file on top when there are several", () => {
    const files = ["P/One.md", "P/Two.fountain"].map((path) =>
      sceneFile(path, "# Act\n\nINT. A - DAY"),
    );
    expect(draw(buildOutline(files, EMPTY_SCENE_FILTERS))).toEqual([
      "One",
      " Act",
      "  INT. A - DAY",
      "Two",
      " Act",
      "  INT. A - DAY",
    ]);
  });

  it("keeps the headings above what a search or filter finds", () => {
    expect(outline(EXAMPLE, { location: "FIELD" })).toEqual([
      "Act 1 = Act 1 synopsis here",
      " The First Sequence = First sequence synopsis here",
      "  Subheading in first sequence",
      "   EXT. FIELD - DAY = Field synopsis here",
    ]);
    expect(outline(EXAMPLE, { query: "subheading" })).toEqual([
      "Act 1 = Act 1 synopsis here",
      " The First Sequence = First sequence synopsis here",
      "  Subheading in first sequence",
    ]);
    expect(outline(EXAMPLE, { query: "nothing like it" })).toEqual([]);
  });

  it("gives rows keys that survive edits and tell repeats apart", () => {
    const keys = (text: string): string[] =>
      buildOutline([sceneFile("Film.md", text)], EMPTY_SCENE_FILTERS).map(
        (node) => node.key,
      );
    const text = "# Act\n\n# Act\n";
    expect(new Set(keys(text)).size).toBe(2);
    expect(keys(`Opening.\n\n${text}`)).toEqual(keys(text));
  });

  it("shows text without links, threads and emphasis marks", () => {
    expect(outlineText("[[TIGHTER v4 Outline#Jen on a Run]]")).toBe(
      "Jen on a Run",
    );
    expect(outlineText("See [[Folder/Note]] or [[Note|this]]")).toBe(
      "See Note or this",
    );
    expect(outlineText("**Bold** [&gun|the pistol]")).toBe("Bold the pistol");
  });

  it("shortens whole page numbers", () => {
    expect(pageLabel(5)).toBe("~p. 5");
    expect(pageLabel(1.52)).toBe("~p. 1.5");
  });
});

describe("page positions (#369)", () => {
  it("counts the text under a heading, before its first slugline", () => {
    const action = "He waits.\n\n".repeat(55);
    const file = sceneFile(
      "Film.md",
      `${action}# Act 1\n\n${action}INT. A - DAY\n`,
    );
    expect(file.sections[0]?.page).toBeCloseTo(3, 1);
    expect(file.scenes[0]?.page).toBeCloseTo(5, 1);
  });

  it("agrees with the estimate for the whole text", () => {
    const file = sceneFile("Film.md", `${EXAMPLE.repeat(40)}INT. END - DAY`);
    const all = estimateScreenplayPages(parseFountain(EXAMPLE.repeat(40)));
    expect(file.scenes[file.scenes.length - 1]?.page).toBeCloseTo(
      1 + all.pages,
      0,
    );
  });
});

describe("synopses (#369)", () => {
  it("edits one after a blank line where it is, adding no second one", () => {
    const file = sceneFile("Film.md", EXAMPLE);
    const [house] = file.scenes;
    if (!house) throw new Error("missing scene");
    expect(editSynopsis(file, house, "New.").after).toBe(
      EXAMPLE.replace("= Scene synopsis here", "= New."),
    );
  });

  it("leaves one blank line when it removes one between two", () => {
    const file = sceneFile("Film.md", "INT. A - DAY\n\n= Gone.\n\nAction.\n");
    const [scene] = file.scenes;
    if (!scene) throw new Error("missing scene");
    expect(editSynopsis(file, scene, "").after).toBe(
      "INT. A - DAY\n\nAction.\n",
    );
  });

  it("adds and changes a heading's synopsis", () => {
    const file = sceneFile("Film.md", EXAMPLE);
    const [act, , sub] = file.sections;
    if (!act || !sub) throw new Error("missing heading");
    expect(editSynopsis(file, act, "New.").after).toBe(
      EXAMPLE.replace("= Act 1 synopsis here", "= New."),
    );
    expect(editSynopsis(file, sub, "Added.").after).toBe(
      EXAMPLE.replace(
        "### Subheading in first sequence\n",
        "### Subheading in first sequence\n= Added.\n",
      ),
    );
  });

  it("doesn't take a page break or a later line for a synopsis", () => {
    const file = sceneFile(
      "Film.md",
      "INT. A - DAY\n\n===\n\nINT. B - DAY\n\nAction.\n\n= Later.",
    );
    expect(file.scenes.map((scene) => scene.synopsis)).toEqual(["", ""]);
  });
});
