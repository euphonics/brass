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

import { MarkdownView, Notice, TFile, type App } from "obsidian";
import type BrassPlugin from "../main";
import { notesByProperty } from "../projects/relatedNotes";
import {
  linkedName,
  movePieces,
  places,
  selectionPieces,
  targetPath,
  type Moved,
  type Target,
} from "../screenplay/moveText";
import { pickOne } from "./linkedNote";
import { outlineForScript } from "./linkSceneHeadings";

/*
 * Move selection to the outline, or to the pages (#381). See moveText.ts
 * for where the text goes. The other note gets the text first; only then
 * is it taken out here, and only if nothing changed meanwhile, so it can
 * end up in both notes but never in neither.
 */

export type MoveTo = "outline" | "pages";

/** "Night Outline" -> "night": the script it's named after (#337). */
export function scriptNameFor(outline: string): string | null {
  return /^(.+?)\s+outline$/iu.exec(outline)?.[1]?.toLowerCase() ?? null;
}

/** "Act 1 › Chase (new heading)", for the notice. */
export function movedText({ path, isNew }: Moved): string {
  return path.length === 0
    ? "before the first heading"
    : `under ${path.join(" › ")}${isNew ? " (new heading)" : ""}`;
}

/** The scripts whose outline is `file`. */
function scriptsForOutline(plugin: BrassPlugin, file: TFile): TFile[] {
  const linked = notesByProperty(plugin.app, file, "outline", (other) =>
    plugin.isScript(other),
  );
  return linked.length > 0 ? linked : scriptsNamedLike(plugin, file);
}

/**
 * "Night" for "Night Outline", in the same folder: a .fountain file can't
 * name its outline in a property. Looks only at that folder, and only for
 * a note with such a name.
 */
export function scriptsNamedLike(plugin: BrassPlugin, file: TFile): TFile[] {
  const name = scriptNameFor(file.basename);
  if (name === null) return [];
  return (file.parent?.children ?? []).filter(
    (child): child is TFile =>
      child instanceof TFile &&
      child !== file &&
      child.basename.toLowerCase() === name &&
      plugin.isScript(child),
  );
}

async function pagesForOutline(
  plugin: BrassPlugin,
  file: TFile,
): Promise<TFile | null> {
  const scripts = scriptsForOutline(plugin, file);
  if (scripts.length > 1)
    return pickOne(
      plugin.app,
      "Move to which script?",
      "Pick the script",
      scripts,
      (script) => script.path,
    );
  if (scripts.length === 0)
    new Notice(
      "No script has this note as its outline. Set the script's outline property to this note first.",
      10000,
    );
  return scripts[0] ?? null;
}

/** An editor with `file` open for editing, or null. */
function openEditor(app: App, file: TFile) {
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
async function changeNote(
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

export async function moveSelectionTo(
  plugin: BrassPlugin,
  view: MarkdownView,
  to: MoveTo,
): Promise<void> {
  const { app } = plugin;
  const { editor, file } = view;
  if (file === null) return;
  if (editor.getSelection().trim() === "") {
    new Notice(`Select the text to move to the ${to}.`);
    return;
  }
  const other =
    to === "outline"
      ? await outlineForScript(plugin, file, editor, true)
      : await pagesForOutline(plugin, file);
  if (other === null) return;
  if (other === file || view.file !== file) return;

  // Read now: setting the outline property moved the text.
  const source = editor.getValue();
  const found = selectionPieces(
    source,
    editor.posToOffset(editor.getCursor("from")),
    editor.posToOffset(editor.getCursor("to")),
    to === "outline",
  );
  if (found === null) {
    new Notice("Select text below the note's properties.");
    return;
  }
  const lines = source.split("\n");
  const before =
    openEditor(app, other)?.getValue() ?? (await app.vault.read(other));
  const result = await movePieces(
    before,
    to === "pages",
    found.pieces,
    places(source, to === "outline"),
    (piece) =>
      linkedName(
        lines,
        piece.anchors,
        (name) =>
          app.metadataCache.getFirstLinkpathDest(name.trim(), file.path) ===
          other,
      ),
    (piece, targets, all) =>
      pickOne<Target>(
        app,
        `Where in ${other.basename}?`,
        `Pick a heading for "${piece.path[piece.path.length - 1]?.text ?? "the text"}"`,
        targets,
        (target) => {
          const path = targetPath(piece, target, all);
          return target.kind === "new"
            ? `Add a heading: ${path.join(" › ")}`
            : path.join(" › ");
        },
      ),
  );
  if (result === null) return;

  const changedMeanwhile = (): boolean =>
    view.file !== file || editor.getValue() !== source;
  if (
    changedMeanwhile() ||
    !(await changeNote(app, other, before, result.text))
  ) {
    new Notice(
      "Nothing was moved: one of the notes changed meanwhile. Try again.",
      10000,
    );
    return;
  }
  if (changedMeanwhile()) {
    new Notice(
      `The text was added to ${other.basename}, but this note changed meanwhile, so it's still here too.`,
      15000,
    );
    return;
  }
  editor.transaction({
    changes: found.edits.map((edit) => ({
      from: editor.offsetToPos(edit.from),
      to: editor.offsetToPos(edit.to),
      text: edit.insert,
    })),
  });
  const where = [...new Set(result.moved.map(movedText))];
  new Notice(
    `Moved to ${other.basename}, ${where.slice(0, 3).join("; ")}${
      where.length > 3 ? `; and ${where.length - 3} more` : ""
    }.`,
    8000,
  );
}
