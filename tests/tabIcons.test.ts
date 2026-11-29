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
  it("gives each role its icon, a boneyard before a script", () => {
    const none = { script: false, outline: false, boneyard: false };
    expect(tabRole(none)).toBeNull();
    expect(tabRole({ ...none, outline: true })).toBe("outline");
    expect(tabRole({ ...none, boneyard: true })).toBe("boneyard");
    expect(tabRole({ ...none, script: true, outline: true })).toBe("script");
    // A boneyard in screenplay format (#372).
    expect(tabRole({ ...none, script: true, boneyard: true })).toBe("boneyard");
    expect(TAB_ICONS).toEqual({
      script: "🎞️",
      outline: "📄",
      boneyard: "🦴",
    });
  });

  it("is on by default", () => {
    expect(migrateSettings(null).tabIcons).toBe(true);
    expect(migrateSettings({ tabIcons: false }).tabIcons).toBe(false);
  });
});
