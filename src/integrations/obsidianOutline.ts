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

import { Notice, type HeadingCache, type TFile } from "obsidian";
import { noteType } from "../characters/catalogue";
import type BrassPlugin from "../main";
import { pageLabel, type SceneRow } from "../scenes/outline";

/*
 * Scenes in Obsidian's own Outline (#377). For scripts only, its list of
 * headings also gets the sluglines, and rows get page numbers and synopses.
 * Other notes, and everything else the Outline does, stay Obsidian's.
 *
 * The Outline view isn't in Obsidian's public API. So Brass changes only
 * the open Outline views (never their class), checks first that they work
 * as expected, and takes its changes out if anything goes wrong, when the
 * setting is off, and when it unloads.
 *
 * Speed: a script is read in the worker, once per saved version, after the
 * writer pauses, and only while the Outline shows it. Until then the last
 * list stays. A cursor move costs a binary search of the rows.
 */

/** How long the writer must have stopped typing before a read. */
const PAUSE_MS = 1000;
const CHECK_MS = 500;
/** Keep the lists of only a few scripts. */
const MAX_LISTS = 6;
/** Under any heading (they go to 6), and never above another slugline. */
const SCENE_LEVEL = 7;
const EXTRA = "brass-outline-extra";

export interface OutlineHeading extends HeadingCache {
  brass?: SceneRow;
}

/**
 * Obsidian's `headings` with the scenes of `rows` added in order, and each
 * heading's page and synopsis. Both must come from the same text. Headings
 * that aren't part of the script (in a boneyard or note, or a line above a
 * "===" page break) are left out, or the scenes after them would go under
 * them. Null headings (Obsidian doesn't read .fountain files): use the
 * rows' own.
 */
export function mergeHeadings(
  headings: readonly HeadingCache[] | null,
  rows: readonly SceneRow[],
): OutlineHeading[] {
  const made = (row: SceneRow): OutlineHeading => ({
    heading: row.title,
    level: row.kind === "scene" ? SCENE_LEVEL : row.level,
    position: {
      start: { line: row.line, col: 0, offset: row.start },
      end: {
        line: row.line,
        col: row.text.length,
        offset: row.start + row.text.length,
      },
    },
    brass: row,
  });
  if (headings === null) return rows.map(made);
  const byLine = new Map(
    rows.filter(({ kind }) => kind === "heading").map((row) => [row.line, row]),
  );
  return [
    ...headings.flatMap((heading): OutlineHeading[] => {
      const row = byLine.get(heading.position.start.line);
      return row ? [{ ...heading, brass: row }] : [];
    }),
    ...rows.filter(({ kind }) => kind === "scene").map(made),
  ].sort((a, b) => a.position.start.line - b.position.start.line);
}

/** The last of `items` (in order) that starts at or before `line`. */
export function rowAtLine<T extends { heading: HeadingCache }>(
  items: readonly T[],
  line: number,
): T | undefined {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    const start = items[middle]?.heading.position.start.line ?? Infinity;
    if (start <= line) low = middle + 1;
    else high = middle;
  }
  return items[low - 1];
}

/** The line nearest to `line` that reads `text`; `line` when there's none. */
export function nearestLine(
  text: string,
  line: number,
  count: number,
  read: (line: number) => string,
): number {
  const wanted = text.trim();
  for (let away = 0; away < count; away += 1) {
    for (const at of away === 0 ? [line] : [line - away, line + away])
      if (at >= 0 && at < count && read(at).trim() === wanted) return at;
  }
  return line;
}

