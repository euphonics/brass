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

const { TAB_ICONS, tabRole } = await import("../src/ui/tabIcons");
const { migrateSettings } = await import("../src/settings/settings");

describe("tab icons (#364)", () => {
  it("goes by the note's own properties (#376)", () => {
    expect(tabRole(null, false)).toBeNull();
    expect(tabRole(null, true)).toBe("script");
    expect(tabRole("outline", false)).toBe("outline");
    // A boneyard in screenplay format (#372).
    expect(tabRole("boneyard", true)).toBe("boneyard");
    expect(TAB_ICONS).toEqual({
      script: "🎞️",
      outline: "📄",
      boneyard: "🦴",
    });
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
});
