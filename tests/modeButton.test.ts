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

const { NEXT_STATE, STATE_ICONS, stateLabel, viewState } =
  await import("../src/ui/modeButton");
const { migrateSettings } = await import("../src/settings/settings");

describe("three-way view button (#406)", () => {
  it("shows where the script is now", () => {
    expect(viewState("source", false)).toBe("fountain");
    expect(viewState("source", true)).toBe("script");
    expect(viewState("preview", true)).toBe("reading");
    expect(viewState("preview", false)).toBe("reading");
    expect(STATE_ICONS).toEqual({
      fountain: "pencil",
      script: "clapperboard",
      reading: "book-open",
    });
  });

  it("goes Fountain, script, reading, then Fountain again", () => {
    expect(NEXT_STATE.fountain).toBe("script");
    expect(NEXT_STATE.script).toBe("reading");
    expect(NEXT_STATE.reading).toBe("fountain");
    expect(stateLabel("script")).toBe(
      "Current view: screenplay layout\nClick for reading",
    );
  });

  it("is on by default", () => {
    expect(migrateSettings(null).threeWayViewButton).toBe(true);
    expect(
      migrateSettings({ threeWayViewButton: false }).threeWayViewButton,
    ).toBe(false);
  });

  it("does nothing while typing", () => {
    const source = readFileSync("src/ui/modeButton.ts", "utf8");
    expect(source).not.toMatch(/editor-change|getValue|toString\(\)/u);
  });
});
