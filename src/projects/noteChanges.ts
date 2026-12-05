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

import type { CachedMetadata } from "obsidian";
import { pageKind } from "../characters/catalogue";
import { EMOJI_KEY } from "../ui/tabIcons";

/*
 * Which saves matter (#376). Finding the script or project a note belongs
 * with goes through every link in the vault, so Brass remembers the
 * answers. Obsidian reads a note again after every save; this tells the
 * few saves that could change an answer from the rest, by comparing only
 * that note's own properties.
 */

/** The links in properties that say which notes belong together. */
const LINK_KEY =
  /^(?:outline|boneyard|parts|screenplay-project|screenplays)(?:\.|$)/u;

/** All of a note that decides what it is and which notes go with it. */
export function projectFacts(cache: CachedMetadata | null): string {
  const properties: Record<string, unknown> | undefined = cache?.frontmatter;
  return JSON.stringify([
    properties?.screenplay === true,
    pageKind(properties) ?? null,
    properties?.parts ?? null,
    properties?.["screenplay-project"] ?? null,
    (cache?.frontmatterLinks ?? [])
      .filter(({ key }) => LINK_KEY.test(key))
      .map(({ key, link }) => [key, link]),
  ]);
}

/** A note's tags, for the groups in Project notes, and its own tab emoji. */
function tagFacts(cache: CachedMetadata | null): string {
  const properties: Record<string, unknown> | undefined = cache?.frontmatter;
  return JSON.stringify([
    [...new Set((cache?.tags ?? []).map(({ tag }) => tag))].sort(),
    properties?.tags ?? null,
    properties?.tag ?? null,
    properties?.[EMOJI_KEY] ?? null,
  ]);
}

export class NoteChanges {
  private readonly known = new Map<string, { project: string; tags: string }>();

  /**
   * Remember an unchanged note (it was just opened), so its first save can
   * be compared too. Does nothing before Obsidian has read the note.
   */
  remember(path: string, cache: CachedMetadata | null): void {
    if (cache === null || this.known.has(path)) return;
    this.known.set(path, {
      project: projectFacts(cache),
      tags: tagFacts(cache),
    });
  }

  /**
   * Obsidian read a note again: what's different. Everything, for a note
   * not seen before, since what it said earlier is unknown.
   */
  changed(
    path: string,
    cache: CachedMetadata,
  ): { project: boolean; tags: boolean } {
    const before = this.known.get(path);
    const now = { project: projectFacts(cache), tags: tagFacts(cache) };
    this.known.set(path, now);
    return {
      project: before?.project !== now.project,
      tags: before?.tags !== now.tags,
    };
  }

  /** Notes were moved or deleted: their paths may now be other notes'. */
  clear(): void {
    this.known.clear();
  }
}
