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

import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { lineKindField, setLineKind } from "../src/editor/lineKindOverride";

/** Lay out the line as a character, then type or insert `text` at `at`. */
function kindAfter(line: string, at: number, text: string): string | null {
  const doc = `JEN\nHi.\n\n${line}`;
  const from = doc.length - line.length;
  const set = EditorState.create({
    doc,
    selection: { anchor: doc.length },
    extensions: [lineKindField],
  }).update({ effects: setLineKind.of({ from, kind: "character" }) }).state;
  expect(set.field(lineKindField)?.kind).toBe("character");
  return (
    set
      .update({
        changes: { from: from + at, insert: text },
        selection: { anchor: from + line.length + text.length },
      })
      .state.field(lineKindField)?.kind ?? null
  );
}

describe("a heading on a line set to character (#382)", () => {
  it("goes back to the action margin", () => {
    // Made a heading by a command, or typed.
    expect(kindAfter("SHOULD BE ACTION", 0, "### ")).toBeNull();
    expect(kindAfter("#", 1, " ")).toBeNull();
    expect(kindAfter("######", 6, " Act")).toBeNull();
  });

  it("stays a character for anything else", () => {
    expect(kindAfter("", 0, "#")).toBe("character");
    expect(kindAfter("JEN", 0, "#")).toBe("character");
    expect(kindAfter("#######", 7, " x")).toBe("character");
    expect(kindAfter("JEN ", 4, "# 2")).toBe("character");
  });
});