/** The parts of Obsidian's Outline that Brass uses. */
interface OutlineItem {
  heading: OutlineHeading;
  selfEl: HTMLElement;
  innerEl: HTMLElement;
}
interface OutlineOwner {
  getMode?: () => string;
  editor?: {
    getCursor(which?: "head"): { line: number };
    getLine(line: number): string;
    lineCount(): number;
  };
}
interface OutlineView {
  file: TFile | null;
  containerEl: HTMLElement;
  cachedHeadingDom: OutlineItem[];
  tree: { infinityScroll: { invalidate(item: OutlineItem): void } };
  update(): void;
  getHeadings(): HeadingCache[];
  findActiveHeading(owner: OutlineOwner | null): OutlineItem | null | undefined;
  renderSearchMatches(): void;
  findCorrespondingLeaf(): { view?: OutlineOwner } | null;
}

/** Whether `view` still has everything Brass uses. */
export function isSupported(view: unknown): view is OutlineView {
  const it = view as Partial<OutlineView> | null;
  return (
    typeof it?.update === "function" &&
    typeof it.getHeadings === "function" &&
    typeof it.findActiveHeading === "function" &&
    typeof it.renderSearchMatches === "function" &&
    typeof it.findCorrespondingLeaf === "function" &&
    typeof it.tree?.infinityScroll?.invalidate === "function" &&
    Array.isArray(it.cachedHeadingDom)
  );
}

interface SceneList {
  version: unknown;
  /** Null when the script couldn't be read: show Obsidian's headings. */
  headings: OutlineHeading[] | null;
}

interface Attached {
  /** Whether the rows on screen include scenes. */
  hasScenes: boolean;
  undo: () => void;
}

export class ObsidianOutline {
  private readonly attached = new Map<OutlineView, Attached>();
  private readonly lists = new Map<string, SceneList>();
  private readonly listening = new WeakSet<OutlineItem>();
  /** The heading each row was last decorated for. */
  private readonly decorated = new WeakMap<OutlineItem, OutlineHeading>();
  private timer: number | null = null;
  private reading = false;
  private lastEdit = 0;
  private broken = false;

  constructor(private readonly plugin: BrassPlugin) {}

  /** The writer typed something: wait for a pause. */
  edited(): void {
    this.lastEdit = Date.now();
  }

  /**
   * Add scenes to any new Outline, and see if a script needs reading. Cheap
   * enough for any event but typing: it looks only at open Outlines.
   */
  refresh(): void {
    const { plugin } = this;
    if (this.broken || !plugin.settings.outlineScenes) {
      this.detachAll();
      return;
    }
    const open = new Set<unknown>();
    for (const leaf of plugin.app.workspace.getLeavesOfType("outline")) {
      // Not shown since Obsidian started: not a real Outline yet.
      if (leaf.isDeferred) continue;
      const view: unknown = leaf.view;
      open.add(view);
      if (!isSupported(view)) {
        this.giveUp(new Error("Obsidian's Outline has changed."));
        return;
      }
      if (!this.attached.has(view)) this.attach(view);
    }
    for (const [view, { undo }] of [...this.attached]) {
      if (open.has(view)) continue;
      this.attached.delete(view);
      undo();
    }
    if (this.needsReading() !== null) this.schedule();
  }

  /** Take everything out (the setting is off, or the plugin unloads). */
  detachAll(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    for (const [view, { undo }] of [...this.attached]) {
      this.attached.delete(view);
      undo();
      // Draw the rows again, without Brass's parts.
      try {
        view.cachedHeadingDom = [];
        view.update();
      } catch (error) {
        console.error("Brass: couldn't redraw Obsidian's Outline.", error);
      }
    }
    this.lists.clear();
  }

  private giveUp(error: unknown): void {
    if (this.broken) return;
    this.broken = true;
    console.error("Brass: scenes in Obsidian's Outline are off.", error);
    new Notice(
      "Brass: couldn't add scenes to the outline, so it's back to normal. You can still open the scene outline.",
      10000,
    );
    // Not from inside one of the Outline's own steps.
    window.setTimeout(() => this.detachAll(), 0);
  }

  /** Run Brass's part; if it fails, give up and use Obsidian's. */
  private attempt<T>(run: () => T, otherwise: () => T): T {
    if (this.broken) return otherwise();
    try {
      return run();
    } catch (error) {
      this.giveUp(error);
      return otherwise();
    }
  }

