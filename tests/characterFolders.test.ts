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

import { describe, expect, it } from "vitest";
import { saysCharacter } from "../src/characters/catalogue";
import {
  inCharacterFolder,
  normalizeCharacterFolders,
  renameCharacterFolders,
} from "../src/projects/characterFolders";

const folders = { "Scripts/Night": "Scripts/Night/People" };

describe("character folders (#392)", () => {
  it("holds every file at any depth, and nothing beside it", () => {
    expect(inCharacterFolder("Scripts/Night/People/Jen.md", folders)).toBe(
      true,
    );
    expect(inCharacterFolder("Scripts/Night/People/a/b.png", folders)).toBe(
      true,
    );
    expect(inCharacterFolder("Scripts/Night/People 2/Jen.md", folders)).toBe(
      false,
    );
    expect(inCharacterFolder("Scripts/Night/Jen.md", {})).toBe(false);
  });

  it("follows renamed and moved folders", () => {
    expect(renameCharacterFolders(folders, "Scripts", "Films")).toEqual({
      "Films/Night": "Films/Night/People",
    });
    expect(
      renameCharacterFolders(
        folders,
        "Scripts/Night/People",
        "Scripts/Night/Cast",
      ),
    ).toEqual({ "Scripts/Night": "Scripts/Night/Cast" });
    expect(renameCharacterFolders(folders, "Other", "Else")).toBeNull();
    // Moved out of the project.
    expect(
      renameCharacterFolders(folders, "Scripts/Night/People", "People"),
    ).toEqual({});
  });

  it("ignores broken settings", () => {
    expect(normalizeCharacterFolders(null)).toEqual({});
    expect(normalizeCharacterFolders(["a"])).toEqual({});
    expect(
      normalizeCharacterFolders({ ...folders, A: 5, B: "Elsewhere" }),
    ).toEqual(folders);
  });
});

describe("a note that says it's a character (#392)", () => {
  it("goes by the brass property, then the tags property", () => {
    expect(saysCharacter({ brass: "Character" })).toBe(true);
    expect(saysCharacter({ tags: ["Draft", "#character"] })).toBe(true);
    expect(saysCharacter({ tags: "draft, Character" })).toBe(true);
    expect(saysCharacter({ tags: ["Character/Lead"] })).toBe(true);
    expect(saysCharacter({ tags: ["Characters"] })).toBe(false);
    expect(saysCharacter({ brass: "outline", tags: ["Character"] })).toBe(
      false,
    );
    expect(saysCharacter(undefined)).toBe(false);
  });
});
