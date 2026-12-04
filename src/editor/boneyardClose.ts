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

import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { editorInfoField, type TFile } from "obsidian";

/*
 * Close boneyards as you type (#407): "/" then "*" gives "/*|*\/", so a
 * boneyard never runs on to the end of the script by accident (and the
 * editor never has to look that far). Typing "*\/" just before the added
 * "*\/" steps over it, like "]" after "&&" (#339). In every mode.
 */

export interface BoneyardCloseHost {
  enabled: () => boolean;
  isScreenplayFile: (file: TFile) => boolean;
}

/** What typing `typed` at `before|after` does: text to add, or a step. */
export function boneyardTyping(
  typed: string,
  before: string,
  after: string,
): "close" | "step" | null {
  if (typed === "*" && before.endsWith("/") && !before.endsWith("//")) {
    return "close";
  }
  if (typed === "*" && after.startsWith("*/")) return "step";
  if (typed === "/" && before.endsWith("*") && after.startsWith("/")) {
    return "step";
  }
  return null;
}

export function createBoneyardCloseExtension(
  host: BoneyardCloseHost,
): Extension {
  return EditorView.inputHandler.of((view, from, to, text) => {
    if (from !== to || !host.enabled()) return false;
    const { state } = view;
    if (state.selection.ranges.length > 1) return false;
    const file = state.field(editorInfoField, false)?.file ?? null;
    if (file === null || !host.isScreenplayFile(file)) return false;
    const line = state.doc.lineAt(from);
    const before = line.text.slice(0, from - line.from);
    const after = line.text.slice(from - line.from);
    const action = boneyardTyping(text, before, after);
    if (action === null) return false;
    if (action === "step") {
      view.dispatch({ selection: { anchor: from + 1 }, userEvent: "select" });
      return true;
    }
    view.dispatch({
      changes: { from, insert: "**/" },
      selection: { anchor: from + 1 },
      userEvent: "input.type",
    });
    return true;
  });
}
