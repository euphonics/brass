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
import type { App, TFile } from "obsidian";

vi.mock("obsidian", () => ({
  TFile: class {},
  TFolder: class {},
  FuzzySuggestModal: class {},
  Modal: class {},
  Setting: class {},
  TextComponent: class {},
  normalizePath: (path: string) => path,
}));

const { markNoteType } = await import("../src/commands/linkedNote");
const { noteType } = await import("../src/characters/catalogue");

describe("what a note says it is (#374)", () => {
  it("reads boneyard and outline from the brass property", () => {
    expect(noteType({ brass: "boneyard" })).toBe("boneyard");
    expect(noteType({ brass: " Outline " })).toBe("outline");
    expect(noteType({ screenplay: true, brass: "boneyard" })).toBe("boneyard");
    for (const brass of ["character", "screenplay-project", "", true, null])
      expect(noteType({ brass })).toBeNull();
    expect(noteType(undefined)).toBeNull();
  });

  /** Mark a note with these properties; the properties after, and writes. */
  async function mark(
    properties: Record<string, unknown>,
    { cached = true, extension = "md", broken = false } = {},
  ) {
    let writes = 0;
    const app = {
      metadataCache: {
        getFileCache: () => (cached ? { frontmatter: properties } : null),
      },
      fileManager: {
        processFrontMatter: async (
          _: TFile,
          change: (properties: Record<string, unknown>) => void,
        ) => {
          if (broken) throw new Error("YAML");
          writes += 1;
          change(properties);
        },
      },
    } as unknown as App;
    await markNoteType(app, { extension } as TFile, "boneyard");
    return { properties, writes };
  }

  it("adds the type, and keeps the other properties", async () => {
    expect(await mark({ screenplay: true })).toEqual({
      properties: { screenplay: true, brass: "boneyard" },
      writes: 1,
    });
    expect((await mark({ brass: null })).properties.brass).toBe("boneyard");
  });

  it("never replaces a type, also when Obsidian hasn't read it yet", async () => {
    const typed = { brass: "character" };
    expect(await mark({ ...typed })).toEqual({ properties: typed, writes: 0 });
    expect((await mark({ ...typed }, { cached: false })).properties).toEqual(
      typed,
    );
    expect((await mark({ firstdraft: "character" })).properties).toEqual({
      firstdraft: "character",
    });
  });

  it("leaves Fountain files and broken properties alone", async () => {
    expect((await mark({}, { extension: "fountain" })).writes).toBe(0);
    await expect(mark({}, { broken: true })).resolves.toEqual({
      properties: {},
      writes: 0,
    });
  });
});
