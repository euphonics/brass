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

vi.mock("obsidian", () => {
  class TFile {
    constructor(
      public path: string,
      public extension: string,
    ) {}
  }
  class TFolder {
    constructor(public children: unknown[]) {}
  }
  return { TFile, TFolder };
});

import { TFile, TFolder } from "obsidian";
import { notesInFolder } from "../src/editor/projectVariables";

const file = (path: string): TFile => {
  const Made = TFile as unknown as new (p: string, e: string) => TFile;
  return new Made(path, path.split(".").pop() ?? "");
};
const folder = (children: unknown[]): TFolder => {
  const Made = TFolder as unknown as new (c: unknown[]) => TFolder;
  return new Made(children);
};

describe("notesInFolder (#362)", () => {
  it("reads notes in subfolders, skipping other files and the given note", () => {
    const root = folder([
      file("P/Script.md"),
      file("P/cover.png"),
      folder([
        file("P/Scenes/Gun.md"),
        folder([file("P/Scenes/a/b.fountain")]),
      ]),
    ]);
    expect(notesInFolder(root, "P/Script.md").map((n) => n.path)).toEqual([
      "P/Scenes/Gun.md",
      "P/Scenes/a/b.fountain",
    ]);
  });
});
