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

import type { MarkdownPostProcessorContext } from "obsidian";
import { findLineComment } from "../screenplay/lines";
import { stripThreads } from "../screenplay/threads";
import { classifyLines, type LineKind } from "../screenplay/lines";
import {
  scanText,
  type HideKind,
  type ShowWay,
  type TextScan,
} from "../screenplay/hiddenText";

/*
 * What shows in each mode, in Obsidian's reading view (#407). Obsidian
 * draws a note a section at a time (a heading, a paragraph); each section
 * comes here with the note's text and its line numbers. A section whose
 * lines are all turned off is hidden; in a paragraph, the lines turned off
 * are taken out, and comments at the end of a line too.
 *
 * Speed: the note is read once per drawing (every section gets the same
 * text), not once per section.
 */

let cached: {
  text: string;
  /** The note's lines, split once (#428). */
  lines: string[];
  scan: TextScan;
  /** Line numbers with a comment in them, for a quick check per line. */
  commentLines: Set<number>;
  kinds: (LineKind | null)[] | null;
} | null = null;

function cacheFor(text: string): NonNullable<typeof cached> {
  if (cached?.text !== text) {
    const lines = text.split("\n");
    const scan = scanText(lines);
    cached = {
      text,
      lines,
      scan,
      commentLines: new Set(scan.comments.map(([line]) => line)),
      kinds: null,
    };
  }
  return cached;
}

/*
 * Where a section is in the note (#428). Obsidian's getSectionInfo looks
 * through every section of the note to find the one asked about, so a long
 * script cost (sections)² while reading view drew it. Obsidian's renderer
 * keeps the sections in a list; this indexes that list once per drawing.
 * Anything unexpected falls back to getSectionInfo.
 */
interface RendererSection {
  el: HTMLElement;
  start: { line: number };
  end: { line: number };
}
export interface PreviewRenderer {
  sizerEl?: HTMLElement;
  sections?: RendererSection[];
  lastText?: string;
}
interface SectionIndex {
  sections: RendererSection[];
  length: number;
  byEl: WeakMap<HTMLElement, RendererSection>;
}
const indexes = new WeakMap<PreviewRenderer, SectionIndex>();

function sectionInfo(
  el: HTMLElement,
  context: MarkdownPostProcessorContext,
  renderer: PreviewRenderer | null,
): { text: string; lineStart: number; lineEnd: number } | null {
  const sections = renderer?.sections;
  const text = renderer?.lastText;
  if (renderer && Array.isArray(sections) && typeof text === "string") {
    let index = indexes.get(renderer);
    if (index?.sections !== sections || index.length !== sections.length) {
      const byEl = new WeakMap<HTMLElement, RendererSection>();
      for (const section of sections) byEl.set(section.el, section);
      index = { sections, length: sections.length, byEl };
      indexes.set(renderer, index);
    }
    const section = index.byEl.get(el);
    if (section && typeof section.start?.line === "number")
      return { text, lineStart: section.start.line, lineEnd: section.end.line };
  }
  return context.getSectionInfo(el);
}

function scanOf(text: string): TextScan {
  return cacheFor(text).scan;
}

/** Each line's screenplay element, for the layout (#416); once per text. */
function kindsOf(text: string): (LineKind | null)[] {
  scanOf(text);
  if (cached === null) return [];
  cached.kinds ??= classifyLines(cached.lines);
  return cached.kinds;
}

export interface ReadingOptions {
  way: (kind: HideKind) => ShowWay;
  plainLinks: boolean;
  /** Lay the script out like the page (#416). */
  layout: boolean;
  /** Obsidian's reading-view renderer for this note, if found (#428). */
  renderer?: PreviewRenderer | null;
}

export function hideInReading(
  el: HTMLElement,
  context: MarkdownPostProcessorContext,
  options: ReadingOptions,
): void {
  if (options.plainLinks) {
    for (const link of Array.from(
      el.querySelectorAll<HTMLElement>("a.internal-link, a.external-link"),
    )) {
      link.addClass("brass-plain-link");
    }
  }
  const hidden = (kind: HideKind | undefined): boolean =>
    kind !== undefined && options.way(kind) !== "show";
  // Threads and tasks (#415): wherever they are in the section.
  if (hidden("thread")) removeThreads(el);
  if (hidden("task")) {
    const tasks = Array.from(el.querySelectorAll("li.task-list-item"));
    for (const task of tasks) task.remove();
    if (tasks.length > 0 && el.querySelector("li") === null) {
      el.addClass("brass-reading-hidden");
      return;
    }
  }
  const info = sectionInfo(el, context, options.renderer ?? null);
  if (info === null) {
    // No source to go by: headings are still headings.
    if (hidden("heading") && el.querySelector("h1, h2, h3, h4, h5, h6")) {
      el.addClass("brass-reading-hidden");
    }
    return;
  }
  const note = cacheFor(info.text);
  const scan = note.scan;
  // Split once per note, not once per paragraph (#428).
  const source = note.lines.slice(info.lineStart, info.lineEnd + 1);
  const numbers = source.map((_, index) => info.lineStart + index + 1);
  const off = numbers.map((number) => hidden(scan.lines.get(number)));
  const blank = source.map((text) => text.trim() === "");
  if (off.some(Boolean) && off.every((value, index) => value || blank[index])) {
    el.addClass("brass-reading-hidden");
    return;
  }
  const paragraph = el.querySelector("p");
  if (paragraph === null) return;
  const kept: { nodes: ChildNode[]; number: number; text: string }[] = [];
  const segments = splitAtBreaks(paragraph);
  const lines = source.filter((_, index) => !blank[index]);
  const lineOff = off.filter((_, index) => !blank[index]);
  const lineNumbers = numbers.filter((_, index) => !blank[index]);
  // Lines and drawn lines must match one to one; if not, leave it be.
  if (segments.length !== lines.length) return;
  const comments = options.way("comment") !== "show";
  segments.forEach((segment, index) => {
    if (lineOff[index]) {
      for (const node of segment.nodes) node.remove();
      segment.br?.remove();
      return;
    }
    const number = lineNumbers[index] ?? 0;
    kept.push({ nodes: segment.nodes, number, text: lines[index] ?? "" });
    if (!comments) return;
    if (!note.commentLines.has(number)) return;
    removeComment(segment.nodes);
  });
  if (options.layout) layOut(paragraph, kept, kindsOf(info.text));
}

