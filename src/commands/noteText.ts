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

import { MarkdownView, type App, type TFile } from "obsidian";

/** An editor with `file` open for editing, or null. */
export function openEditor(app: App, file: TFile) {
  for (const { view } of app.workspace.getLeavesOfType("markdown"))
    if (
      view instanceof MarkdownView &&
      view.file === file &&
      view.getMode() === "source"
    )
      return view.editor;
  return null;
}

/**
 * Change `file` from `before` to `after`: in its editor when it's open, so
 * Undo works there and unsaved typing is kept. False, with nothing
 * changed, when it no longer reads `before`.
 */
export async function changeNote(
  app: App,
  file: TFile,
  before: string,
  after: string,
): Promise<boolean> {
  const editor = openEditor(app, file);
  if (editor === null) {
    let changed = false;
    await app.vault.process(file, (text) => {
      changed = text === before;
      return changed ? after : text;
    });
    return changed;
  }
  if (editor.getValue() !== before) return false;
  // Only the part that's different, so the cursor and folds there stay.
  let start = 0;
  const shorter = Math.min(before.length, after.length);
  while (start < shorter && before[start] === after[start]) start += 1;
  let same = 0;
  while (
    same < shorter - start &&
    before[before.length - 1 - same] === after[after.length - 1 - same]
  )
    same += 1;
  editor.transaction({
    changes: [
      {
        from: editor.offsetToPos(start),
        to: editor.offsetToPos(before.length - same),
        text: after.slice(start, after.length - same),
      },
    ],
  });
  return editor.getValue() === after;
}

/** Save `file` now if it's open for editing. */
export async function saveNote(app: App, file: TFile): Promise<void> {
  for (const { view } of app.workspace.getLeavesOfType("markdown"))
    if (
      view instanceof MarkdownView &&
      view.file === file &&
      view.getMode() === "source"
    ) {
      await view.save();
      return;
    }
}
