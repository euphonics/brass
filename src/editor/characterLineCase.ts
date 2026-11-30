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

import type { EditorView } from "@codemirror/view";
import { docLineKinds, docLines } from "./docLines";
import { withoutMarkers } from "./forceElement";
import {
  changesToSentenceCase,
  sentenceCase,
  type SentenceCaseOptions,
} from "./sentenceCase";
import { shownKind } from "./shownKind";

/**
 * The cursor's line in sentence case, for when it stops being a character
 * (#390); null when it isn't in the character column and in capitals, or
 * the settings leave it alone (`options` null: the setting is off). Runs
 * only for a Set line to or Cycle command. Only keeping names looks at the
 * rest of the script, for its cues.
 */
export function characterLineCase(
  view: EditorView,
  options: SentenceCaseOptions | null,
): string | null {
  if (options === null) return null;
  const { doc, selection } = view.state;
  const line = doc.lineAt(selection.main.head);
  if (shownKind(view, line.number) !== "character") return null;
  const hasDialogue =
    line.number < doc.lines && doc.line(line.number + 1).text.trim() !== "";
  if (!changesToSentenceCase(line.text, hasDialogue, options.lines))
    return null;
  let cues: string[] = [];
  if (options.keepNames) {
    const kinds = docLineKinds(doc);
    cues = docLines(doc).filter(
      (_text, index) =>
        kinds[index] === "character" && index !== line.number - 1,
    );
  }
  return sentenceCase(withoutMarkers(line.text), cues, options.variablePrefix);
}
