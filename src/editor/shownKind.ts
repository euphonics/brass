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
import type { LineKind } from "../screenplay/lines";
import { docLineKinds } from "./docLines";

/** The element `number`'s line shows as (1-based), as laid out on screen. */
export function shownKind(view: EditorView, number: number): LineKind | null {
  const { doc } = view.state;
  const line = doc.line(number);
  try {
    const { node } = view.domAtPos(line.from);
    const el = node instanceof HTMLElement ? node : node.parentElement;
    const match = /\bbrass-sp-([a-z-]+)/u.exec(
      el?.closest(".cm-line")?.className ?? "",
    );
    if (match?.[1]) return match[1] as LineKind;
  } catch {
    // Not drawn: read it from the text below.
  }
  const cursor = doc.lineAt(view.state.selection.main.head).number - 1;
  return docLineKinds(doc, cursor)[number - 1] ?? null;
}
