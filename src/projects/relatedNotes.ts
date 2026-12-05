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

import { TFile, type App, type TFolder } from "obsidian";

/*
 * Related notes (#290): an outline or other note that belongs with a
 * screenplay gets its writing helpers ("+" names, "$" variables, the "[&"
 * list), using the script's characters and variables. A note belongs with
 * a script when the note's own `screenplays` property links to it (#426),
 * when the script names it in its `outline` property, when it sits in the
 * screenplay's project folder (or a folder inside it), or when it sits in
 * the same folder as a script or a folder right under it (#426), such as
 * the script's Characters folder.
 */

/** Folders up from the note that are searched for its script. */
const MAX_DEPTH = 4;

/** A script whose `outline` property links to `file`. */
export function scriptByOutline(
  app: App,
  file: TFile,
  isScript: (file: TFile) => boolean,
): TFile | null {
  return noteByProperty(app, file, "outline", isScript);
}

type LinkProperty = "outline" | "boneyard";

/**
 * For each note asked about, the notes that name it in a property. Finding
 * them goes through every link in the vault, so it's done once per note
 * and kept until `forgetLinkedNotes` (#376).
 */
const linkedNotes = new WeakMap<
  App,
  Map<string, { key: LinkProperty; source: TFile }[]>
>();

/** A property link, a note's type or a path changed: look again when asked. */
export function forgetLinkedNotes(app: App): void {
  linkedNotes.delete(app);
}

function notesNaming(
  app: App,
  file: TFile,
): { key: LinkProperty; source: TFile }[] {
  let known = linkedNotes.get(app);
  if (known === undefined) {
    known = new Map();
    linkedNotes.set(app, known);
  }
  const remembered = known.get(file.path);
  if (remembered !== undefined) return remembered;

  const found: { key: LinkProperty; source: TFile }[] = [];
  const backlinks = (
    app.metadataCache as unknown as {
      getBacklinksForFile?: (file: TFile) => { keys?: () => Iterable<string> };
    }
  ).getBacklinksForFile?.(file);
  for (const path of backlinks?.keys ? backlinks.keys() : []) {
    const source = app.vault.getAbstractFileByPath(path);
    if (!(source instanceof TFile)) continue;
    const links =
      app.metadataCache.getFileCache(source)?.frontmatterLinks ?? [];
    for (const { key, link } of links) {
      if (
        (key === "outline" || key === "boneyard") &&
        app.metadataCache.getFirstLinkpathDest(link, source.path)?.path ===
          file.path
      )
        found.push({ key, source });
    }
  }
  known.set(file.path, found);
  return found;
}

/** A note (one `isSource` accepts) whose `key` property links to `file`. */
export function noteByProperty(
  app: App,
  file: TFile,
  key: LinkProperty,
  isSource: (file: TFile) => boolean,
): TFile | null {
  return notesByProperty(app, file, key, isSource)[0] ?? null;
}

/** Every note (that `isSource` accepts) whose `key` links to `file`. */
export function notesByProperty(
  app: App,
  file: TFile,
  key: LinkProperty,
  isSource: (file: TFile) => boolean,
): TFile[] {
  const sources = notesNaming(app, file)
    .filter((named) => named.key === key && isSource(named.source))
    .map(({ source }) => source);
  return [...new Set(sources)];
}

/**
 * The script (or screenplay project file) `file` belongs with, or null.
 * `isProject` and `isScript` tell project files and screenplays apart.
 */
export function scriptForRelatedNote(
  app: App,
  file: TFile,
  isProject: (file: TFile) => boolean,
  isScript: (file: TFile) => boolean,
): TFile | null {
  // The note's own word first: its `screenplays` links (#426).
  for (const { key, link } of app.metadataCache.getFileCache(file)
    ?.frontmatterLinks ?? []) {
    if (key !== "screenplays" && !key.startsWith("screenplays.")) continue;
    const target = app.metadataCache.getFirstLinkpathDest(link, file.path);
    if (target !== null && (isScript(target) || isProject(target)))
      return target;
  }
  const byOutline = scriptByOutline(app, file, isScript);
  if (byOutline !== null) return byOutline;
  let folder: TFolder | null = file.parent;
  for (let depth = 0; folder !== null && depth < MAX_DEPTH; depth += 1) {
    const files = folder.children.filter(
      (child): child is TFile => child instanceof TFile && child !== file,
    );
    const project = files.find((child) => isProject(child));
    if (project !== undefined) return project;
    // A lone script counts for notes in its own folder and the folders
    // right under it (Characters, #426), but not from the vault's top
    // level; folders further up count only when they hold a project.
    if (depth === 0 || (depth === 1 && !folder.isRoot())) {
      const script = files.find((child) => isScript(child));
      if (script !== undefined) return script;
    }
    if (folder.isRoot()) break;
    folder = folder.parent;
  }
  return null;
}
