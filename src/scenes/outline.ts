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

import { markEmphasis, visibleText } from "../export/emphasis";
import { stripLineComment } from "../screenplay/lines";
import { pageFrom, type PageMap } from "../screenplay/pageMap";
import { stripThreads } from "../screenplay/threads";
import {
  filterScenes,
  isFiltered,
  type SceneFile,
  type SceneFilters,
} from "./model";

/*
 * The Scenes panel's outline (#369): headings hold the headings below them
 * and their scenes. A slugline always sits one level under the heading it
 * follows, whatever that heading's level. A script in several files gets a
 * row for each file on top.
 */

export interface OutlineNode {
  kind: "part" | "heading" | "scene";
  /** How many `#` a heading has; 0 for the others. */
  level: number;
  /** Stays the same while the text around it changes; keeps rows closed. */
  key: string;
  /** Which file, and which of its `sections` or `scenes` (parts: 0). */
  file: number;
  index: number;
  title: string;
  synopsis: string;
  /** The approximate page it starts on; null for a part. */
  page: number | null;
  children: OutlineNode[];
}

/** A heading, slugline or synopsis as the writer reads it, without marks. */
export function outlineText(text: string): string {
  const words = stripThreads(stripLineComment(text)).replace(
    /!?\[\[([^\][|]+)(?:\|([^\][]*))?\]\]/gu,
    (_, target: string, alias: string | undefined) => {
      if (alias?.trim()) return alias.trim();
      // "[[Outline#Jen on a run]]" reads as "Jen on a run".
      const last = target.split("#").pop()?.trim() || target;
      return last.slice(last.lastIndexOf("/") + 1).trim();
    },
  );
  return visibleText(markEmphasis(words)).trim();
}

