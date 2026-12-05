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
  NoteTypeWatch,
  addTemplateBody,
  characterFromNote,
  isBlankBody,
  splitProperties,
} from "../src/characters/templateWatch";
import { renderCharacterTemplate } from "../src/characters/catalogue";
import {
  PRESET_NOTE_TYPES,
  noteTypeIdProblem,
  noteTypeId,
  normalizeNoteTypes,
  noteTypeOf,
} from "../src/characters/noteTypes";

const typeOf = (fm: Record<string, unknown> | undefined) =>
  noteTypeOf(fm, PRESET_NOTE_TYPES);

describe("NoteTypeWatch (#424, #425)", () => {
  it("sees a note it watched become a character", () => {
    const watch = new NoteTypeWatch(typeOf);
    watch.opened("a.md", {}, true, false);
    expect(watch.changed("a.md", { tags: ["idea"] })).toBeNull();
    expect(watch.changed("a.md", { brass: "character" })).toBe("character");
    expect(watch.changed("a.md", { brass: "character" })).toBeNull();
  });

  it("counts the Character tag", () => {
    const watch = new NoteTypeWatch(typeOf);
    watch.opened("a.md", undefined, true, false);
    expect(watch.changed("a.md", { tags: ["character"] })).toBe("character");
  });

  it("ignores notes it never saw open", () => {
    const watch = new NoteTypeWatch(typeOf);
    expect(watch.changed("b.md", { brass: "character" })).toBeNull();
  });

  it("an unread note with text is unknown; an empty new note is not a character", () => {
    const watch = new NoteTypeWatch(typeOf);
    watch.opened("old.md", undefined, false, false);
    expect(watch.changed("old.md", { brass: "character" })).toBeNull();
    watch.opened("new.md", undefined, false, true);
    expect(watch.changed("new.md", { brass: "character" })).toBe("character");
  });

  it("follows renames", () => {
    const watch = new NoteTypeWatch(typeOf);
    watch.opened("a.md", {}, true, false);
    watch.renamed("a.md", "b.md");
    expect(watch.changed("b.md", { brass: "character" })).toBe("character");
  });
});

describe("note types (#425)", () => {
  it("sees a note change type", () => {
    const watch = new NoteTypeWatch(typeOf);
    watch.opened("a.md", { brass: "research" }, true, false);
    expect(watch.changed("a.md", { brass: "one-pager" })).toBe("one-pager");
  });

  it("turns names into brass values and checks them", () => {
    expect(noteTypeId(" Beat Sheet! ")).toBe("beat-sheet");
    expect(noteTypeIdProblem("research", PRESET_NOTE_TYPES, 0)).toMatch(
      /already/u,
    );
    expect(noteTypeIdProblem("screenplay-project", [], 0)).toMatch(
      /already uses/u,
    );
    expect(noteTypeIdProblem("", [], 0)).not.toBeNull();
  });

  it("keeps the built-in types and drops repeats", () => {
    const types = normalizeNoteTypes([
      { id: "research", name: "Research" },
      { id: "research", name: "Again" },
      { id: "", name: "Blank" },
    ]);
    expect(types.map((type) => type.id)).toEqual([
      "character",
      "outline",
      "boneyard",
      "research",
    ]);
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

describe("character lines that can't be names (#427)", async () => {
  const { cannotBeName } = await import("../src/editor/lineKindOverride");
  it("drops symbols with no letter and Fountain marks", () => {
    for (const text of [
      "---",
      "***",
      "...",
      "!BANG",
      "~la la",
      "= synopsis",
      "[[note",
      "/*",
    ])
      expect(cannotBeName(text)).toBe(true);
  });
  it("keeps names, forced cues and what is still being typed", () => {
    for (const text of [
      "",
      "BOB",
      "@---",
      "2",
      "2ND COP",
      "(",
      "--BOB",
      "MRS. O'NEIL",
    ])
      expect(cannotBeName(text)).toBe(false);
  });
});
