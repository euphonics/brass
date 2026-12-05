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

const { TAB_ICONS, tabEmoji, tabRole } = await import("../src/ui/tabIcons");
const { migrateSettings } = await import("../src/settings/settings");

describe("tab icons (#364)", () => {
  it("goes by the note's own properties (#376)", () => {
    expect(tabRole(undefined, false, false)).toBeNull();
    expect(tabRole(undefined, true, false)).toBe("script");
    expect(tabRole({ brass: "outline" }, false, false)).toBe("outline");
    // A boneyard in screenplay format (#372).
    expect(tabRole({ brass: "boneyard" }, true, false)).toBe("boneyard");
    expect(TAB_ICONS).toEqual({
      script: "🎞️",
      outline: "📄",
      boneyard: "🦴",
      character: "🧍",
    });
  });

  it("shows characters: properties first, then their folder (#392)", () => {
    expect(tabRole({ brass: "character" }, true, false)).toBe("character");
    expect(tabRole({ tags: ["Character"] }, false, false)).toBe("character");
    expect(tabRole(undefined, false, true)).toBe("character");
    // In the folder, but its properties say it's something else.
    expect(tabRole({ brass: "outline" }, false, true)).toBe("outline");
    expect(tabRole(undefined, true, true)).toBe("script");
    expect(tabRole({ brass: "screenplay-project" }, false, true)).toBeNull();
  });

  it("never looks for the notes that link to a note (#376)", () => {
    const source = readFileSync("src/ui/tabIcons.ts", "utf8");
    expect(source).not.toMatch(
      /getBacklinksForFile|noteByProperty|scriptByOutline|scriptForNote/u,
    );
  });

  it("is on by default", () => {
    expect(migrateSettings(null).tabIcons).toBe(true);
    expect(migrateSettings({ tabIcons: false }).tabIcons).toBe(false);
  });

  it("lets the writer pick each type's emoji, and a note its own (#404, #425)", () => {
    const defaults = migrateSettings(null);
    expect(tabEmoji(undefined, "character", defaults)).toBe("🧍");
    const picked = {
      ...defaults,
      noteTypes: defaults.noteTypes.map((type) =>
        type.id === "character" ? { ...type, emoji: "🎭" } : type,
      ),
    };
    expect(tabEmoji(undefined, "character", picked)).toBe("🎭");
    // An empty script box means the default.
    const empty = { ...defaults, tabIconScript: "  " };
    expect(tabEmoji(undefined, "script", empty)).toBe("🎞️");
    // The note's own property comes first, even for a note of no kind.
    expect(tabEmoji({ brass_emoji: "👻" }, "character", picked)).toBe("👻");
    expect(tabEmoji({ brass_emoji: " 🏠 " }, null, defaults)).toBe("🏠");
    expect(tabEmoji({ brass_emoji: "" }, "outline", defaults)).toBe("📄");
    expect(tabEmoji({ brass_emoji: ["x"] }, null, defaults)).toBeNull();
    expect(tabEmoji(undefined, null, defaults)).toBeNull();
    expect(tabEmoji(undefined, "research", defaults)).toBe("🔎");
  });

  it("carries the old emoji and character template settings over (#425)", () => {
    const old = migrateSettings({
      tabIconOutline: "🗂️",
      tabIconCharacter: "",
      characterTemplate: "Templates/Char",
    });
    const byId = Object.fromEntries(old.noteTypes.map((t) => [t.id, t]));
    expect(byId.outline?.emoji).toBe("🗂️");
    expect(byId.character?.emoji).toBe("🧍");
    expect(byId.character?.template).toBe("Templates/Char");
    expect("tabIconOutline" in old).toBe(false);
    expect("characterTemplate" in old).toBe(false);
  });

  it("finds custom types by brass value or tag (#425)", () => {
    const types = migrateSettings(null).noteTypes;
    expect(tabRole({ brass: "research" }, false, false, types)).toBe(
      "research",
    );
    expect(tabRole({ tags: ["beat-sheet"] }, false, false, types)).toBe(
      "beat-sheet",
    );
    expect(tabRole({ tags: "#Research/old" }, false, false, types)).toBe(
      "research",
    );
    expect(tabRole({ brass: "nope" }, false, true, types)).toBeNull();
    // A script stays a script, even tagged.
    expect(tabRole({ tags: ["research"] }, true, false, types)).toBe("script");
  });
});