/** "# Act 1 ##" -> "Act 1". */
function headingTitle(heading: string): string {
  const text = heading.replace(/^#+\s+/u, "").replace(/\s+#+$/u, "");
  return outlineText(text) || text;
}

/** ".HALL" -> "HALL": the "." only marks the line as a slugline. */
function sluglineTitle(heading: string): string {
  const text = heading.replace(/^\.(?=[^.])/u, "");
  return outlineText(text) || text;
}

function synopsisText(synopsis: string): string {
  return synopsis.split("\n").map(outlineText).filter(Boolean).join("\n");
}

/**
 * "p. 15": the page a row prints on, as on the PDF (page 15.5 is on page
 * 15). With a scene's length: "p. 10 (2.5 pages)" (#439, #440).
 */
export function pageLabel(page: number, length?: number): string {
  const at = `p. ${Math.max(1, Math.floor(page))}`;
  if (length === undefined) return at;
  const pages = Number(Math.max(0, length).toFixed(1));
  return `${at} (${pages} ${pages === 1 ? "page" : "pages"})`;
}

/**
 * The outline of `files`. With a search or filter on, only the matching
 * scenes are left, under their headings. A search also finds headings,
 * unless a character, location or time is picked (headings have none).
 */
export function buildOutline(
  files: readonly SceneFile[],
  filters: SceneFilters,
  /** The script's pages; null to use the files' own estimates. */
  pages: PageMap | null = null,
): OutlineNode[] {
  const root: OutlineNode[] = [];
  const filtered = isFiltered(filters);
  const query = filters.query.trim().toLocaleLowerCase();
  const findHeadings =
    query !== "" && !filters.character && !filters.location && !filters.time;

  const keep = new Set<OutlineNode>();
  for (const [fileIndex, file] of files.entries()) {
    if (filters.part && file.path !== filters.part) continue;
    let top = root;
    let prefix = file.path;
    if (files.length > 1) {
      const part: OutlineNode = {
        kind: "part",
        level: 0,
        key: file.path,
        file: fileIndex,
        index: 0,
        title: (file.path.split("/").pop() ?? file.path).replace(
          /\.(?:md|fountain)$/iu,
          "",
        ),
        synopsis: "",
        page: null,
        children: [],
      };
      root.push(part);
      top = part.children;
      prefix = part.key;
    }
    const matching = new Set(filterScenes(file.scenes, filters));
    const rows = [
      ...file.sections.map((item, index) => ({
        item,
        index,
        level: item.level,
        scene: null,
      })),
      ...file.scenes.map((item, index) => ({
        item,
        index,
        level: 0,
        scene: item,
      })),
    ].sort((a, b) => a.item.start - b.item.start);
    // The open headings, outermost first.
    const open: { level: number; node: OutlineNode }[] = [];
    const seen = new Map<string, number>();
    for (const { item, index, level, scene } of rows) {
      if (scene === null) {
        while (open.length && (open[open.length - 1]?.level ?? 0) >= level)
          open.pop();
      }
      const parent = open[open.length - 1]?.node;
      const title =
        scene === null
          ? headingTitle(item.heading)
          : sluglineTitle(item.heading);
      // The same title twice under one heading: count them.
      const base = `${parent?.key ?? prefix}\n${title}`;
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const node: OutlineNode = {
        kind: scene === null ? "heading" : "scene",
        level,
        key: `${base}\n${count}`,
        file: fileIndex,
        index,
        title,
        synopsis: synopsisText(item.synopsis),
        page: pages ? pageFrom(pages, fileIndex, item.line) : item.page,
        children: [],
      };
      (parent?.children ?? top).push(node);
      if (scene === null) open.push({ level, node });
      if (
        scene === null
          ? findHeadings &&
            `${item.heading}\n${item.synopsis}`
              .toLocaleLowerCase()
              .includes(query)
          : matching.has(scene)
      )
        keep.add(node);
    }
  }
  if (!filtered) return root;
  const prune = (nodes: OutlineNode[]): OutlineNode[] =>
    nodes.flatMap((node) => {
      const children = prune(node.children);
      return keep.has(node) || children.length ? [{ ...node, children }] : [];
    });
  return prune(root);
}

/** A heading or slugline, for Obsidian's Outline (#377). */
export interface SceneRow {
  kind: "heading" | "scene";
  /** 0 for a scene. */
  level: number;
  line: number;
  start: number;
  /** The line as written. */
  text: string;
  title: string;
  synopsis: string;
  page: number;
  /** A scene's length in pages, once the pages are counted (#440). */
  length?: number;
}

/**
 * `rows` of part `part` with their pages, and each scene's length: up to
 * the next scene, or to the end of the part. The same array if they match.
 */
export function rowsWithPages(
  rows: SceneRow[],
  map: PageMap | null,
  part: number,
): SceneRow[] {
  if (map === null) return rows;
  const pages = rows.map((row) => pageFrom(map, part, row.line));
  let end = pageFrom(map, part, Number.MAX_SAFE_INTEGER);
  const lengths: (number | undefined)[] = rows.map(() => undefined);
  for (let at = rows.length - 1; at >= 0; at -= 1) {
    if (rows[at]?.kind !== "scene") continue;
    const page = pages[at] ?? 0;
    lengths[at] = Math.max(0, end - page);
    end = page;
  }
  const paged = rows.map((row, at) => {
    const page = pages[at] ?? row.page;
    const length = lengths[at];
    return pageLabel(page, length) === pageLabel(row.page, row.length)
      ? row
      : { ...row, page, ...(length === undefined ? {} : { length }) };
  });
  return paged.some((row, at) => row !== rows[at]) ? paged : rows;
}

/** The headings and sluglines of `file`, in order. */
export function sceneRows(file: SceneFile): SceneRow[] {
  return [
    ...file.sections.map((item): SceneRow => ({
      kind: "heading",
      level: item.level,
      line: item.line,
      start: item.start,
      text: item.heading,
      title: headingTitle(item.heading),
      synopsis: synopsisText(item.synopsis),
      page: item.page,
    })),
    ...file.scenes.map((item): SceneRow => ({
      kind: "scene",
      level: 0,
      line: item.line,
      start: item.start,
      text: item.heading,
      title: sluglineTitle(item.heading),
      synopsis: synopsisText(item.synopsis),
      page: item.page,
    })),
  ].sort((a, b) => a.start - b.start);
}

/** Every node of `nodes`, in order from top to bottom. */
export function flattenOutline(nodes: readonly OutlineNode[]): OutlineNode[] {
  return nodes.flatMap((node) => [node, ...flattenOutline(node.children)]);
}

/** Which rows are closed, by their keys. */
export interface OutlineFold {
  closed: Set<string>;
  /** Open rows that only show the headings one level down. */
  headingsOnly: Set<string>;
}

/** Whether `child` is hidden when `parent` only shows headings. */
export function isBelowHeadings(
  parent: OutlineNode,
  child: OutlineNode,
): boolean {
  return child.kind !== "heading" || child.level > parent.level + 1;
}

/**
 * The steps of the collapse button (#387): the main headings, then also the
 * headings one level down but no scenes, then everything. Steps that would
 * look the same are left out. The main headings are the highest the script
 * uses, usually `#`. A file's row stays open, unless the file has no
 * headings.
 */
export function foldSteps(nodes: readonly OutlineNode[]): OutlineFold[] {
  const all = flattenOutline(nodes);
  const top = Math.min(
    ...all.flatMap(({ kind, level }) => (kind === "heading" ? [level] : [])),
  );
  const main: OutlineFold = { closed: new Set(), headingsOnly: new Set() };
  const both: OutlineFold = { closed: new Set(), headingsOnly: new Set() };
  for (const node of all) {
    const { kind, level, key, children } = node;
    if (children.length === 0) continue;
    if (kind === "part" && children.some((child) => child.kind === "heading"))
      continue;
    main.closed.add(key);
    const below = children.filter((child) => isBelowHeadings(node, child));
    if (kind !== "heading" || level !== top || below.length === children.length)
      both.closed.add(key);
    else if (below.length > 0) both.headingsOnly.add(key);
  }
  const steps: OutlineFold[] = [];
  const everything = {
    closed: new Set<string>(),
    headingsOnly: new Set<string>(),
  };
  for (const step of [main, both, everything])
    if (!steps.some((other) => sameFold(other, step))) steps.push(step);
  return steps;
}

function sameFold(a: OutlineFold, b: OutlineFold): boolean {
  const same = (one: Set<string>, two: Set<string>): boolean =>
    one.size === two.size && [...one].every((key) => two.has(key));
  return same(a.closed, b.closed) && same(a.headingsOnly, b.headingsOnly);
}

/**
 * The step after `current`. When the writer has opened or closed rows
 * themselves, so it's none of them, that's the first one.
 */
export function nextFold(
  nodes: readonly OutlineNode[],
  current: OutlineFold,
): OutlineFold {
  // Rows that are gone, or have nothing inside now, don't count.
  const keys = flattenOutline(nodes).flatMap(({ key, children }) =>
    children.length > 0 ? [key] : [],
  );
  const now: OutlineFold = {
    closed: new Set(keys.filter((key) => current.closed.has(key))),
    headingsOnly: new Set(keys.filter((key) => current.headingsOnly.has(key))),
  };
  const steps = foldSteps(nodes);
  const at = steps.findIndex((step) => sameFold(step, now));
  return (
    steps[(at + 1) % steps.length] ?? {
      closed: new Set(),
      headingsOnly: new Set(),
    }
  );
}
