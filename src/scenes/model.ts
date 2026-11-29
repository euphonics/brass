/*
 * Copyright 2026 Christian Grobmeier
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

import { isMarkdownHeading, isSceneHeading } from "../screenplay/lines";
import { linesPerPage, estimateScreenplayPages } from "../screenplay/estimator";
import { parseFountain } from "../screenplay/parser";
import { parseSceneHeadingParts } from "../screenplay/indexer";
import { calculateStatistics } from "../screenplay/statistics";
import type { PageSize } from "../screenplay/model";
import { extractFountainTitlePage } from "../screenplay/titlePage";

export interface Scene {
  path: string;
  start: number;
  end: number;
  line: number;
  heading: string;
  text: string;
  synopsis: string;
  characters: string[];
  location: string;
  time: string;
  page: number;
}
/** A heading ("# Act 1") and the text up to the next heading or slugline. */
export interface Section {
  path: string;
  start: number;
  end: number;
  line: number;
  heading: string;
  level: number;
  text: string;
  synopsis: string;
  page: number;
}
export interface SceneFile {
  path: string;
  source: string;
  scenes: Scene[];
  sections: Section[];
  issue: string | null;
  pages: number;
}
export interface SceneFilters {
  query: string;
  part: string;
  character: string;
  location: string;
  time: string;
}
export const EMPTY_SCENE_FILTERS: SceneFilters = {
  query: "",
  part: "",
  character: "",
  location: "",
  time: "",
};

/**
 * Whether a boneyard (`/* … *\/`) or note (`[[ … ]]`) is still open after
 * `line`, given whether one was open before it. Markers are read left to
 * right; inside a boneyard only its end counts, and likewise for a note.
 */
export function scanMarkers(
  line: string,
  comment: boolean,
  note: boolean,
): { comment: boolean; note: boolean } {
  let at = 0;
  while (at < line.length) {
    if (comment || note) {
      const end = line.indexOf(comment ? "*/" : "]]", at);
      if (end < 0) break;
      comment = note = false;
      at = end + 2;
      continue;
    }
    const open = line.indexOf("/*", at);
    const link = line.indexOf("[[", at);
    if (open < 0 && link < 0) break;
    if (link < 0 || (open >= 0 && open < link)) {
      comment = true;
      at = open + 2;
    } else {
      note = true;
      at = link + 2;
    }
  }
  return { comment, note };
}

/**
 * The synopsis lines under a block's first line, as line numbers in the
 * block (`to` is past the last one). Blank lines may come before or between
 * them; any other line ends the search. Null when there are none.
 */
function synopsisLines(
  lines: readonly string[],
): { from: number; to: number } | null {
  let from = -1;
  let to = -1;
  for (let at = 1; at < lines.length; at += 1) {
    const line = lines[at] ?? "";
    if (/^\s*=(?!=)/u.test(line)) {
      if (from < 0) from = at;
      to = at + 1;
    } else if (line.trim() !== "") break;
  }
  return from < 0 ? null : { from, to };
}

function synopsisOf(text: string): string {
  const lines = text.split("\n");
  const found = synopsisLines(lines);
  if (found === null) return "";
  return lines
    .slice(found.from, found.to)
    .filter((line) => line.trim() !== "")
    .map((line) => line.trim().slice(1).trim())
    .join("\n");
}