  private attach(view: OutlineView): void {
    const state: Attached = { hasScenes: false, undo: () => {} };
    const getHeadings = view.getHeadings.bind(view);
    const findActiveHeading = view.findActiveHeading.bind(view);
    const renderSearchMatches = view.renderSearchMatches.bind(view);

    const undo = [
      override(view, "getHeadings", () =>
        this.attempt(
          () => {
            const headings = this.headingsFor(view.file);
            state.hasScenes = headings !== null;
            return headings ?? getHeadings();
          },
          () => {
            state.hasScenes = false;
            return getHeadings();
          },
        ),
      ),
      override(view, "findActiveHeading", (owner: OutlineOwner | null) =>
        this.attempt(
          () =>
            state.hasScenes && owner?.editor && owner.getMode?.() !== "preview"
              ? rowAtLine(
                  view.cachedHeadingDom,
                  owner.editor.getCursor("head").line,
                )
              : findActiveHeading(owner),
          () => findActiveHeading(owner),
        ),
      ),
      // Runs at the end of each update and search, after Obsidian has
      // written the rows' text.
      override(view, "renderSearchMatches", () => {
        renderSearchMatches();
        this.attempt(
          () => this.decorate(view),
          () => {},
        );
      }),
    ];
    // Its size changes when the Outline comes back into view: catch up.
    const resized = new ResizeObserver(() => {
      if (this.needsReading() !== null) this.schedule();
    });
    resized.observe(view.containerEl);
    state.undo = () => {
      resized.disconnect();
      undo.forEach((run) => run());
    };
    this.attached.set(view, state);
    if (this.headingsFor(view.file) !== null) view.update();
  }

  private isScript(file: TFile): boolean {
    const { app } = this.plugin;
    return (
      this.plugin.isScreenplayFile(file) &&
      noteType(app.metadataCache.getFileCache(file)?.frontmatter) === null
    );
  }

  /** The list for `file`, perhaps of an earlier version; null for none. */
  private headingsFor(file: TFile | null): OutlineHeading[] | null {
    if (file === null || !this.isScript(file)) return null;
    if (!this.isCurrent(file)) this.schedule();
    return this.lists.get(file.path)?.headings ?? null;
  }

  /**
   * Which saved version of `file` its headings are from: Obsidian makes a
   * new object each time it reads a note. It doesn't read .fountain files.
   * Null when it hasn't read the note yet.
   */
  private version(file: TFile): unknown {
    return file.extension === "md"
      ? this.plugin.app.metadataCache.getFileCache(file)
      : file.stat.mtime;
  }

  private isCurrent(file: TFile): boolean {
    return this.lists.get(file.path)?.version === this.version(file);
  }

  /** A script that's on screen in an Outline and has changed, or null. */
  private needsReading(): TFile | null {
    for (const view of this.attached.keys()) {
      const { file } = view;
      if (
        file !== null &&
        view.containerEl.isShown() &&
        this.version(file) !== null &&
        !this.isCurrent(file) &&
        this.isScript(file)
      )
        return file;
    }
    return null;
  }

