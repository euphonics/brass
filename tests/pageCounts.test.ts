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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageCounts } from "../src/screenplay/pageCounts";
import type { PageMap } from "../src/screenplay/pageMap";

const part = (source: string, path = "a.md") => ({ path, source });

/** A page count that's the text's length; `compute` can be slowed down. */
function setUp() {
  let settings = "letter";
  const runs: string[] = [];
  const held: (() => void)[] = [];
  const state = { hold: false, fail: false };
  const changed = vi.fn();
  const counts = new PageCounts({
    compute: async (sources) => {
      runs.push(sources.join("|"));
      if (state.hold)
        await new Promise<void>((resolve) => held.push(() => resolve()));
      if (state.fail) throw new Error("worker stopped");
      return {
        pages: sources.join("").length,
        length: 0,
        parts: [],
      } satisfies PageMap;
    },
    settings: () => settings,
    changed,
  });
  return {
    counts,
    runs,
    held,
    state,
    changed,
    setSettings: (value: string) => {
      settings = value;
    },
  };
}

describe("when pages are counted (#385)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("counts a script at once the first time, then not again", async () => {
    const { counts, runs, changed } = setUp();
    counts.edited();
    expect((await counts.count([part("abc")])).map?.pages).toBe(3);
    await counts.count([part("abc")]);
    await vi.advanceTimersByTimeAsync(60000);
    expect(runs).toEqual(["abc"]);
    expect(changed).not.toHaveBeenCalled();
  });

  it("is one count when two ask for it at once", async () => {
    const { counts, runs } = setUp();
    await Promise.all([
      counts.count([part("abc")]),
      counts.count([part("abc")]),
    ]);
    expect(runs).toEqual(["abc"]);
  });

  it("waits for 3 seconds without typing, giving the last count", async () => {
    const { counts, runs, changed } = setUp();
    await counts.count([part("a")]);
    // Typing for 10 seconds, with the status bar asking as it goes.
    for (let typed = 1; typed <= 20; typed += 1) {
      counts.edited();
      const asked = await counts.count([part("a".repeat(typed + 1))]);
      expect(asked.map?.pages).toBe(1);
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(runs).toEqual(["a"]);
    await vi.advanceTimersByTimeAsync(2400);
    expect(runs).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(200);
    // Once, for the last text.
    expect(runs).toEqual(["a", "a".repeat(21)]);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(counts.latest("a.md")?.map?.pages).toBe(21);
    await vi.advanceTimersByTimeAsync(60000);
    expect(runs).toHaveLength(2);
  });

  it("doesn't run if the text is back to what was counted", async () => {
    const { counts, runs } = setUp();
    await counts.count([part("a")]);
    counts.edited();
    await counts.count([part("ab")]);
    await counts.count([part("a")]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(runs).toEqual(["a"]);
  });

  it("counts again when the text changed during a count", async () => {
    const { counts, runs, held, state } = setUp();
    await counts.count([part("a")]);
    await counts.count([part("ab")]);
    state.hold = true;
    await vi.advanceTimersByTimeAsync(10);
    expect(runs).toEqual(["a", "ab"]);
    counts.edited();
    await counts.count([part("abc")]);
    state.hold = false;
    held.forEach((finish) => finish());
    await vi.advanceTimersByTimeAsync(2900);
    expect(runs).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(200);
    expect(runs).toEqual(["a", "ab", "abc"]);
    expect(counts.latest("a.md")?.map?.pages).toBe(3);
  });

  it("counts again for a setting that changes it", async () => {
    const { counts, runs, setSettings } = setUp();
    await counts.count([part("a")]);
    counts.settingsChanged();
    await vi.advanceTimersByTimeAsync(5000);
    expect(runs).toHaveLength(1);
    setSettings("a4");
    counts.settingsChanged();
    await vi.advanceTimersByTimeAsync(10);
    expect(runs).toEqual(["a", "a"]);
  });

  it("keeps a project's notes together, and a few scripts", async () => {
    const { counts, runs } = setUp();
    await counts.count([part("one", "1.md"), part("two", "2.md")]);
    expect(runs).toEqual(["one|two"]);
    expect(counts.latest("2.md")).toMatchObject({ part: 1, map: { pages: 6 } });
    expect(counts.latest("3.md")).toBeNull();
    for (const name of ["a", "b", "c", "d"])
      await counts.count([part("x", `${name}.md`)]);
    expect(counts.latest("1.md")).toBeNull();
    expect(counts.latest("a.md")).not.toBeNull();
  });

  it("gives null when it can't be counted, without trying again", async () => {
    const { counts, runs, state } = setUp();
    state.fail = true;
    expect((await counts.count([part("a")])).map).toBeNull();
    expect((await counts.count([part("a")])).map).toBeNull();
    await vi.advanceTimersByTimeAsync(10000);
    expect(runs).toHaveLength(1);
  });

  it("stops when Brass unloads", async () => {
    const { counts, runs, changed } = setUp();
    await counts.count([part("a")]);
    await counts.count([part("ab")]);
    counts.stop();
    await vi.advanceTimersByTimeAsync(10000);
    expect(runs).toHaveLength(1);
    expect(changed).not.toHaveBeenCalled();
  });
});
