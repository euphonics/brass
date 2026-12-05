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

import { isForcedTransition, isSceneHeading } from "../screenplay/lines";
import { StateEffect, StateField, type Transaction } from "@codemirror/state";
import type { LayoutLineKind } from "./layoutClassifier";

/** The cursor's line, laid out as a chosen element. */
export interface LineKindOverride {
  /** Start of the line. */
  from: number;
  kind: LayoutLineKind;
}

/**
 * Whether `tr` replaces the whole note (an outside change reloaded it). Line
 * markers are for the text the writer was on, so they don't carry over,
 * even when the cursor lands at the same offset.
 */
export function replacesWholeNote(tr: Transaction): boolean {
  if (!tr.docChanged || tr.startState.doc.length === 0) return false;
  let whole = false;
  tr.changes.iterChanges((fromA, toA) => {
    if (fromA === 0 && toA === tr.startState.doc.length) whole = true;
  });
  return whole;
}

/** Fountain marks that make a line something other than a cue. */
const FOUNTAIN_MARK = /^(?:!|~|=|\[\[|\/\*)/u;

/**
 * Whether text typed on a character line can't be a name (#427): it starts
 * with a symbol (not "@", "(", "#", a letter or a digit) and has no letter
 * yet, or it starts with one of Fountain's marks (`!` action, `~` lyric,
 * `=` synopsis, `[[` note, `/*` boneyard). `#` follows #382: a heading
 * goes to the action margin once its space is typed.
 */
export function cannotBeName(text: string): boolean {
  if (text === "" || text.startsWith("@")) return false;
  if (FOUNTAIN_MARK.test(text)) return true;
  return /^[^\p{L}\p{N}@(#]/u.test(text) && !/\p{L}/u.test(text);
}

/**
 * Lay out the cursor's line as `kind` (Shift+Tab, "Set line to …"), or
 * clear the override with null.
 */
export const setLineKind = StateEffect.define<LineKindOverride | null>();

/**
 * The writer's choice of element for the cursor's line, kept while the
 * cursor stays on it. It lets a blank line show where the element goes
 * (a slugline at the left margin) before anything is typed.
 */
export const lineKindField = StateField.define<LineKindOverride | null>({
  create: () => null,
  update(value, tr) {
    // The line merged into the one above (its line break deleted): the
    // choice was for that line, not for the one it joined.
    let merged = false;
    if (value !== null) {
      tr.changes.iterChanges((fromA, toA) => {
        if (fromA < value.from && toA >= value.from) merged = true;
      });
    }
    let next =
      value === null || merged || replacesWholeNote(tr)
        ? null
        : { ...value, from: tr.changes.mapPos(value.from) };
    for (const effect of tr.effects) {
      if (effect.is(setLineKind)) next = effect.value;
    }
    if (next === null) return null;
    const { doc, selection } = tr.state;
    const line = doc.lineAt(next.from);
    if (doc.lineAt(selection.main.head).from !== line.from) return null;
    // A "# heading" isn't an element: it shows at the action margin (#382).
    if (/^[ \t]*#{1,6}[ \t]/u.test(line.text)) return null;
    // Typing a slugline or transition on the line overrides the choice.
    const text = line.text.trim();
    // A character line that can't be a name (#427): a symbol with no letter
    // yet ("---"), or one of Fountain's own marks. "@" still forces a cue.
    if (next.kind === "character" && cannotBeName(text)) return null;
    if (
      next.kind !== "scene-heading" &&
      next.kind !== "transition" &&
      (isSceneHeading(text) || isForcedTransition(text))
    ) {
      return null;
    }
    return next;
  },
});

/**
 * The empty next-cue line the writer turned into action (Escape, Shift+Tab
 * or Backspace), so arrowing away and back doesn't make it a cue again
 * with the list open. Forgotten once the line has text or is gone.
 */
export const setDismissedCueLine = StateEffect.define<number | null>();

export const dismissedCueLineField = StateField.define<number | null>({
  create: () => null,
  update(value, tr) {
    let next = value;
    if (next !== null && tr.docChanged) {
      let merged = false;
      tr.changes.iterChanges((fromA, toA) => {
        if (fromA < next! && toA >= next!) merged = true;
      });
      next = merged || replacesWholeNote(tr) ? null : tr.changes.mapPos(next);
    }
    for (const effect of tr.effects) {
      if (effect.is(setDismissedCueLine)) next = effect.value;
    }
    if (next === null) return null;
    return tr.state.doc.lineAt(next).text.trim() === "" ? next : null;
  },
});