  private schedule(): void {
    if (this.timer !== null || this.reading || this.broken) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (Date.now() - this.lastEdit < PAUSE_MS) {
        this.schedule();
        return;
      }
      const file = this.needsReading();
      if (file !== null) void this.read(file);
    }, CHECK_MS);
  }

  private async read(file: TFile): Promise<void> {
    const { app, settings, statisticsWorker } = this.plugin;
    this.reading = true;
    const version = this.version(file);
    const headings =
      file.extension === "md"
        ? (app.metadataCache.getFileCache(file)?.headings ?? [])
        : null;
    let list: SceneList | null = null;
    try {
      const source = await app.vault.cachedRead(file);
      // Saved again meanwhile: this text may not go with these headings.
      if (this.version(file) === version) {
        const rows = await statisticsWorker.outline({
          source,
          pageSize: settings.pageSize,
        });
        // Nothing found (say, properties that never close): Obsidian's own.
        list = {
          version,
          headings: rows.length ? mergeHeadings(headings, rows) : null,
        };
      }
    } catch (error) {
      console.error("Brass: couldn't read the scenes.", error);
      list = { version, headings: null };
    }
    this.reading = false;
    if (list !== null) {
      this.lists.delete(file.path);
      this.lists.set(file.path, list);
      const oldest = this.lists.keys().next().value;
      if (this.lists.size > MAX_LISTS && oldest !== undefined)
        this.lists.delete(oldest);
      for (const view of [...this.attached.keys()])
        if (view.file === file) view.update();
    }
    if (this.needsReading() !== null) this.schedule();
  }

  /** The page size changed: read again. */
  pageSizeChanged(): void {
    for (const list of this.lists.values()) list.version = undefined;
    this.refresh();
  }

  /** Give each row its page and synopsis, after its text. */
  private decorate(view: OutlineView): void {
    for (const item of view.cachedHeadingDom) {
      const { selfEl, innerEl } = item;
      const row = item.heading.brass;
      // Obsidian updates its Outline after every save, mostly with the same
      // list: skip rows that are done. (Its search rewrites a row's text.)
      const last = innerEl.lastElementChild;
      if (
        this.decorated.get(item) === item.heading &&
        (last !== null && last.classList.contains(EXTRA)) === !!row
      )
        continue;
      this.decorated.set(item, item.heading);
      const isScene = row?.kind === "scene";
      const key = row ? `${pageLabel(row.page)}\n${row.synopsis}` : "";
      const extra = innerEl.querySelector<HTMLElement>(`.${EXTRA}`);
      if ((extra?.dataset.key ?? "") !== key) {
        extra?.remove();
        if (row) {
          const added = innerEl.createSpan({ cls: EXTRA });
          added.dataset.key = key;
          added.createSpan({
            cls: "brass-outline-page",
            text: pageLabel(row.page),
          });
          if (row.synopsis)
            added.createDiv({
              cls: "brass-outline-synopsis",
              text: row.synopsis,
            });
        }
        // Its height may have changed.
        view.tree.infinityScroll.invalidate(item);
      }
      // Dragging a row makes a link to its heading; a slugline has none.
      // Obsidian reuses rows, so set it each time.
      if (selfEl.draggable === isScene) selfEl.draggable = !isScene;
      if (row && !this.listening.has(item)) this.listen(view, item);
    }
  }

  private listen(view: OutlineView, item: OutlineItem): void {
    this.listening.add(item);
    // No page preview of a slugline: there's no heading to show.
    item.selfEl.addEventListener(
      "pointerover",
      (event) => {
        if (item.heading.brass?.kind === "scene")
          event.stopImmediatePropagation();
      },
      true,
    );
    // Before Obsidian goes to the line: the text may have changed since
    // the list was made, so find where the row's line is now.
    item.selfEl.addEventListener(
      "click",
      () => {
        const { heading } = item;
        const editor = view.findCorrespondingLeaf()?.view?.editor;
        if (!heading.brass || !editor) return;
        const { start, end } = heading.position;
        const line = nearestLine(
          heading.brass.text,
          start.line,
          editor.lineCount(),
          (at) => editor.getLine(at),
        );
        heading.position = {
          start: { ...start, line },
          end: { ...end, line },
        };
      },
      true,
    );
  }
}

/** Set `target[key]` on this object alone; returns what undoes it. */
function override<T extends object, K extends keyof T>(
  target: T,
  key: K,
  value: T[K],
): () => void {
  const own = Object.getOwnPropertyDescriptor(target, key);
  target[key] = value;
  return () => {
    // Another plugin has changed it since: leave that in place.
    if (target[key] !== value) return;
    if (own) Object.defineProperty(target, key, own);
    else delete (target as Partial<T>)[key];
  };
}
