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
 * What shows in each mode (#407). Text that Fountain apps and the PDF
 * don't print (headings, synopses, comments, threads and tasks, #415) can be shown, folded until the
 * cursor reaches it, or hidden completely, separately in Fountain mode,
 * script mode and Obsidian's reading view. Links can look like plain text.
 *
 * This file is the pure part: the settings and which lines are which.
 */

import { findThreads, onlyThreads } from "./threads";

export const HIDE_KINDS = [
  "heading",
  "synopsis",
  "comment",
  "thread",
  "task",
] as const;
export type HideKind = (typeof HIDE_KINDS)[number];

export const SHOWN_MODES = ["fountain", "script", "reading"] as const;
export type ShownMode = (typeof SHOWN_MODES)[number];

/** Shown; folded until the cursor reaches it; hidden completely. */
export type ShowWay = "show" | "fold" | "hide";

export type ShownText = Record<HideKind, Record<ShownMode, ShowWay>>;
export type PlainLinks = Record<ShownMode, boolean>;

/** Everything shown while writing; what doesn't print is off in reading. */
export const DEFAULT_SHOWN_TEXT: ShownText = {
  heading: { fountain: "show", script: "show", reading: "hide" },
  synopsis: { fountain: "show", script: "show", reading: "hide" },
  comment: { fountain: "show", script: "show", reading: "hide" },
  thread: { fountain: "show", script: "show", reading: "hide" },
  task: { fountain: "show", script: "show", reading: "hide" },
};

export const DEFAULT_PLAIN_LINKS: PlainLinks = {
  fountain: false,
  script: false,
  reading: true,
};

const WAYS: readonly ShowWay[] = ["show", "fold", "hide"];

/**
 * Saved settings, checked. `showSynopses` is the old setting (#352):
 * off meant synopses folded in the editor, now script mode's choice.
 */
export function normalizeShownText(
  value: unknown,
  showSynopses?: unknown,
): ShownText {
  const saved =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : null;
  const result = {} as ShownText;
  for (const kind of HIDE_KINDS) {
    const row =
      typeof saved?.[kind] === "object" && saved[kind] !== null
        ? (saved[kind] as Record<string, unknown>)
        : {};
    result[kind] = { ...DEFAULT_SHOWN_TEXT[kind] };
    for (const mode of SHOWN_MODES) {
      const way = row[mode];
      if (typeof way !== "string" || !WAYS.includes(way as ShowWay)) continue;
      // Reading view has nothing to fold.
      result[kind][mode] =
        mode === "reading" && way === "fold" ? "hide" : (way as ShowWay);
    }
  }
  if (saved === null && showSynopses === false) {
    result.synopsis.script = "fold";
  }
  return result;
}

export function normalizePlainLinks(value: unknown): PlainLinks {
  const saved =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const result = { ...DEFAULT_PLAIN_LINKS };
  for (const mode of SHOWN_MODES) {
    if (typeof saved[mode] === "boolean") result[mode] = saved[mode];
  }
  return result;
}

/** A Fountain synopsis: "= text" (not a page break "==="). */
export function isSynopsisLine(text: string): boolean {
  return /^\s*=(?!=)/u.test(text);
}

/** A Markdown task: "- [ ] call Sam", "- [x] done". */
export function isTaskLine(text: string): boolean {
  return /^\s*[-*+]\s+\[[^\]]?\](?:\s.*)?$/u.test(text);
}

/**
 * The parts of a line that are threads (#415), to hide: a whole `[&name]`
 * with the spaces before it (after it, at the start of the line). A
 * `[&gun|the pistol]` is shown as its `text`, "the pistol".
 */
export function threadSpans(text: string): Span[] {
  const spans: Span[] = [];
  for (const mark of findThreads(text)) {
    if (mark.alias !== undefined) {
      spans.push({ from: mark.from, to: mark.to, text: mark.alias });
      continue;
    }
    let from = mark.from;
    let to = mark.to;
    while (from > 0 && /[ \t]/u.test(text[from - 1] ?? "")) from -= 1;
    if (from === 0) {
      from = mark.from;
      while (to < text.length && /[ \t]/u.test(text[to] ?? "")) to += 1;
    }
    spans.push({ from, to });
  }
  return spans;
}

/** A Markdown heading (a Fountain section): "# Act one". */
export function isHeadingLine(text: string): boolean {
  return /^#{1,6}(?:[ \t]|$)/u.test(text);
}

export interface Span {
  from: number;
  to: number;
  /** What shows instead, if anything (a thread's own text, #415). */
  text?: string;
}

