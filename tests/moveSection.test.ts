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
import { sceneFile } from "../src/scenes/model";
import { dropIndex, moveSection, sectionEnd } from "../src/scenes/moveSection";
import { sceneRows } from "../src/scenes/outline";

const rowsOf = (text: string) => sceneRows(sceneFile("a.md", text));
/** Move the row named `name` to before the one named `to` (or the end). */
function move(text: string, name: string, to: string | null): string | null {
  const rows = rowsOf(text);
  const find = (title: string): number => {
    const at = rows.findIndex((row) => row.title === title);
    if (at === -1) throw new Error(`no row ${title}`);
    return at;
  };
  return moveSection(
    text,
    rows,
    find(name),
    to === null ? rows.length : find(to),
  );
}
const titles = (text: string | null): string[] =>
  rowsOf(text ?? "").map(({ title }) => title);

const SCRIPT = `---
screenplay: true
---

Opening.

# Act 1

## Meet

INT. BARN - DAY

= They meet.

BLAKE
Hello.

INT. HALL - DAY

She runs.

## Chase

EXT. FIELD - DAY

They run.

# Act 2

EXT. ROAD - NIGHT

The end.
`;

describe("moving a section in the Outline (#384)", () => {
  it("moves a scene with its text, and changes nothing else", () => {
    expect(move(SCRIPT, "INT. HALL - DAY", "INT. BARN - DAY")).toBe(
      SCRIPT.replace("INT. HALL - DAY\n\nShe runs.\n\n", "").replace(
        "INT. BARN - DAY",
        "INT. HALL - DAY\n\nShe runs.\n\nINT. BARN - DAY",
      ),
    );
  });

  it("moves a scene under another heading, down or to the end", () => {
    expect(titles(move(SCRIPT, "INT. BARN - DAY", "# Act 2".slice(2)))).toEqual(
      [
        "Act 1",
        "Meet",
        "INT. HALL - DAY",
        "Chase",
        "EXT. FIELD - DAY",
        "INT. BARN - DAY",
        "Act 2",
        "EXT. ROAD - NIGHT",
      ],
    );
    const last = move(SCRIPT, "INT. BARN - DAY", null);
    expect(last).toContain(
      "The end.\n\nINT. BARN - DAY\n\n= They meet.\n\nBLAKE\nHello.\n",
    );
    expect(last?.endsWith("Hello.\n")).toBe(true);
  });

  it("moves a heading with everything under it", () => {
    expect(titles(move(SCRIPT, "Act 2", "Act 1"))).toEqual([
      "Act 2",
      "EXT. ROAD - NIGHT",
      "Act 1",
      "Meet",
      "INT. BARN - DAY",
      "INT. HALL - DAY",
      "Chase",
      "EXT. FIELD - DAY",
    ]);
    expect(titles(move(SCRIPT, "Meet", "Act 2"))).toEqual([
      "Act 1",
      "Chase",
      "EXT. FIELD - DAY",
      "Meet",
      "INT. BARN - DAY",
      "INT. HALL - DAY",
      "Act 2",
      "EXT. ROAD - NIGHT",
    ]);
  });

  it("never puts a heading between scenes", () => {
    // Before HALL would give it to Chase: after the scenes is where it is.
    expect(move(SCRIPT, "Chase", "INT. HALL - DAY")).toBeNull();
    expect(titles(move(SCRIPT, "Act 2", "INT. BARN - DAY"))).toEqual([
      "Act 1",
      "Meet",
      "INT. BARN - DAY",
      "INT. HALL - DAY",
      "Act 2",
      "EXT. ROAD - NIGHT",
      "Chase",
      "EXT. FIELD - DAY",
    ]);
  });

  it("does nothing where it already is, or inside itself", () => {
    expect(move(SCRIPT, "INT. HALL - DAY", "INT. HALL - DAY")).toBeNull();
    expect(move(SCRIPT, "INT. HALL - DAY", "Chase")).toBeNull();
    expect(move(SCRIPT, "Act 1", "Chase")).toBeNull();
    expect(move(SCRIPT, "Act 2", null)).toBeNull();
    expect(moveSection(SCRIPT, rowsOf(SCRIPT), 99, 0)).toBeNull();
    expect(moveSection(SCRIPT, rowsOf(SCRIPT), 0, -1)).toBeNull();
  });

  it("keeps a blank line above every slugline, and the note's ending", () => {
    for (const ending of ["", "\n", "\n\n\n"]) {
      const text = `INT. A - DAY\n\nOne.\n\nINT. B - DAY\n\nTwo.${ending}`;
      expect(move(text, "INT. B - DAY", "INT. A - DAY")).toBe(
        `INT. B - DAY\n\nTwo.\n\nINT. A - DAY\n\nOne.${ending}`,
      );
    }
    // Under a heading with no blank line, as Markdown allows.
    expect(
      move("# A\nText.\n# B\nMore.\n\nINT. X - DAY\n\nHi.", "B", "A"),
    ).toBe("# B\nMore.\n\nINT. X - DAY\n\nHi.\n\n# A\nText.");
  });

  it("keeps Windows line breaks", () => {
    expect(
      move(
        "INT. A - DAY\r\n\r\nOne.\r\n\r\nINT. B - DAY\r\n\r\nTwo.",
        "INT. A - DAY",
        null,
      ),
    ).toBe("INT. B - DAY\r\n\r\nTwo.\r\n\r\nINT. A - DAY\r\n\r\nOne.");
  });

  it("takes a closed boneyard along, with the headings in it", () => {
    const text =
      "# A\n\nINT. X - DAY\n\n/*\n# Cut\n\nINT. CUT - DAY\n*/\n\nINT. Y - DAY\n\nEnd.\n";
    expect(move(text, "INT. X - DAY", null)).toBe(
      "# A\n\nINT. Y - DAY\n\nEnd.\n\nINT. X - DAY\n\n/*\n# Cut\n\nINT. CUT - DAY\n*/\n",
    );
  });

  it("loses no line, whatever moves where", () => {
    const sorted = (text: string): string[] =>
      text
        .split("\n")
        .filter((line) => line.trim() !== "")
        .sort();
    const rows = rowsOf(SCRIPT);
    for (let from = 0; from < rows.length; from += 1)
      for (let to = 0; to <= rows.length; to += 1) {
        const moved = moveSection(SCRIPT, rows, from, to);
        if (moved === null) continue;
        expect(sorted(moved)).toEqual(sorted(SCRIPT));
        expect(rowsOf(moved)).toHaveLength(rows.length);
        expect(moved.startsWith("---\nscreenplay: true\n---\n\nOpening.")).toBe(
          true,
        );
      }
  });

  it("knows where a section ends", () => {
    const rows = rowsOf(SCRIPT);
    const end = (index: number) => rows[sectionEnd(rows, index)]?.title;
    expect(end(0)).toBe("Act 2");
    expect(end(1)).toBe("Chase");
    expect(end(2)).toBe("INT. HALL - DAY");
    expect(sectionEnd(rows, rows.length - 1)).toBe(rows.length);
  });
});

