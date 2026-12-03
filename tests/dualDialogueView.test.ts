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
import { EditorView } from "@codemirror/view";
import { describe, expect, it, vi } from "vitest";

/*
 * #395: the editor's note info is one object that Obsidian changes in
 * place, and it may not name the note yet when the editor starts.
 */
const info: { file: { path: string } | null } = { file: null };

vi.mock("obsidian", async () => {
  const { StateField } = await import("@codemirror/state");
  return {
    editorInfoField: StateField.define({
      create: () => info,
      update: (value) => value,
    }),
  };
});

const { editorInfoField } = await import("obsidian");
const { createDualDialogueExtension } =
  await import("../src/editor/dualDialogueView");

const doc = [
  "She waits.",
  "",
  "VOICE (PHONE)",
  "Hello!",
  "",
  "ASA ^",
  "Hi--",
  "",
  "He hangs up.",
].join("\n");

const plugin = {
  isScriptMode: () => true,
  isScreenplayFile: (file: unknown) => file !== null,
};

function shown(state: EditorState): number {
  let count = 0;
  for (const source of state.facet(EditorView.decorations)) {
    const set = typeof source === "function" ? null : source;
    set?.between(0, state.doc.length, () => {
      count += 1;
    });
  }
  return count;
}

describe("dual dialogue when a script opens (#395)", () => {
  it("draws the pair once the editor knows the note, without an edit", () => {
    info.file = null;
    let state = EditorState.create({
      doc,
      extensions: [
        editorInfoField,
        createDualDialogueExtension(plugin as never),
      ],
    });
    expect(shown(state)).toBe(0);
    // Obsidian names the note in place; then anything happens.
    info.file = { path: "Script.md" };
    state = state.update({ selection: { anchor: 0 } }).state;
    expect(shown(state)).toBe(1);
  });
});
