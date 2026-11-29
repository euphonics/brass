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

import { estimateRuntimeMinutes } from "./runtime";
import type { ScreenplayStatistics } from "./model";

/*
 * Pages as the PDF has them (#385): the PDF's own layout, run on the text
 * without drawing anything, says which page each line of each note is on.
 * See pageLayout.ts (which makes it, in the worker) and pageCounts.ts
 * (which decides when).
 */

/** The printed lines of one note, in order, and where each one starts. */
export interface PartPages {
  /** Line numbers in the note, from 0, properties included. */
  lines: number[];
  /** For each, its page: 1 is the top of page 1, 2.5 halfway down page 2. */
  pages: number[];
}

export interface PageMap {
  /** How many pages the script prints on, without the title page. */
  pages: number;
  /** The same, with only the part used of the last page. */
  length: number;
  /** One for each note, in order. */
  parts: PartPages[];
}

/** How many of `lines` (in order) are before `line`. */
function countBefore(lines: readonly number[], line: number): number {
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((lines[middle] ?? Infinity) < line) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Where what starts on `line` begins: the next printed line's page, since
 * headings and notes don't print. After the last one, where the script's
 * next note begins, or where the script ends.
 */
export function pageFrom(map: PageMap, part: number, line: number): number {
  const own = map.parts[part];
  const next = own?.pages[countBefore(own.lines, line)];
  if (next !== undefined) return next;
  for (const later of map.parts.slice(part + 1))
    if (later.pages[0] !== undefined) return later.pages[0];
  // Just after a full last page is still that page.
  return map.pages === 0 ? 1 : Math.min(map.length + 1, map.pages + 0.99);
}

/**
 * The page the cursor is on, on `line`: the page of that line, or of the
 * last printed line before it.
 */
export function pageAt(map: PageMap, part: number, line: number): number {
  const own = map.parts[part];
  const last = own?.pages[countBefore(own.lines, line + 1) - 1];
  return Math.floor(last ?? pageFrom(map, part, line));
}

/** `statistics` with the PDF's page count, and the runtime it gives. */
export function withPages(
  statistics: ScreenplayStatistics,
  map: PageMap | null,
  minutesPerPage: number,
): ScreenplayStatistics {
  if (map === null) return statistics;
  return {
    ...statistics,
    printedPages: map.pages,
    estimatedRuntimeMinutes: estimateRuntimeMinutes(map.length, minutesPerPage),
  };
}
