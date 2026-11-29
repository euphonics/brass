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

import type { PageMap } from "./pageMap";

/** How long the writer must have stopped typing before pages are counted. */
export const PAGE_COUNT_WAIT_MS = 3000;
/** Scripts remembered: the open ones, not every one seen. */
const MAX_SCRIPTS = 4;

/** A note of a script, with its whole text. */
export interface ScriptPart {
  path: string;
  source: string;
}

/** A script's pages, and which of its notes is which part. */
export interface CountedPages {
  /** Null when the script can't be laid out. */
  map: PageMap | null;
  paths: string[];
}

interface Script {
  parts: readonly ScriptPart[];
  /** What `pages` was counted from; null before the first count. */
  counted: { parts: readonly ScriptPart[]; settings: string } | null;
  pages: CountedPages | null;
  running: Promise<void> | null;
}

/**
 * One page count per script, shared by the status bar and both outlines
 * (#385), so the same text is never laid out twice. The first count of a
 * script is made at once. After that, a changed script is counted again
 * only when something asks for its pages, and only after the writer has
 * stopped typing for PAGE_COUNT_WAIT_MS; until then the last count stands.
 */
export class PageCounts {
  private readonly scripts = new Map<string, Script>();
  private readonly waiting = new Set<string>();
  private timer: number | null = null;
  private lastEdit = -Infinity;
  private stopped = false;

  constructor(
    private readonly host: {
      /** Lay out the notes; null when that can't be done. */
      compute: (sources: string[]) => Promise<PageMap | null>;
      /** The settings the count depends on, as text. */
      settings: () => string;
      /** A script was counted again: show it. */
      changed: () => void;
    },
  ) {}

  /** The writer typed something: wait for a pause. */
  edited(): void {
    this.lastEdit = Date.now();
  }

  /**
   * The pages of the script made of `parts`: the last count, with a new
   * one to follow if the text changed, or the first count.
   */
  async count(parts: readonly ScriptPart[]): Promise<CountedPages> {
    const id = JSON.stringify(parts.map(({ path }) => path));
    let script = this.scripts.get(id);
    if (script === undefined)
      script = { parts, counted: null, pages: null, running: null };
    script.parts = parts;
    // The most recently asked for goes last; the oldest is forgotten.
    this.scripts.delete(id);
    this.scripts.set(id, script);
    const oldest = this.scripts.keys().next().value;
    if (this.scripts.size > MAX_SCRIPTS && oldest !== undefined) {
      this.scripts.delete(oldest);
      this.waiting.delete(oldest);
    }
    if (script.pages === null) await this.run(script);
    else if (this.isStale(script)) this.wait(id);
    return script.pages ?? { map: null, paths: parts.map(({ path }) => path) };
  }

  /** The last count of the script `path` is part of, and which part. */
  latest(path: string): { map: PageMap | null; part: number } | null {
    for (const { pages } of [...this.scripts.values()].reverse()) {
      const part = pages?.paths.indexOf(path) ?? -1;
      if (pages && part !== -1) return { map: pages.map, part };
    }
    return null;
  }

  /** The settings were saved: count again what they change. */
  settingsChanged(): void {
    for (const [id, script] of this.scripts)
      if (script.pages !== null && this.isStale(script)) this.wait(id);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.scripts.clear();
    this.waiting.clear();
  }

  private isStale({ parts, counted }: Script): boolean {
    if (counted === null || counted.settings !== this.host.settings())
      return true;
    return (
      counted.parts !== parts &&
      (counted.parts.length !== parts.length ||
        parts.some(({ source }, at) => counted.parts[at]?.source !== source))
    );
  }

  private wait(id: string): void {
    this.waiting.add(id);
    if (this.timer !== null || this.stopped) return;
    this.timer = window.setTimeout(
      () => {
        this.timer = null;
        const ids = [...this.waiting];
        // Typed again meanwhile: wait for the rest of the new pause.
        if (Date.now() - this.lastEdit < PAGE_COUNT_WAIT_MS) {
          for (const each of ids.slice(0, 1)) this.wait(each);
          return;
        }
        this.waiting.clear();
        for (const each of ids) {
          const script = this.scripts.get(each);
          if (script && this.isStale(script)) void this.recount(each, script);
        }
      },
      Math.max(0, this.lastEdit + PAGE_COUNT_WAIT_MS - Date.now()),
    );
  }

  private async recount(id: string, script: Script): Promise<void> {
    await this.run(script);
    if (this.stopped) return;
    this.host.changed();
    // Changed while it was being counted.
    if (this.scripts.get(id) === script && this.isStale(script)) this.wait(id);
  }

  private run(script: Script): Promise<void> {
    script.running ??= (async () => {
      const { parts } = script;
      const settings = this.host.settings();
      let map: PageMap | null = null;
      try {
        map = await this.host.compute(parts.map(({ source }) => source));
      } catch {
        // The estimate is used instead.
      }
      script.counted = { parts, settings };
      script.pages = { map, paths: parts.map(({ path }) => path) };
      script.running = null;
    })();
    return script.running;
  }
}
