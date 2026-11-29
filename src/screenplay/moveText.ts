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

import { findBoneyard, type BoneyardEdit } from "./boneyard";
import { frontmatterEnd, isSceneHeading } from "./lines";

/*
 * Move text between a script and its outline (#381), as it is, to the same
 * heading in the other note. Unlike the boneyard, both notes are live: no
 * dated entries, and the text goes at the end of the heading's own text,
 * before its subheadings. Everything here works on plain text.
 */

/** A heading, or a script's slugline (which can match a heading's name). */
export interface Place {
  line: number;
  /** 1 to 6; 7 for a slugline, which is under any heading. */
  level: number;
  text: string;
}

const SCENE_LEVEL = 7;
const HEADING = /^(#{1,6})[ \t]+(.+?)[ \t#]*$/u;

const same = (a: string, b: string): boolean =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
const isHeading = (place: Place): boolean => place.level < SCENE_LEVEL;

/**
 * The headings of `text`, in order, with the sluglines of a script. Not
 * those in properties, code blocks, boneyards, notes or comments. A marker
 * that never closes hides nothing.
 */
export function places(text: string, script: boolean): Place[] {
  const hidden = [
    ...text.matchAll(
      /\/\*[\s\S]*?\*\/|\[\[(?:(?!\n[ \t]*\n)[\s\S])*?\]\]|%%[\s\S]*?%%/gu,
    ),
  ].map((match) => ({
    from: match.index ?? 0,
    to: (match.index ?? 0) + match[0].length,
  }));
  const lines = text.split("\n");
  const found: Place[] = [];
  const last = frontmatterEnd(lines);
  let offset = 0;
  let next = 0;
  let fence = false;
  for (const [line, raw] of lines.entries()) {
    const start = offset;
    offset += raw.length + 1;
    if (line <= last) continue;
    while ((hidden[next]?.to ?? Infinity) <= start) next += 1;
    if ((hidden[next]?.from ?? Infinity) < start) continue;
    if (/^\s*(?:```|~~~)/u.test(raw)) fence = !fence;
    if (fence) continue;
    const heading = HEADING.exec(raw);
    if (heading)
      found.push({
        line,
        level: heading[1]?.length ?? 1,
        text: heading[2] ?? "",
      });
    else if (
      script &&
      isSceneHeading(raw.trim()) &&
      (line === last + 1 || (lines[line - 1] ?? "").trim() === "")
    )
      found.push({ line, level: SCENE_LEVEL, text: raw.trim() });
  }
  return found;
}

/** The headings above `place` in `all`, outermost first. */
function parents(all: readonly Place[], place: Place): Place[] {
  const above: Place[] = [];
  let below = place.level;
  for (let at = all.indexOf(place) - 1; at >= 0; at -= 1) {
    const other = all[at];
    if (other && isHeading(other) && other.level < below) {
      above.unshift(other);
      below = other.level;
    }
  }
  return above;
}

/** A part of the selection that goes under one heading. */
export interface Piece {
  /** May be empty, for a selected heading with no text of its own. */
  text: string;
  /** The headings it's under, outermost first. */
  path: Pick<Place, "level" | "text">[];
  /**
   * The lines, best first, that may have a link under them to this place
   * in the other note: its slugline, then its heading.
   */
  anchors: number[];
}

/**
 * The text from `from` to `to` as pieces, one for each heading in it, and
 * the edit that takes it out. A selected heading isn't text: it says where
 * what follows goes. Null when only blanks are selected, or properties.
 */
export function selectionPieces(
  source: string,
  from: number,
  to: number,
  script: boolean,
): { pieces: Piece[]; edits: BoneyardEdit[] } | null {
  const selected = source.slice(from, to);
  if (selected.trim() === "") return null;
  // Without the blanks around it, so whole lines are taken as lines.
  const start = from + (selected.length - selected.trimStart().length);
  const end = to - (selected.length - selected.trimEnd().length);
  const lineOf = (offset: number): number =>
    source.slice(0, offset).split("\n").length - 1;
  const lines = source.split("\n");
  const first = lineOf(start);
  if (first <= frontmatterEnd(lines)) return null;

  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const wholeStart = source.slice(lineStart, start).trim() === "";
  // Keep the first line's indent (a nested task, say).
  const text = source.slice(wholeStart ? lineStart : start, end);
  const all = places(source, script);
  // A heading counts only when its whole line is selected.
  const endsLine = ["", "\n"].includes(source.charAt(end));
  const lastLine = lineOf(end);
  const inside = all.filter(
    (place) =>
      isHeading(place) &&
      (place.line > first || (place.line === first && wholeStart)) &&
      (place.line < lastLine || (place.line === lastLine && endsLine)),
  );

  const textLines = text.split("\n");
  const pieces: Piece[] = [];
  const add = (heading: Place | null, begin: number, stop: number): void => {
    const body = textLines
      .slice(begin - first, stop - first)
      .join("\n")
      .replace(/^(?:[ \t]*\n)+/u, "")
      .trimEnd();
    if (heading === null && body.trim() === "") return;
    const above = all.filter((place) =>
      heading ? place.line <= heading.line : place.line < begin,
    );
    const owner = heading ?? above.filter(isHeading).pop() ?? null;
    const scene = heading
      ? undefined
      : above.filter((place) => place.line > (owner?.line ?? -1)).pop();
    const path = owner ? [...parents(all, owner), owner] : [];
    pieces.push({
      text: body,
      path:
        path.length > 0
          ? path.map(({ level, text: name }) => ({ level, text: name }))
          : scene
            ? // With no heading, a scene goes by its slugline (#254).
              [{ level: 2, text: scene.text }]
            : [],
      anchors: [...(scene ? [scene.line] : []), ...(owner ? [owner.line] : [])],
    });
  };
  add(null, first, inside[0]?.line ?? lastLine + 1);
  for (const [index, heading] of inside.entries())
    add(heading, heading.line + 1, inside[index + 1]?.line ?? lastLine + 1);

  return {
    pieces,
    edits: findBoneyard(source, { from: start, to: end }).edits,
  };
}

/**
 * The heading a piece is linked to in the other note: `[[Note#Heading]]`
 * on a line of its own (or a synopsis) under one of its anchors. `isOther`
 * tells whether a link's note is the other one. Null when there's none.
 */
export function linkedName(
  lines: readonly string[],
  anchors: readonly number[],
  isOther: (note: string) => boolean,
): string | null {
  for (const anchor of anchors) {
    for (let at = anchor + 1; at < lines.length; at += 1) {
      const line = (lines[at] ?? "").trim();
      if (line === "") continue;
      const link = /^=?\s*\[\[([^\][|#]+)#([^\][|]+)(?:\|[^\][]*)?\]\]$/u.exec(
        line,
      );
      if (link && isOther(link[1] ?? ""))
        return (link[2] ?? "").split("#").pop()?.trim() || null;
      // Past the links and synopsis.
      if (!link && !/^=(?!=)/u.test(line)) break;
    }
  }
  return null;
}

/** Where a piece can go: under a place that's there, or a new heading. */
export type Target =
  | { kind: "existing"; place: Place; parents: Place[] }
  | {
      kind: "new";
      /** The closest heading of the path that's there; null for none. */
      parent: Place | null;
      /** How many of the path's headings that covers. */
      found: number;
    }
  | { kind: "top" };

/**
 * Where `piece` can go in a note with `all` its places, best first. One
 * means it's clear; more means the writer should choose. `order` is the
 * places of the note it comes from.
 */
export function targetsFor(
  all: readonly Place[],
  piece: Piece,
  linked: string | null,
  order: readonly Place[],
): Target[] {
  const { path } = piece;
  const existing = (place: Place): Target => ({
    kind: "existing",
    place,
    parents: parents(all, place),
  });
  // The places named like `path[index]`. The ones that fit are under every
  // heading above it that this note also has, and under none that's a
  // different one in the other note ("Act 1" for text from "Act 2", even
  // if there's no "Act 2" here).
  const find = (index: number): { fits: Place[]; others: Place[] } => {
    const named = all.filter(
      (place) =>
        same(place.text, path[index]?.text ?? "") &&
        (index === path.length - 1 || isHeading(place)),
    );
    const needed = path
      .slice(0, index)
      .filter((want) =>
        all.some((place) => isHeading(place) && same(place.text, want.text)),
      );
    const fits = named.filter((place) => {
      const above = parents(all, place);
      return (
        needed.every((want) =>
          above.some((heading) => same(heading.text, want.text)),
        ) &&
        above.every(
          (heading) =>
            path.some((want) => same(want.text, heading.text)) ||
            !order.some(
              (other) => isHeading(other) && same(other.text, heading.text),
            ),
        )
      );
    });
    // A heading and a slugline in it with the same name: the heading.
    const headings = fits.filter(isHeading);
    return {
      fits: headings.length > 0 ? headings : fits,
      others: named.filter((place) => !fits.includes(place)),
    };
  };

  if (linked !== null) {
    const named = all.filter((place) => same(place.text, linked));
    const headings = named.filter(isHeading);
    const found = headings.length > 0 ? headings : named;
    // Several with that name: the path may tell them apart.
    if (found.length > 1 && path.length > 0) {
      const { fits } = find(path.length - 1);
      const both = found.filter((place) => fits.includes(place));
      if (both.length === 1) return both.map(existing);
    }
    if (found.length > 0) return found.map(existing);
  }
  if (path.length === 0) return [{ kind: "top" }];

  const { fits, others } = find(path.length - 1);
  if (fits.length > 0) return fits.map(existing);
  let parent: Place | null = null;
  let found = path.length - 1;
  for (; found > 0; found -= 1) {
    const above = find(found - 1).fits;
    if (above.length === 1) {
      parent = above[0] ?? null;
      break;
    }
    // Which one is unclear: let the writer choose the one to add it to.
    if (above.length > 1)
      return [
        ...above.map((choice): Target => ({
          kind: "new",
          parent: choice,
          found,
        })),
        ...others.map(existing),
      ];
  }
  // The same name elsewhere (under another act) may be the one meant.
  return [{ kind: "new", parent, found }, ...others.map(existing)];
}

/**
 * `note` with `piece` at `target`. `order` is the other note's headings,
 * to put a new heading beside the ones it's beside there.
 */
export function placePiece(
  note: string,
  script: boolean,
  piece: Piece,
  target: Target,
  order: readonly Place[],
): string {
  const lines = note.split("\n");
  const all = places(note, script);
  const headings = all.filter(isHeading);
  /** Where the text of `place` itself ends: before any subheading. */
  const ownEnd = (place: Place): number =>
    (isHeading(place) ? headings : all).find(({ line }) => line > place.line)
      ?.line ?? lines.length;
  /** Where the section of `heading` ends, with its subheadings. */
  const sectionEnd = (heading: Place): number =>
    headings.find(
      ({ line, level }) => line > heading.line && level <= heading.level,
    )?.line ?? lines.length;

  if (target.kind === "top")
    return insertAt(lines, headings[0]?.line ?? lines.length, [piece.text]);
  if (target.kind === "existing")
    return insertAt(lines, ownEnd(target.place), [piece.text]);

  const { parent, found } = target;
  const missing = piece.path.slice(found);
  const top = missing[0]?.level ?? 1;
  const from = parent ? parent.line : -1;
  const to = parent ? sectionEnd(parent) : lines.length;

  // Beside the closest heading before it there (or else after it) that
  // this note has once, in the same part.
  const beside = (others: readonly Place[]): Place | null => {
    for (const other of others) {
      if (!isHeading(other) || other.level !== top) continue;
      const here = headings.filter(
        ({ line, text, level }) =>
          line > from &&
          line < to &&
          same(text, other.text) &&
          (parent === null || level > parent.level),
      );
      if (here.length === 1) return here[0] ?? null;
    }
    return null;
  };
  // Its own line in `order`: the one under the same headings.
  const own = order.findIndex((other) => {
    const full = [...parents(order, other), other];
    return (
      full.length === found + 1 &&
      full.every((place, at) => same(place.text, piece.path[at]?.text ?? ""))
    );
  });
  const before = own === -1 ? null : beside(order.slice(0, own).reverse());
  const after =
    own === -1 || before !== null ? null : beside(order.slice(own + 1));
  const neighbor = before ?? after;

  // As deep as its neighbor; or one or more under its parent, as it was;
  // or else as high as any heading here, so it isn't under another one.
  const level =
    neighbor?.level ??
    (parent
      ? parent.level + Math.max(1, top - (piece.path[found - 1]?.level ?? 0))
      : Math.min(top, ...headings.map((heading) => heading.level)));
  const added = missing.map(
    (heading) =>
      `${"#".repeat(Math.min(6, level + heading.level - top))} ${heading.text}`,
  );
  return insertAt(
    lines,
    before ? sectionEnd(before) : after ? after.line : to,
    [...added, piece.text],
  );
}

/** `lines` with `parts` before line `at`, with a blank line around each. */
function insertAt(
  lines: readonly string[],
  at: number,
  parts: readonly string[],
): string {
  const chunk = parts.filter((part) => part.trim() !== "");
  if (chunk.length === 0) return lines.join("\n");
  const before = lines.slice(0, at).join("\n").trimEnd();
  const after = lines
    .slice(at)
    .join("\n")
    .replace(/^(?:[ \t]*\n)+/u, "");
  return (
    [...(before === "" ? [] : [before]), ...chunk].join("\n\n") +
    (after.trim() === "" ? "\n" : `\n\n${after}`)
  );
}

/** Where a piece went, for the writer. */
export interface Moved {
  /** The headings, outermost first; empty for before the first one. */
  path: string[];
  isNew: boolean;
}

/**
 * `note` with every piece in its place, and where each went. `choose` asks
 * the writer when there's more than one place a piece could go; null stops
 * the move.
 */
export async function movePieces(
  note: string,
  script: boolean,
  pieces: readonly Piece[],
  order: readonly Place[],
  linkedFor: (piece: Piece) => string | null,
  choose: (
    piece: Piece,
    targets: Target[],
    /** The note's places now, with the pieces before this one in. */
    all: Place[],
  ) => Promise<Target | null>,
): Promise<{ text: string; moved: Moved[] } | null> {
  const windows = note.includes("\r\n");
  let text = windows ? note.replaceAll("\r\n", "\n") : note;
  const moved: Moved[] = [];
  for (const piece of pieces) {
    const all = places(text, script);
    const targets = targetsFor(all, piece, linkedFor(piece), order);
    const target =
      targets.length > 1
        ? await choose(piece, targets, all)
        : (targets[0] ?? null);
    if (target === null) return null;
    moved.push({
      path: targetPath(piece, target, all),
      isNew: target.kind === "new",
    });
    text = placePiece(text, script, piece, target, order);
  }
  return { text: windows ? text.replaceAll("\n", "\r\n") : text, moved };
}

/** The headings `target` is under, with its own, outermost first. */
export function targetPath(
  piece: Piece,
  target: Target,
  all: readonly Place[],
): string[] {
  if (target.kind === "top") return [];
  if (target.kind === "existing")
    return [...target.parents, target.place].map(({ text }) => text);
  const { parent, found } = target;
  const here = parent
    ? all.find(({ line }) => line === parent.line)
    : undefined;
  return [
    ...(here ? [...parents(all, here), here] : []).map(({ text }) => text),
    ...piece.path.slice(found).map(({ text }) => text),
  ];
}
