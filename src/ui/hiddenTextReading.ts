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

let cached: { text: string; scan: TextScan } | null = null;

function scanOf(text: string): TextScan {
  if (cached?.text !== text) {
    cached = { text, scan: scanText(text.split("\n")) };
  }
  return cached.scan;
}

export interface ReadingOptions {
  way: (kind: HideKind) => ShowWay;
  plainLinks: boolean;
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
  const info = context.getSectionInfo(el);
  if (info === null) {
    // No source to go by: headings are still headings.
    if (hidden("heading") && el.querySelector("h1, h2, h3, h4, h5, h6")) {
      el.addClass("brass-reading-hidden");
    }
    return;
  }
  const scan = scanOf(info.text);
  const source = info.text.split("\n").slice(info.lineStart, info.lineEnd + 1);
  const numbers = source.map((_, index) => info.lineStart + index + 1);
  const off = numbers.map((number) => hidden(scan.lines.get(number)));
  const blank = source.map((text) => text.trim() === "");
  if (off.some(Boolean) && off.every((value, index) => value || blank[index])) {
    el.addClass("brass-reading-hidden");
    return;
  }
  const paragraph = el.querySelector("p");
  if (paragraph === null) return;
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
    if (!comments) return;
    const number = lineNumbers[index] ?? 0;
    if (!scan.comments.some(([line]) => line === number)) return;
    removeComment(segment.nodes);
  });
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
  for (const spool of Array.from(el.querySelectorAll(".brass-thread")))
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
