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

import { TFile, TFolder, getAllTags, type App } from "obsidian";
import {
  isCharacterFrontmatter,
  noteType,
  type NoteType,
} from "../characters/catalogue";
import { notesInFolder } from "../editor/projectVariables";
import {
  groupFolderPath,
  type NoteGroup,
  type NoteRole,
  type ProjectNote,
} from "./noteGroups";
import { noteByProperty, scriptByOutline } from "./relatedNotes";
import { projectForFile } from "./vault";

/*
 * The project the Scene outline and Project notes panels show (#371): the
 * folder the writer set, or else the folder of the open note's project.
 */

const STORAGE_KEY = "brass-current-project";
const RECENT_KEY = "brass-recent-projects";
const MAX_RECENT = 10;
/** Folders up from a note that are searched for its project. */
const MAX_DEPTH = 8;
/** At most this many notes are listed. */
export const MAX_PROJECT_NOTES = 2000;

/** At most this many folders are offered as the character folder. */
const MAX_FOLDERS = 500;

/** The folders inside `project`, at any depth (only when the writer asks). */
export function foldersInside(project: TFolder): TFolder[] {
  const found: TFolder[] = [];
  const walk = (at: TFolder): void => {
    for (const child of at.children) {
      if (!(child instanceof TFolder) || found.length >= MAX_FOLDERS) continue;
      found.push(child);
      walk(child);
    }
  };
  walk(project);
  return found;
}

export interface ProjectTests {
  isProject: (file: TFile) => boolean;
  isScript: (file: TFile) => boolean;
}

/** Whether `path` is somewhere inside `folder`. */
export function isInFolder(path: string, folder: TFolder): boolean {
  return path.startsWith(`${folder.path}/`);
}

/**
 * The set project, and the ones set before it, kept for this vault on this
 * device: each device can stay on its own project, and it isn't one of
 * Brass's settings. Never the top of the vault: listing that project's
 * notes would list the whole vault (see PRIVACY.md).
 */
export class CurrentProject {
  constructor(private readonly app: App) {}

  /** The set project's folder; null when none is set or it's gone. */
  get folder(): TFolder | null {
    return this.find(this.app.loadLocalStorage(STORAGE_KEY));
  }

  /** The projects set before, latest first. */
  get recent(): TFolder[] {
    return this.recentPaths()
      .map((path) => this.find(path))
      .filter((folder): folder is TFolder => folder !== null);
  }

  set(folder: TFolder | null): void {
    if (folder?.isRoot()) return;
    this.app.saveLocalStorage(STORAGE_KEY, folder?.path ?? null);
    if (folder === null) return;
    const others = this.recentPaths().filter((path) => path !== folder.path);
    this.app.saveLocalStorage(
      RECENT_KEY,
      [folder.path, ...others].slice(0, MAX_RECENT),
    );
  }

  /** A folder was renamed or moved: stay on the projects inside it. */
  renamed(oldPath: string, newPath: string): void {
    const move = (path: string): string =>
      path === oldPath || path.startsWith(`${oldPath}/`)
        ? newPath + path.slice(oldPath.length)
        : path;
    const path: unknown = this.app.loadLocalStorage(STORAGE_KEY);
    if (typeof path === "string" && move(path) !== path)
      this.app.saveLocalStorage(STORAGE_KEY, move(path));
    const recent = this.recentPaths();
    if (recent.some((item) => move(item) !== item))
      this.app.saveLocalStorage(RECENT_KEY, recent.map(move));
  }

  private find(path: unknown): TFolder | null {
    if (typeof path !== "string" || path === "") return null;
    const found = this.app.vault.getAbstractFileByPath(path);
    return found instanceof TFolder && !found.isRoot() ? found : null;
  }

  private recentPaths(): string[] {
    const paths: unknown = this.app.loadLocalStorage(RECENT_KEY);
    return Array.isArray(paths)
      ? paths.filter((path): path is string => typeof path === "string")
      : [];
  }
}

/**
 * The folder of the project `file` belongs to: its project note's folder,
 * the folder of the script it's the outline of, the nearest folder up with
 * a project note or else a script, or the folder of the note it's the
 * boneyard of. Never the top of the vault, which would be every note.
 */
export function projectFolderOf(
  app: App,
  file: TFile,
  tests: ProjectTests,
): TFolder | null {
  const usable = (folder: TFolder | null | undefined): TFolder | null =>
    folder && !folder.isRoot() ? folder : null;
  const around = (note: TFile): TFolder | null => {
    const own = usable(projectForFile(app, note)?.file.parent);
    if (own !== null) return own;
    let nearest: TFolder | null = null;
    let folder = usable(note.parent);
    for (let depth = 0; folder !== null && depth < MAX_DEPTH; depth += 1) {
      const files = folder.children.filter(
        (child): child is TFile => child instanceof TFile,
      );
      if (files.some(tests.isProject)) return folder;
      if (nearest === null && files.some(tests.isScript)) nearest = folder;
      folder = usable(folder.parent);
    }
    return nearest;
  };
  const script = tests.isScript(file)
    ? null
    : scriptByOutline(app, file, tests.isScript);
  const found = around(script ?? file);
  if (found !== null) return found;
  const source = noteByProperty(app, file, "boneyard", () => true);
  return source === null ? null : around(source);
}