export interface LineScan {
  /** What the whole line is, if it's one of the kinds; null otherwise. */
  kind: HideKind | null;
  /** Comment parts of a line that's otherwise kept, in line offsets. */
  comments: Span[];
  /** Thread parts of a line that's otherwise kept (not inside comments). */
  threads: Span[];
  /** Whether a boneyard is still open at the end of the line. */
  inBoneyard: boolean;
}

const SLASH = 47;
const STAR = 42;

/**
 * One line: its kind, and its comment parts (boneyards "/* *\/" and line
 * comments "// note"). `inBoneyard` says whether a boneyard is open at its
 * start. Same rules as `findLineComment`.
 */
export function scanLine(text: string, inBoneyard: boolean): LineScan {
  const comments: Span[] = [];
  let open = inBoneyard;
  let openFrom = 0;
  if (open || text.includes("/")) {
    for (let index = 0; index < text.length; index += 1) {
      const first = text.charCodeAt(index);
      const second = text.charCodeAt(index + 1);
      if (open) {
        if (first === STAR && second === SLASH) {
          comments.push({ from: openFrom, to: index + 2 });
          open = false;
          index += 1;
        }
      } else if (first === SLASH && second === STAR) {
        open = true;
        openFrom = index;
        index += 1;
      } else if (
        first === SLASH &&
        second === SLASH &&
        (index === 0 || /\s/u.test(text[index - 1] ?? ""))
      ) {
        comments.push({ from: index, to: text.length });
        break;
      }
    }
    if (open) comments.push({ from: openFrom, to: text.length });
  }
  const start = text.search(/\S/u);
  const end = text.trimEnd().length;
  let kind: HideKind | null = null;
  if (start === -1) {
    // A blank line inside a boneyard is part of it.
    if (inBoneyard && open) kind = "comment";
  } else if (covers(comments, start, end)) {
    kind = "comment";
  } else if (isHeadingLine(text)) {
    kind = "heading";
  } else if (isSynopsisLine(text)) {
    kind = "synopsis";
  } else if (isTaskLine(text)) {
    kind = "task";
  } else if (onlyThreads(text)) {
    kind = "thread";
  }
  const threads =
    kind === "comment" || kind === "thread" || !text.includes("[&")
      ? []
      : threadSpans(text).filter(
          (span) =>
            !comments.some(
              (comment) => span.from < comment.to && span.to > comment.from,
            ),
        );
  return {
    kind,
    comments: kind === "comment" ? [] : comments,
    threads,
    inBoneyard: open,
  };
}

/** Whether `spans` (in order) cover [from, to) with no gap of text. */
function covers(spans: readonly Span[], from: number, to: number): boolean {
  let at = from;
  for (const span of spans) {
    if (span.from > at) return false;
    at = Math.max(at, span.to);
    if (at >= to) return true;
  }
  return at >= to;
}

/** A fence line: ``` or ~~~ (its marker), or null. */
export function fenceMarker(text: string): string | null {
  return /^\s*(`{3,}|~{3,})/u.exec(text)?.[1] ?? null;
}

/** The last line (1-based) of the frontmatter, or 0 when there's none. */
export function frontmatterEnd(lines: readonly string[]): number {
  if (lines[0]?.trim() !== "---") return 0;
  for (let at = 1; at < lines.length && at < 2000; at += 1) {
    const text = lines[at]?.trim();
    if (text === "---" || text === "...") return at + 1;
  }
  return 0;
}

export interface TextScan {
  /** 1-based line numbers of whole lines of a kind. */
  lines: Map<number, HideKind>;
  /** Comment parts of other lines: [line number, span in the line]. */
  comments: [number, Span][];
  /** Thread parts of other lines (#415), the same way. */
  threads: [number, Span][];
}

/** Every line of a note (the full pass; edits rescan only their lines). */
export function scanText(lines: readonly string[]): TextScan {
  const result: TextScan = { lines: new Map(), comments: [], threads: [] };
  const top = frontmatterEnd(lines);
  let fence: string | null = null;
  let inBoneyard = false;
  for (let index = top; index < lines.length; index += 1) {
    const text = lines[index] ?? "";
    const marker = fenceMarker(text);
    if (fence !== null) {
      if (marker !== null && marker[0] === fence[0] && text.trim() === marker)
        fence = null;
      continue;
    }
    if (marker !== null && !inBoneyard) {
      fence = marker;
      continue;
    }
    const scan = scanLine(text, inBoneyard);
    inBoneyard = scan.inBoneyard;
    if (scan.kind !== null) result.lines.set(index + 1, scan.kind);
    for (const span of scan.comments) result.comments.push([index + 1, span]);
    for (const span of scan.threads) result.threads.push([index + 1, span]);
  }
  return result;
}
