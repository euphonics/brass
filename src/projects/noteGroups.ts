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

/*
 * The groups of the Project notes panel (#371). A group looks like a
 * folder but is made from tags, real folders, or both: it's a way to look
 * at the notes, and never moves them.
 */

export const DEFAULT_NOTE_GROUPS = "Character: #Character\nResearch: #Research";

/** Notes with these tags are left out of the groups (#380). */
export const DEFAULT_EXCLUDED_TAGS = "#Archive, #Exclude";

/**
 * The tags in "#Archive, #Exclude", without the "#". Commas, spaces, new
 * lines and brackets ("[ #Archive ]") all separate them, since a tag can't
 * have any of those; the "#" can be left out.
 */
export function parseTags(text: string): string[] {
  return text
    .split(/[\s,[\]]+/u)
    .map((tag) => tag.replace(/^#+/u, "").replace(/\/+$/u, ""))
    .filter(Boolean);
}

export interface NoteGroup {
  name: string;
  /** As written, without the "#"; capitals don't matter. */
  tags: string[];
  /** From the project folder; from the top of the vault with a "/" first. */
  folders: string[];
}

/**
 * The groups written one per line as "Name: #tag, Folder/". `problem` says
 * what's wrong with the first line that can't be read; such lines are
 * left out.
 */
export function parseNoteGroups(text: string): {
  groups: NoteGroup[];
  problem: string | null;
} {
  const groups: NoteGroup[] = [];
  let problem: string | null = null;
  for (const line of text.split(/\r?\n/u)) {
    if (line.trim() === "") continue;
    const colon = line.indexOf(":");
    const name = line.slice(0, Math.max(0, colon)).trim();
    const sources = line
      .slice(colon + 1)
      .split(",")
      .map((source) => source.trim())
      .filter(Boolean);
    const tags = sources
      .filter((source) => source.startsWith("#"))
      .map((source) => source.slice(1).replace(/\/+$/u, ""));
    const folders = sources
      .filter((source) => !source.startsWith("#"))
      .map((source) => source.replace(/\/+$/u, ""));
    if (name === "" || sources.length === 0) {
      problem ??= `Write "${line.trim()}" as a name, a colon, then a tag or folder, like Research: #Research`;
    } else if (tags.includes("") || folders.includes("")) {
      problem ??= `"${name}" needs the name of a tag or folder.`;
    } else if (
      groups.some((group) => group.name.toLowerCase() === name.toLowerCase())
    ) {
      problem ??= `"${name}" is there twice. Put its tags and folders on one line, with commas between them.`;
    } else groups.push({ name, tags, folders });
  }
  return { groups, problem };
}

/** A group's folder as a vault path. */
export function groupFolderPath(folder: string, project: string): string {
  if (folder.startsWith("/")) return folder.replace(/^\/+/u, "");
  return `${project}/${folder}`;
}

export type NoteRole = "project" | "script" | "outline" | "boneyard";
const ROLE_ORDER: NoteRole[] = ["project", "script", "outline", "boneyard"];

export interface ProjectNote {
  path: string;
  name: string;
  role: NoteRole | null;
  /** As Obsidian gives them ("#Character/Lead"). */
  tags: readonly string[];
}

export interface GroupedNotes<T extends ProjectNote> {
  /** The project note, scripts, outlines and boneyards, in that order. */
  main: T[];
  groups: { group: NoteGroup; notes: T[] }[];
  /** The notes in no group. */
  other: T[];
}

/** "#Character/Lead" is also in #Character; capitals don't matter. */
function hasTag(note: ProjectNote, tag: string): boolean {
  const wanted = tag.toLowerCase();
  return note.tags.some((raw) => {
    const own = raw.replace(/^#/u, "").toLowerCase();
    return own === wanted || own.startsWith(`${wanted}/`);
  });
}

/**
 * Sort `notes` into their groups. A note can be in several groups. Notes
 * with an `excluded` tag are in none, nor in the others; the main notes
 * always show.
 */
export function groupNotes<T extends ProjectNote>(
  notes: readonly T[],
  groups: readonly NoteGroup[],
  project: string,
  excluded: readonly string[] = [],
): GroupedNotes<T> {
  const byName = (a: T, b: T): number =>
    a.name.localeCompare(b.name, undefined, { numeric: true }) ||
    a.path.localeCompare(b.path);
  const main = notes
    .filter((note) => note.role !== null)
    .sort(
      (a, b) =>
        ROLE_ORDER.indexOf(a.role ?? "boneyard") -
          ROLE_ORDER.indexOf(b.role ?? "boneyard") || byName(a, b),
    );
  const rest = notes
    .filter(
      (note) =>
        note.role === null && !excluded.some((tag) => hasTag(note, tag)),
    )
    .sort(byName);
  const grouped = new Set<T>();
  const result = groups.map((group) => {
    const folders = group.folders.map((folder) =>
      `${groupFolderPath(folder, project)}/`.toLowerCase(),
    );
    const found = rest.filter(
      (note) =>
        group.tags.some((tag) => hasTag(note, tag)) ||
        folders.some((folder) => note.path.toLowerCase().startsWith(folder)),
    );
    for (const note of found) grouped.add(note);
    return { group, notes: found };
  });
  return {
    main,
    groups: result,
    other: rest.filter((note) => !grouped.has(note)),
  };
}