export function sceneFile(
  path: string,
  source: string,
  pageSize: PageSize = "us-letter",
  pageOffset = 0,
): SceneFile {
  // Offsets always refer to the unmodified source, including CRLF and frontmatter.
  const raw = source.split("\n");
  let bodyStart = 0;
  if (raw[0]?.replace(/^\uFEFF/u, "").trim() === "---") {
    const closing = raw.findIndex(
      (line, index) => index > 0 && line.trim() === "---",
    );
    if (closing < 0)
      return {
        path,
        source,
        scenes: [],
        sections: [],
        pages: 0,
        issue: "Unclosed frontmatter: scene changes are disabled.",
      };
    bodyStart = closing + 1;
  }
  const body = extractFountainTitlePage(
    raw
      .slice(bodyStart)
      .map((line) => line.replace(/^\uFEFF/u, "").replace(/\r$/u, "")),
  ).lines;
  const starts: { start: number; line: number; heading: string }[] = [];
  // Section lines ("# Act One", Markdown headings): a scene ends before the
  // next one, so moving or editing a scene never carries a section along.
  const sections: { start: number; line: number; heading: string }[] = [];
  let offset = 0;
  let comment = false;
  let note = false;
  let fence = false;
  let issue: string | null = null;
  for (const [index, line] of raw.entries()) {
    const text = (body[index - bodyStart] ?? "").trim();
    if (index >= bodyStart) {
      // A line is a heading or section only when it starts outside any
      // boneyard, note or fence. Headings inside them are ignored, so a
      // closed boneyard, note or fence always sits inside one scene and
      // moves with it.
      const outside = !comment && !note;
      if (outside && /^(?:```|~~~)/u.test(text)) fence = !fence;
      else if (outside && !fence && isSceneHeading(text))
        starts.push({ start: offset, line: index, heading: text });
      else if (outside && !fence && /^#/u.test(text))
        sections.push({ start: offset, line: index, heading: text });
      if (!fence) ({ comment, note } = scanMarkers(text, comment, note));
    }
    offset += line.length + (index < raw.length - 1 ? 1 : 0);
  }
  // Only a boneyard or note that never closes hides where scenes end.
  if (comment || note)
    issue =
      "A boneyard (/*) or note ([[) is never closed; moving and adding scenes is off until it is.";
  // Every part of the text counts toward the pages, also what comes before
  // the first slugline or between a heading and its first slugline. Each
  // part is read once, and rounded only when shown.
  const perPage = linesPerPage(pageSize);
  // The line break that ends a part isn't a blank line of its own.
  const parse = (text: string) => parseFountain(text.replace(/\r?\n$/u, ""));
  const pagesIn = (document: ReturnType<typeof parseFountain>): number =>
    estimateScreenplayPages(document, pageSize).formattedLines / perPage;
  const blocks = [
    ...starts.map((item) => ({ ...item, scene: true })),
    ...sections.map((item) => ({ ...item, scene: false })),
  ].sort((a, b) => a.start - b.start);
  const opening = source.slice(0, blocks[0]?.start ?? 0);
  let page = pageOffset + 1 + (opening ? pagesIn(parse(opening)) : 0);
  const scenes: Scene[] = [];
  const headings: Section[] = [];
  for (const [index, { scene, ...item }] of blocks.entries()) {
    const end = blocks[index + 1]?.start ?? source.length;
    const text = source.slice(item.start, end);
    const document = parse(text);
    const block = {
      ...item,
      path,
      end,
      text,
      synopsis: synopsisOf(text),
      page,
    };
    if (scene) {
      const parts = parseSceneHeadingParts(item.heading);
      scenes.push({
        ...block,
        characters: [
          ...new Set(
            document.elements
              .filter((element) => element.type === "character")
              .map((element) => element.text),
          ),
        ],
        location: parts?.location ?? "",
        time: parts?.timeOfDay ?? "",
      });
    } else if (isMarkdownHeading(item.heading)) {
      // Other "#" lines (a "#tag") end a scene but aren't headings.
      headings.push({
        ...block,
        level: /^#+/u.exec(item.heading)?.[0].length ?? 1,
      });
    }
    page += pagesIn(document);
  }
  return {
    path,
    source,
    scenes,
    sections: headings,
    issue,
    pages: calculateStatistics(parseFountain(source), {
      pageSize,
      minutesPerPage: 1,
    }).estimatedPages,
  };
}

const sceneFileCache = new Map<
  string,
  { source: string; pageSize: PageSize; pageOffset: number; file: SceneFile }
>();

/**
 * `sceneFile`, reusing the last result for this path while its text, page
 * size and starting page are unchanged. The Scenes panel refreshes on every
 * cursor move, and most of those don't change the text.
 */
export function cachedSceneFile(
  path: string,
  source: string,
  pageSize: PageSize = "us-letter",
  pageOffset = 0,
): SceneFile {
  const cached = sceneFileCache.get(path);
  if (
    cached !== undefined &&
    cached.source === source &&
    cached.pageSize === pageSize &&
    cached.pageOffset === pageOffset
  ) {
    return cached.file;
  }
  const file = sceneFile(path, source, pageSize, pageOffset);
  // Keep one entry per path, and only a few paths.
  sceneFileCache.delete(path);
  if (sceneFileCache.size >= 8) {
    const oldest = sceneFileCache.keys().next().value;
    if (oldest !== undefined) sceneFileCache.delete(oldest);
  }
  sceneFileCache.set(path, { source, pageSize, pageOffset, file });
  return file;
}

export function filterScenes(
  scenes: readonly Scene[],
  filters: SceneFilters,
): Scene[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return scenes.filter(
    (scene) =>
      (!query ||
        `${scene.heading}\n${scene.synopsis}`
          .toLocaleLowerCase()
          .includes(query)) &&
      (!filters.part || scene.path === filters.part) &&
      (!filters.character || scene.characters.includes(filters.character)) &&
      (!filters.location || scene.location === filters.location) &&
      (!filters.time || scene.time === filters.time),
  );
}

/** Whether any search or filter is on. */
export function isFiltered(filters: SceneFilters): boolean {
  return Boolean(
    filters.query.trim() ||
    filters.part ||
    filters.character ||
    filters.location ||
    filters.time,
  );
}

/**
 * Throw unless `scene` (or a heading) is still exactly where `file` says.
 * `ignoreIssue` skips the file's issue (an unclosed boneyard or note), for
 * edits that only touch the lines right under a heading Brass found.
 */
export function assertScene(
  file: SceneFile,
  scene: Scene | Section,
  ignoreIssue = false,
): void {
  if (file.issue && !ignoreIssue) throw new Error(file.issue);
  if (
    file.path !== scene.path ||
    file.source.slice(scene.start, scene.end) !== scene.text ||
    ![...file.scenes, ...file.sections].some(
      (current) =>
        current.start === scene.start &&
        current.end === scene.end &&
        current.heading === scene.heading,
    )
  ) {
    throw new Error(
      "The scene changed. Refresh the scene workspace and try again.",
    );
  }
}

function insertBlock(source: string, offset: number, block: string): string {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const before = source.slice(0, offset);
  const after = source.slice(offset);
  const prefix =
    before && !before.endsWith(`${eol}${eol}`)
      ? before.endsWith(eol)
        ? eol
        : `${eol}${eol}`
      : "";
  const suffix =
    after && !block.endsWith(`${eol}${eol}`)
      ? block.endsWith(eol)
        ? eol
        : `${eol}${eol}`
      : "";
  return before + prefix + block + suffix + after;
}

export interface SceneChange {
  path: string;
  before: string;
  after: string;
  focus?: number;
}
export function moveScene(
  source: SceneFile,
  scene: Scene,
  destination: SceneFile,
  target: Scene | null,
  position: "before" | "after" = "before",
): SceneChange[] {
  assertScene(source, scene);
  if (destination.issue) throw new Error(destination.issue);
  if (target) assertScene(destination, target);
  if (source.path === destination.path && target?.start === scene.start)
    throw new Error("Choose a different destination scene.");
  let insertion = target
    ? position === "before"
      ? target.start
      : target.end
    : destination.source.length;
  const removed =
    source.source.slice(0, scene.start) + source.source.slice(scene.end);
  if (source.path === destination.path) {
    if (source.source !== destination.source)
      throw new Error("The destination changed. Refresh and try again.");
    if (insertion > scene.start) insertion -= scene.end - scene.start;
    return [
      {
        path: source.path,
        before: source.source,
        after: insertBlock(removed, insertion, scene.text),
      },
    ];
  }
  return [
    {
      path: destination.path,
      before: destination.source,
      after: insertBlock(destination.source, insertion, scene.text),
    },
    { path: source.path, before: source.source, after: removed },
  ];
}

export function createScene(
  file: SceneFile,
  heading: string,
  synopsis: string,
  target: Scene | null,
  position: "before" | "after",
): SceneChange {
  if (file.issue) throw new Error(file.issue);
  if (!isSceneHeading(heading.trim()) || /[\r\n]/u.test(heading))
    throw new Error("Enter one valid slugline, for example INT. OFFICE - DAY.");
  if (target) assertScene(file, target);
  const eol = file.source.includes("\r\n") ? "\r\n" : "\n";
  const block =
    heading.trim() +
    eol +
    (synopsis.trim()
      ? synopsis
          .trim()
          .split(/\r?\n/u)
          .map((line) => `= ${line}`)
          .join(eol) + eol
      : "") +
    eol;
  const insertion = target
    ? position === "before"
      ? target.start
      : target.end
    : file.source.length;
  const after = insertBlock(file.source, insertion, block);
  return {
    path: file.path,
    before: file.source,
    after,
    focus: after.indexOf(heading.trim(), insertion),
  };
}

export function editSynopsis(
  file: SceneFile,
  scene: Scene | Section,
  synopsis: string,
): SceneChange {
  // A synopsis goes right under the heading, and a heading Brass found is
  // never inside a boneyard or note, so an unclosed one elsewhere doesn't
  // matter. Only a heading line that itself opens one would hide it.
  assertScene(file, scene, true);
  if (Object.values(scanMarkers(scene.heading, false, false)).some(Boolean))
    throw new Error(
      "This heading opens a boneyard or note, so a synopsis under it would be hidden.",
    );
  const eol = scene.text.includes("\r\n") ? "\r\n" : "\n";
  const lines = scene.text.split("\n");
  const replacement = synopsis.trim()
    ? synopsis
        .trim()
        .split(/\r?\n/u)
        .map((line) => `= ${line}${eol}`)
        .join("")
    : "";
  // Replace the synopsis where it is, or add one right under the heading.
  const { from, to } = synopsisLines(lines) ?? { from: 1, to: 1 };
  // Removing one between two blank lines leaves one blank line.
  const isBlank = (at: number): boolean =>
    at < lines.length - 1 && (lines[at] ?? "").trim() === "";
  const after =
    replacement === "" && to > from && isBlank(from - 1) && isBlank(to)
      ? to + 1
      : to;
  const offsetOf = (line: number): number =>
    Math.min(
      lines.slice(0, line).reduce((sum, item) => sum + item.length + 1, 0),
      scene.text.length,
    );
  const text = scene.text.includes("\n")
    ? scene.text.slice(0, offsetOf(from)) +
      replacement +
      scene.text.slice(offsetOf(after))
    : scene.text + eol + replacement;
  return {
    path: file.path,
    before: file.source,
    after:
      file.source.slice(0, scene.start) + text + file.source.slice(scene.end),
  };
}