/** Forced-element marks that don't show on the page: `.`, `@`, `!`, `~`. */
const FORCED = /^\s*[.@!~]/u;

/**
 * Lay a paragraph out like the page (#416): one block per line, with the
 * same classes as script mode, so characters, dialogue and wrylies are
 * indented. A ">" line Obsidian drew as a quote (centered text, a forced
 * transition) comes out of the quote.
 */
function layOut(
  paragraph: HTMLElement,
  kept: { nodes: ChildNode[]; number: number; text: string }[],
  kinds: readonly (LineKind | null)[],
): void {
  if (!kept.some(({ number }) => kinds[number - 1])) return;
  const block = createDiv({ cls: "brass-reading-block" });
  for (const { nodes, number, text } of kept) {
    const kind = kinds[number - 1] ?? null;
    const line = block.createDiv(kind ? { cls: `brass-sp-${kind}` } : {});
    for (const node of nodes) line.appendChild(node);
    if (kind !== null && FORCED.test(text)) trimText(line, FORCED);
    if (kind === "centered") trimText(line, /\s*<\s*$/u, true);
  }
  for (const br of Array.from(paragraph.querySelectorAll(":scope > br")))
    br.remove();
  const quote = paragraph.parentElement;
  const target =
    quote?.tagName === "BLOCKQUOTE" && quote.children.length === 1
      ? quote
      : paragraph;
  target.replaceWith(block);
}

/** Take `pattern` off the first (or last) text in `el`. */
function trimText(el: HTMLElement, pattern: RegExp, last = false): void {
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode())
    texts.push(node as Text);
  const text = last ? texts[texts.length - 1] : texts[0];
  if (text) text.data = text.data.replace(pattern, "");
}

interface Segment {
  nodes: ChildNode[];
  br: ChildNode | null;
}

/** A paragraph's drawn lines: the nodes between <br> elements. */
function splitAtBreaks(paragraph: HTMLElement): Segment[] {
  const segments: Segment[] = [];
  let nodes: ChildNode[] = [];
  for (const node of Array.from(paragraph.childNodes)) {
    if (node.nodeName === "BR") {
      segments.push({ nodes, br: node });
      nodes = [];
    } else {
      nodes.push(node);
    }
  }
  segments.push({ nodes, br: null });
  return segments;
}

/** Take a line comment ("// note"), or a boneyard, out of a drawn line. */
function removeComment(nodes: ChildNode[]): void {
  const text = nodes.map((node) => node.textContent ?? "").join("");
  const boneyard = /\/\*[\s\S]*?(?:\*\/|$)/u.exec(text);
  const comment = findLineComment(text).at;
  const ranges: [number, number][] = [];
  if (comment !== null) ranges.push([comment, text.length]);
  if (boneyard !== null && boneyard.index !== comment) {
    ranges.push([boneyard.index, boneyard.index + boneyard[0].length]);
  }
  // From the end, so earlier offsets stay right.
  ranges.sort((a, b) => b[0] - a[0]);
  for (const [from, to] of ranges) deleteText(nodes, from, to);
}

function deleteText(nodes: ChildNode[], from: number, to: number): void {
  const doc = nodes[0]?.ownerDocument;
  if (!doc) return;
  const walker = (root: Node, visit: (text: Text) => void): void => {
    if (root.nodeType === Node.TEXT_NODE) visit(root as Text);
    else root.childNodes.forEach((child) => walker(child, visit));
  };
  const texts: Text[] = [];
  for (const node of nodes) walker(node, (text) => texts.push(text));
  let offset = 0;
  const range = doc.createRange();
  let started = false;
  for (const text of texts) {
    const length = text.data.length;
    if (!started && from <= offset + length) {
      range.setStart(text, from - offset);
      started = true;
    }
    if (started && to <= offset + length) {
      range.setEnd(text, to - offset);
      range.deleteContents();
      return;
    }
    offset += length;
  }
  if (started) {
    const last = texts[texts.length - 1];
    if (last) range.setEnd(last, last.data.length);
    range.deleteContents();
  }
}

/** Take threads out of drawn text: `[&name]` goes, `[&gun|the pistol]`
 * leaves "the pistol". Spools Brass already drew go too. */
function removeThreads(el: HTMLElement): void {
  for (const spool of Array.from(
    el.querySelectorAll(".brass-thread, .arvnfig-thread"),
  ))
    spool.remove();
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node as Text;
    if (!text.data.includes("[&")) continue;
    if (text.parentElement?.closest("code, pre")) continue;
    texts.push(text);
  }
  for (const text of texts) text.data = stripThreads(text.data);
}
