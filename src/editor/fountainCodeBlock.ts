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
  MarkdownPreviewRenderer,
  MarkdownView,
  type MarkdownPostProcessorContext,
} from "obsidian";
import type BrassPlugin from "../main";
import { classifyLayoutLines } from "./layoutClassifier";

/** CSS class on the container of a rendered Fountain code block. */
const BLOCK_CLASS = "brass-fountain-codeblock";

/** The language name after the opening fence, also shown in the corner. */
const LANGUAGE = "fountain";

/**
 * Register a markdown code block post-processor for `fountain` fenced code
 * blocks. When the "Show fountain code blocks as a script" setting is on, the block
 * content is laid out with screenplay formatting (centered character cues,
 * indented dialogue, right-aligned transitions and so on). When off, the
 * block is re-created as a standard `<pre><code>` so it looks like any
 * other code block.
 *
 * This applies to every note in the vault, not only to screenplay-mode notes.
 */
export function registerFountainCodeBlockProcessor(plugin: BrassPlugin): void {
  // A processor an earlier load of Brass never removed (two reloads at
  // once): drop it, or registering again fails and stops the plugin
  // loading halfway. One from another plugin is left alone.
  const marker = window as unknown as Record<symbol, boolean | undefined>;
  const registry = (
    MarkdownPreviewRenderer as unknown as {
      codeBlockPostProcessors?: Record<string, unknown>;
    }
  ).codeBlockPostProcessors;
  if (marker[OWN_PROCESSOR] === true && registry !== undefined) {
    delete registry.fountain;
  }
  try {
    registerProcessor(plugin);
  } catch {
    // Another plugin shows fountain code blocks: keep its look.
    return;
  }
  marker[OWN_PROCESSOR] = true;
  plugin.register(() => {
    marker[OWN_PROCESSOR] = false;
  });
}

/** Set while a Brass load has the "fountain" processor registered. */
const OWN_PROCESSOR = Symbol.for("brass.fountainCodeBlock");

function registerProcessor(plugin: BrassPlugin): void {
  plugin.registerMarkdownCodeBlockProcessor(LANGUAGE, (source, el, ctx) => {
    if (!plugin.settings.renderFountainCodeBlocks) {
      // Recreate the default code block appearance.
      const pre = el.createEl("pre");
      const code = pre.createEl("code", { cls: "language-fountain" });
      code.setText(source);
      addCopyButton(el, source);
      return;
    }

    el.addClass(BLOCK_CLASS);
    // Like the language in the corner of other code blocks (#389).
    el.createDiv({ cls: "brass-codeblock-label", text: LANGUAGE });
    const page = el.createDiv({ cls: "brass-codeblock-page" });

    const lines = source.split("\n");
    const kinds = classifyLayoutLines(lines);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      const kind = kinds[i];
      const div = page.createDiv({
        cls: kind ? `brass-sp-${kind}` : undefined,
      });
      if (line) {
        div.setText(line);
      } else {
        // Preserve blank-line height with a non-breaking space.
        div.addClass("brass-codeblock-blank");
        div.setText("\u00A0");
      }
    }
    addCopyButton(el, source);
    clickToEdit(plugin, page, el, ctx);
  });
}

/** A Copy button in the corner, like other code blocks have (#443). */
function addCopyButton(el: HTMLElement, source: string): void {
  el.addClass("brass-codeblock-copyable");
  const button = el.createEl("button", {
    cls: "brass-codeblock-copy",
    text: "Copy",
    attr: { "aria-label": "Copy to clipboard", type: "button" },
  });
  button.addEventListener("mousedown", (event) => event.stopPropagation());
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void navigator.clipboard.writeText(source).then(() => {
      button.setText("Copied!");
      window.setTimeout(() => button.setText("Copy"), 1500);
    });
  });
}

/**
 * In live preview, a click on the script puts the cursor on that line of
 * the code, at the spot clicked, so the block opens for editing (#444).
 * Reading view and a drag that selects text are left alone.
 */
function clickToEdit(
  plugin: BrassPlugin,
  page: HTMLElement,
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
): void {
  page.addEventListener("click", (event) => {
    if (el.closest(".cm-editor") === null) return;
    const selection = window.getSelection();
    if (selection !== null && !selection.isCollapsed) return;
    const info = ctx.getSectionInfo(el);
    if (info === null) return;
    const row = (event.target as HTMLElement).closest(
      ".brass-codeblock-page > div",
    );
    if (row === null) return;
    const index = Array.from(page.children).indexOf(row);
    if (index < 0) return;
    const view = plugin.app.workspace
      .getLeavesOfType("markdown")
      .map((leaf) => leaf.view)
      .find(
        (v): v is MarkdownView =>
          v instanceof MarkdownView && v.containerEl.contains(el),
      );
    if (view === undefined) return;
    const line = info.lineStart + 1 + index;
    if (line >= info.lineEnd) return;
    const text = view.editor.getLine(line);
    const ch = row.hasClass("brass-codeblock-blank")
      ? 0
      : Math.min(text.length, columnAt(event, row));
    event.preventDefault();
    event.stopPropagation();
    view.editor.setCursor({ line, ch });
    view.editor.focus();
  });
}

/** The character offset under the mouse in a row of plain text. */
function columnAt(event: MouseEvent, row: Element): number {
  const doc = row.ownerDocument as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
  };
  if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(event.clientX, event.clientY);
    if (pos !== null && row.contains(pos.offsetNode)) return pos.offset;
  }
  const range = doc.caretRangeFromPoint?.(event.clientX, event.clientY);
  if (range && row.contains(range.startContainer)) return range.startOffset;
  return row.textContent?.length ?? 0;
}
