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

import type { SceneRow } from "./outline";

/*
 * Moving a scene, or a heading with all that's under it, by dragging its
 * row in Obsidian's Outline (#384). Works on the script's current text.
 */

type Row = Pick<SceneRow, "kind" | "level" | "start">;

/** Under every heading. */
const SCENE_LEVEL = 7;
const levelOf = (row: Row): number =>
  row.kind === "scene" ? SCENE_LEVEL : row.level;

/** The row after `rows[index]` and everything under it. */
export function sectionEnd(rows: readonly Row[], index: number): number {
  const row = rows[index];
  if (!row) return rows.length;
  const next = rows.findIndex(
    (other, at) => at > index && levelOf(other) <= levelOf(row),
  );
  return next === -1 ? rows.length : next;
}

/**
 * `text` with the section of `rows[from]` moved to before `rows[to]` (or
 * to the end), and a blank line between sections; null when it's already
 * there. A heading never goes between scenes, where it would take the ones
 * below it: it goes after them.
 */
export function moveSection(
  text: string,
  rows: readonly Row[],
  from: number,
  to: number,
): string | null {
  const row = rows[from];
  if (!row || to < 0) return null;
  let target = Math.min(to, rows.length);
  if (row.kind === "heading")
    while (rows[target]?.kind === "scene") target += 1;
  const end = sectionEnd(rows, from);
  if (target >= from && target <= end) return null;

  // The blank lines that end the note stay there.
  const body = text.trimEnd();
  const at = (index: number): number => rows[index]?.start ?? body.length;
  const section = body.slice(at(from), at(end));
  const parts =
    target < from
      ? [
          body.slice(0, at(target)),
          section,
          body.slice(at(target), at(from)),
          body.slice(at(end)),
        ]
      : [
          body.slice(0, at(from)),
          body.slice(at(end), at(target)),
          section,
          body.slice(at(target)),
        ];
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  let moved = "";
  for (const part of parts) {
    if (part === "") continue;
    if (moved !== "" && !/\n[ \t]*\r?\n$/u.test(moved))
      moved += /\n$/u.test(moved) ? eol : eol + eol;
    moved += part;
  }
  return moved.trimEnd() + text.slice(body.length);
}

/** A row on screen, for `dropIndex`. */
export interface DropRow {
  top: number;
  bottom: number;
  /** Whether it has rows under it, and whether they're hidden. */
  foldable: boolean;
  collapsed: boolean;
}

/**
 * Which row a drop at height `y` goes before, as Obsidian's line shows:
 * above or below the row it's on (below one with rows under it, except at
 * its very top edge). Below a closed heading is after all that's in it.
 * `rows` has null for rows that aren't on screen. Null when it's nowhere.
 */
export function dropIndex(
  rows: readonly (DropRow | null)[],
  y: number,
  endOf: (index: number) => number,
): number | null {
  let last: { index: number; row: DropRow } | null = null;
  for (const [index, row] of rows.entries()) {
    if (row === null) continue;
    last = { index, row };
    // Above the first, or in the gap above this one.
    if (y < row.top) return index;
    if (y > row.bottom) continue;
    const half = (row.bottom - row.top) / 2;
    const fromMiddle = y - (row.top + half);
    const below =
      fromMiddle > 0 || (row.foldable && Math.abs(fromMiddle) / half < 0.9);
    if (!below) return index;
    return row.collapsed ? endOf(index) : index + 1;
  }
  if (last === null) return null;
  return last.row.collapsed ? endOf(last.index) : last.index + 1;
}
