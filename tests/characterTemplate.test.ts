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
import {
  CharacterWatch,
  addTemplateBody,
  characterFromNote,
  isBlankBody,
  splitProperties,
} from "../src/characters/templateWatch";
import { renderCharacterTemplate } from "../src/characters/catalogue";

describe("CharacterWatch (#424)", () => {
  it("sees a note it watched become a character", () => {
    const watch = new CharacterWatch();
    watch.opened("a.md", {}, true, false);
    expect(watch.changed("a.md", { tags: ["idea"] })).toBe(false);
    expect(watch.changed("a.md", { brass: "character" })).toBe(true);
    expect(watch.changed("a.md", { brass: "character" })).toBe(false);
  });

  it("counts the Character tag", () => {
    const watch = new CharacterWatch();
    watch.opened("a.md", undefined, true, false);
    expect(watch.changed("a.md", { tags: ["character"] })).toBe(true);
  });

  it("ignores notes it never saw open", () => {
    const watch = new CharacterWatch();
    expect(watch.changed("b.md", { brass: "character" })).toBe(false);
  });

  it("an unread note with text is unknown; an empty new note is not a character", () => {
    const watch = new CharacterWatch();
    watch.opened("old.md", undefined, false, false);
    expect(watch.changed("old.md", { brass: "character" })).toBe(false);
    watch.opened("new.md", undefined, false, true);
    expect(watch.changed("new.md", { brass: "character" })).toBe(true);
  });

  it("follows renames", () => {
    const watch = new CharacterWatch();
    watch.opened("a.md", {}, true, false);
    watch.renamed("a.md", "b.md");
    expect(watch.changed("b.md", { brass: "character" })).toBe(true);
  });
});

describe("template text (#424)", () => {
  it("splits properties from text", () => {
    expect(splitProperties("---\nbrass: character\n---\n# Jen\n")).toEqual({
      yaml: "brass: character",
      body: "# Jen\n",
    });
    expect(splitProperties("Just text")).toEqual({
      yaml: "",
      body: "Just text",
    });
  });

  it("blank means nothing but tags", () => {
    expect(isBlankBody("\n\n")).toBe(true);
    expect(isBlankBody("#character\n")).toBe(true);
    expect(isBlankBody("She hates boats.")).toBe(false);
  });

  it("fills an empty note", () => {
    expect(addTemplateBody("---\nbrass: character\n---\n", "# Jen\n")).toBe(
      "---\nbrass: character\n---\n\n# Jen\n",
    );
    expect(addTemplateBody("", "# Jen")).toBe("# Jen\n");
  });

  it("adds below text that's there", () => {
    expect(
      addTemplateBody("---\na: 1\n---\nShe hates boats.\n\n", "\n## Voice\n"),
    ).toBe("---\na: 1\n---\nShe hates boats.\n\n## Voice\n");
  });

  it("finds the character from the name or the property", () => {
    expect(characterFromNote("Jen (Character in TIGHTER)", {})).toEqual({
      character: "Jen",
      project: "TIGHTER",
    });
    expect(characterFromNote("Notes", { character: "BOB" })).toEqual({
      character: "BOB",
      project: "",
    });
  });

  it("leaves {{screenplay}} empty without a link", () => {
    expect(
      renderCharacterTemplate("in {{screenplay}}", {
        character: "Jen",
        cue: "JEN",
        project: "",
        title: "Jen",
        screenplayLink: "",
        date: "",
        time: "",
      }),
    ).toBe("in ");
  });
});
