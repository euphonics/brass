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

import {
  exportedFountainLines,
  type ExportedTextOptions,
} from "../export/exportedText";
import { stripObsidianFrontmatter } from "../export/fountain";
import {
  layoutScreenplay,
  usedHeight,
  type ElementWidths,
} from "../export/screenplayLayout";
import type { PageSize, ScreenplayDocument } from "../screenplay/model";
import type { PageMap, PartPages } from "../screenplay/pageMap";
import { parseFountain, withoutActionIndent } from "../screenplay/parser";

/** What the printed text is made from. */
export type PrintedOptions = Omit<ExportedTextOptions, "clean">;

interface Printed {
  document: ScreenplayDocument;
  /** For each line of the printed text, its line in the source. */
  origins: number[];
}

let last: { source: string; options: string; printed: Printed } | null = null;

/**
 * `source` (without properties) as a clean export prints it, and read. The
 * last one is kept: the statistics and the pages are counted from the same
 * text, seconds apart, and reading it is much of the work (#385).
 */
export function printedDocument(
  source: string,
  options: PrintedOptions,
): Printed {
  const key = JSON.stringify([
    options.cleanExport,
    options.markCapitalsAsAction,
  ]);
  if (last !== null && last.options === key && last.source === source)
    return last.printed;
  const { text, origins } = exportedFountainLines(source, {
    clean: true,
    ...options,
  });
  const printed = { document: parseFountain(text), origins };
  last = { source, options: key, printed };
  return printed;
}

export interface PageMapRequest extends PrintedOptions {
  /** The whole text of each note of the script, in order. */
  sources: string[];
  pageSize: PageSize;
  /** Settings that change where lines and pages break. */
  continued: boolean;
  indentAction: boolean;
  /** Widths of dialogue and wrylies, in characters (#433). */
  widths?: ElementWidths;
}

/**
 * Where the script's lines are in its PDF. Null when it can't be laid out
 * (a name too long for a page): the estimate is used instead.
 */
export function computePageMap(request: PageMapRequest): PageMap | null {
  const bodies = request.sources.map(stripObsidianFrontmatter);
  // As loadScreenplayContext joins a project's notes.
  const { document, origins } = printedDocument(bodies.join("\n\n"), request);
  const count = (text: string): number => text.split("\n").length;
  let next = 0;
  const starts = bodies.map((body) => {
    const start = next;
    // Its lines, and the blank line between two notes.
    next += count(body) + 1;
    return start;
  });
  // Properties (and blank lines after them) come off the top of each note.
  const removed = bodies.map(
    (body, at) => count(request.sources[at] ?? "") - count(body),
  );

  // Lines of the printed text, from 1, and where each first prints.
  const placed = new Map<number, { page: number; top: number }>();
  const printed = {
    ...(request.indentAction ? document : withoutActionIndent(document)),
    // It has a page of its own, which isn't counted.
    titlePage: undefined,
  };
  let layout;
  try {
    layout = layoutScreenplay(printed, request.pageSize, undefined, undefined, {
      continued: request.continued,
      widths: request.widths,
      onPlace: (line, page, top) => {
        if (!placed.has(line)) placed.set(line, { page, top });
      },
    });
  } catch {
    return null;
  }

  const parts = bodies.map((): PartPages => ({ lines: [], pages: [] }));
  let part = 0;
  for (const [line, { page, top }] of [...placed].sort(
    ([one], [other]) => one - other,
  )) {
    const origin = origins[line - 1];
    if (origin === undefined) continue;
    while (origin >= (starts[part + 1] ?? Infinity)) part += 1;
    const own = parts[part];
    own?.lines.push(origin - (starts[part] ?? 0) + (removed[part] ?? 0));
    own?.pages.push(page + 1 + top);
  }
  const pages = document.elements.length === 0 ? 0 : layout.pages.length;
  return {
    pages,
    length: pages === 0 ? 0 : pages - 1 + usedHeight(layout),
    parts,
  };
}
