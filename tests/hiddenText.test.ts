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

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
  App: class {},
  MarkdownView: class {},
  FileView: class {},
  Notice: class {},
  PluginSettingTab: class {},
  Setting: class {},
  SettingGroup: class {},
  Modal: class {},
  setIcon: () => undefined,
  normalizePath: (path: string) => path,
  TFile: class {},
  TFolder: class {},
  editorInfoField: {},
}));

const {
  DEFAULT_SHOWN_TEXT,
  isHeadingLine,
  isSynopsisLine,
  normalizePlainLinks,
  normalizeShownText,
  scanLine,
  scanText,
} = await import("../src/screenplay/hiddenText");
const { boneyardTyping } = await import("../src/editor/boneyardClose");
const { FOLD_MARKS } = await import("../src/editor/hiddenText");
const { migrateSettings } = await import("../src/settings/settings");

describe("what shows in each mode (#407)", () => {
  it("knows synopses and headings", () => {
    expect(isSynopsisLine("= The heist goes wrong.")).toBe(true);
    expect(isSynopsisLine("  = indented")).toBe(true);
    expect(isSynopsisLine("===")).toBe(false);
    expect(isSynopsisLine("She waits. = no")).toBe(false);
    expect(isHeadingLine("# Act one")).toBe(true);
    expect(isHeadingLine("###### Deep")).toBe(true);
    expect(isHeadingLine("#hashtag")).toBe(false);
    expect(isHeadingLine("####### Seven")).toBe(false);
  });

  it("hides whole lines of a kind, and comment parts of other lines", () => {
    expect(scanLine("# Act one", false).kind).toBe("heading");
    expect(scanLine("// a note", false).kind).toBe("comment");
    expect(scanLine("/* cut */", false).kind).toBe("comment");
    expect(scanLine("  /* cut */  ", false).kind).toBe("comment");
    const mixed = scanLine("She runs. // too fast", false);
    expect(mixed.kind).toBeNull();
    expect(mixed.comments).toEqual([{ from: 10, to: 21 }]);
    const middle = scanLine("She /* slowly */ runs.", false);
    expect(middle.kind).toBeNull();
    expect(middle.comments).toEqual([{ from: 4, to: 16 }]);
    // https:// isn't a comment.
    expect(scanLine("See https://x.com", false).comments).toEqual([]);
  });

  it("follows a boneyard across lines, blank ones included", () => {
    const scan = scanText([
      "INT. ROOM - DAY",
      "",
      "/* Old scene.",
      "",
      "JEN",
      "Hi. */ She leaves.",
      "# Act two",
    ]);
    expect([...scan.lines]).toEqual([
      [3, "comment"],
      [4, "comment"],
      [5, "comment"],
      [7, "heading"],
    ]);
    expect(scan.comments).toEqual([[6, { from: 0, to: 6 }]]);
  });

  it("skips the frontmatter and code fences", () => {
    const scan = scanText([
      "---",
      "screenplay: true",
      "---",
      "```",
      "# not a heading",
      "```",
      "= A synopsis.",
    ]);
    expect([...scan.lines]).toEqual([[7, "synopsis"]]);
  });

  it("shows everything while writing and hides it in reading view", () => {
    expect(DEFAULT_SHOWN_TEXT.heading).toEqual({
      fountain: "show",
      script: "show",
      reading: "hide",
    });
    const settings = migrateSettings(null);
    expect(settings.shownText).toEqual(DEFAULT_SHOWN_TEXT);
    expect(settings.plainLinks).toEqual({
      fountain: false,
      script: false,
      reading: true,
    });
    expect(settings.autoCloseBoneyard).toBe(true);
  });

  it("keeps the old Show synopses choice as script mode's", () => {
    expect(normalizeShownText(undefined, false).synopsis.script).toBe("fold");
    expect(normalizeShownText(undefined, true).synopsis.script).toBe("show");
    const settings = migrateSettings({ showSynopses: false });
    expect(settings.shownText.synopsis.script).toBe("fold");
    expect("showSynopses" in settings).toBe(false);
  });

  it("checks saved choices", () => {
    const saved = normalizeShownText({
      heading: { script: "hide", reading: "fold", fountain: "nope" },
    });
    expect(saved.heading).toEqual({
      fountain: "show",
      script: "hide",
      reading: "hide",
    });
    expect(normalizePlainLinks({ script: true, reading: "x" })).toEqual({
      fountain: false,
      script: true,
      reading: true,
    });
  });

  it("marks folded text by kind", () => {
    expect(FOLD_MARKS).toEqual({
      heading: "🔖",
      synopsis: "📝",
      comment: "💬",
    });
  });

  it("does no whole-note work per keystroke", () => {
    const source = readFileSync("src/editor/hiddenText.ts", "utf8");
    expect(source).not.toMatch(/doc\.toString\(\)|getValue\(\)/u);
  });
});

describe("close boneyards as you type (#407)", () => {
  it("adds */ after /*", () => {
    expect(boneyardTyping("*", "She /", " runs")).toBe("close");
    expect(boneyardTyping("*", "", "")).toBeNull();
    // Not after "//": that's a comment.
    expect(boneyardTyping("*", "a //", "")).toBeNull();
  });

  it("steps over the */ it added", () => {
    expect(boneyardTyping("*", "/* old ", "*/")).toBe("step");
    expect(boneyardTyping("/", "/* old *", "/")).toBe("step");
    expect(boneyardTyping("/", "a", "b")).toBeNull();
  });
});