/** What `file` says it is in its `brass` property (#374). */
function typeOf(app: App, file: TFile): NoteType | null {
  return noteType(app.metadataCache.getFileCache(file)?.frontmatter);
}

/** The other notes `file` links to in its property `key`. */
function notesNamed(app: App, file: TFile, key: string): TFile[] {
  return (app.metadataCache.getFileCache(file)?.frontmatterLinks ?? [])
    .filter((link) => link.key === key)
    .map((link) => app.metadataCache.getFirstLinkpathDest(link.link, file.path))
    .filter(
      (target): target is TFile => target !== null && target.path !== file.path,
    );
}

/**
 * The notes of the project in `folder`: every note in it, the outlines and
 * boneyards its notes name (wherever they are), and the notes in folders
 * of the vault that a group names.
 */
export function projectNotes(
  app: App,
  folder: TFolder,
  groups: readonly NoteGroup[],
  tests: ProjectTests,
): (ProjectNote & { file: TFile })[] {
  const files = new Map<string, TFile>();
  for (const file of notesInFolder(folder, undefined, MAX_PROJECT_NOTES))
    files.set(file.path, file);

  const roles = new Map<string, NoteRole>();
  // Only a note's own properties say what it is (#376). The links to
  // outlines and boneyards only add notes kept outside the folder.
  const addRole = (file: TFile): void => {
    const role = tests.isProject(file)
      ? "project"
      : (typeOf(app, file) ?? (tests.isScript(file) ? "script" : null));
    if (role !== null) roles.set(file.path, role);
  };
  for (const file of files.values()) addRole(file);
  // Outlines first: an outline can name its own boneyard (#300).
  for (const key of ["outline", "boneyard"] as const) {
    for (const file of [...files.values()]) {
      if (key === "outline" && roles.get(file.path) !== "script") continue;
      for (const target of notesNamed(app, file, key)) {
        if (files.has(target.path)) continue;
        files.set(target.path, target);
        addRole(target);
      }
    }
  }

  for (const group of groups) {
    for (const path of group.folders) {
      if (!path.startsWith("/")) continue;
      const extra = app.vault.getAbstractFileByPath(groupFolderPath(path, ""));
      if (!(extra instanceof TFolder)) continue;
      for (const file of notesInFolder(extra, undefined, MAX_PROJECT_NOTES))
        files.set(file.path, file);
    }
  }

  return [...files.values()].map((file) => {
    const cache = app.metadataCache.getFileCache(file);
    const tags = cache ? (getAllTags(cache) ?? []) : [];
    return {
      file,
      path: file.path,
      name: file.basename,
      role: roles.get(file.path) ?? null,
      // Brass's character pages count as #Character, tagged or not.
      tags: isCharacterFrontmatter(cache?.frontmatter)
        ? [...tags, "#Character"]
        : tags,
    };
  });
}

/**
 * The script the outline shows for a set project when the open note isn't
 * one of its scripts: `last` (the one open most recently), or else the
 * project note, or else the script changed most recently. Never a
 * boneyard or outline in screenplay format (#372, #374).
 */
export function mainScript(
  app: App,
  folder: TFolder,
  last: string | null,
  tests: ProjectTests,
): TFile | null {
  const notes = notesInFolder(folder, undefined, MAX_PROJECT_NOTES);
  // Not a script, even in screenplay format: notes that say they're a
  // boneyard or an outline (#374), and notes another names as its boneyard.
  const notScripts = new Set([
    ...notes.filter((file) => typeOf(app, file) !== null),
    ...notes.flatMap((file) => notesNamed(app, file, "boneyard")),
  ]);
  const recent = notes.find((file) => file.path === last);
  if (
    recent !== undefined &&
    !notScripts.has(recent) &&
    (tests.isScript(recent) || tests.isProject(recent))
  )
    return recent;
  const project = notes.find(tests.isProject);
  if (project !== undefined) return project;
  let newest: TFile | null = null;
  for (const file of notes) {
    if (!tests.isScript(file) || notScripts.has(file)) continue;
    if (newest === null || file.stat.mtime > newest.stat.mtime) newest = file;
  }
  return newest;
}

/**
 * The folders to pick a project from, without looking through the vault:
 * the open note's project, the projects of the other open notes, the ones
 * set before, then the folders the open note is in (a new project may not
 * have a script yet).
 */
export function projectChoices(
  app: App,
  open: TFile | null,
  otherOpen: readonly TFile[],
  recent: readonly TFolder[],
  tests: ProjectTests,
): TFolder[] {
  const found = new Set<TFolder>();
  for (const file of [...(open ? [open] : []), ...otherOpen]) {
    const folder = projectFolderOf(app, file, tests);
    if (folder !== null) found.add(folder);
  }
  for (const folder of recent) found.add(folder);
  let folder = open?.parent ?? null;
  while (folder !== null && !folder.isRoot()) {
    found.add(folder);
    folder = folder.parent;
  }
  return [...found];
}