describe("where a drop goes (#384)", () => {
  const row = (top: number, more = {}) => ({
    top,
    bottom: top + 20,
    foldable: false,
    collapsed: false,
    ...more,
  });
  const at = (rows: Parameters<typeof dropIndex>[0], y: number) =>
    dropIndex(rows, y, () => 99);

  it("is above or below the row it's on", () => {
    const rows = [row(0), row(20), row(40)];
    expect(at(rows, 25)).toBe(1);
    expect(at(rows, 35)).toBe(2);
    expect(at(rows, -5)).toBe(0);
    expect(at(rows, 500)).toBe(3);
  });

  it("is in a heading, except at its top edge", () => {
    const rows = [row(0, { foldable: true }), row(20)];
    expect(at(rows, 0.5)).toBe(0);
    expect(at(rows, 5)).toBe(1);
  });

  it("is after everything in a closed heading", () => {
    const closed = row(0, { foldable: true, collapsed: true });
    expect(at([closed, null, null], 15)).toBe(99);
    expect(at([closed, null, null], 80)).toBe(99);
  });

  it("skips rows that aren't on screen", () => {
    expect(at([null, row(0), null, row(25)], 22)).toBe(3);
    expect(at([null, null], 5)).toBeNull();
    expect(at([], 5)).toBeNull();
  });
});
