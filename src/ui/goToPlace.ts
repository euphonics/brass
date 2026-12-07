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

import { MarkdownView, TFile, type App } from "obsidian";

/**
 * Open `path` (in the note's open tab if it has one, else this tab or a
 * new one) with the cursor at `offset`, scrolled into view. From the
 * Threads navigator, which moved to Arvnfig (2026-12-07).
 */
export async function goToPlace(
  app: App,
  path: string,
  offset: number,
  newTab = false,
): Promise<void> {
  const { workspace, vault } = app;
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) return;
  const open = newTab
    ? undefined
    : workspace
        .getLeavesOfType("markdown")
        .find(
          (leaf) =>
            leaf.view instanceof MarkdownView && leaf.view.file?.path === path,
        );
  const leaf = open ?? workspace.getLeaf(newTab ? "tab" : false);
  if (open) workspace.setActiveLeaf(open, { focus: true });
  else await leaf.openFile(file);
  const opened = leaf.view;
  if (!(opened instanceof MarkdownView)) return;
  const editor = opened.editor;
  const pos = editor.offsetToPos(offset);
  editor.setCursor(pos);
  editor.scrollIntoView({ from: pos, to: pos }, true);
  editor.focus();
}
