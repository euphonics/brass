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
import type { App, CachedMetadata, TFile as File } from "obsidian";

vi.mock("obsidian", () => ({
  TFile: class {
    constructor(public path: string) {}
  },
}));

const { TFile } = await import("obsidian");
const { NoteChanges } = await import("../src/projects/noteChanges");
const { forgetLinkedNotes, noteByProperty } =
  await import("../src/projects/relatedNotes");

const note = (
  frontmatter: Record<string, unknown> = {},
  links: [string, string][] = [],
  tags: string[] = [],
): CachedMetadata =>
  ({
    frontmatter,
    frontmatterLinks: links.map(([key, link]) => ({ key, link })),
    tags: tags.map((tag) => ({ tag })),
  }) as unknown as CachedMetadata;

describe("which saves matter (#376)", () => {
  const none = { project: false, tags: false };

  it("ignores a save that only changes other things", () => {
    const changes = new NoteChanges();
    changes.remember("a.md", note({ screenplay: true, title: "One" }));
    expect(
      changes.changed("a.md", note({ screenplay: true, title: "Two" })),
    ).toEqual(none);
    // A link in another property, and a tag used twice.
    changes.changed("b.md", note({}, [["related", "X"]], ["#x"]));
    expect(
      changes.changed("b.md", note({}, [["related", "Y"]], ["#x", "#x"])),
    ).toEqual(none);
  });

  it.each([
    ["a script", note({ screenplay: true })],
    ["a type", note({ brass: "boneyard" })],
    ["an older type", note({ firstdraft: "character" })],
    ["an outline link", note({}, [["outline", "Plan"]])],
    ["a boneyard link", note({}, [["boneyard", "Bones"]])],
    ["a part", note({}, [["parts.0", "One"]])],
    ["parts as text", note({ parts: ["One"] })],
    ["its project", note({ "screenplay-project": "Film" })],
  ])("notices %s added and removed", (_, changed) => {
    const changes = new NoteChanges();
    changes.remember("a.md", note());
    expect(changes.changed("a.md", changed).project).toBe(true);
    expect(changes.changed("a.md", changed)).toEqual(none);
    expect(changes.changed("a.md", note()).project).toBe(true);
  });

  it("notices tags, in the text and in properties", () => {
    const changes = new NoteChanges();
    changes.remember("a.md", note());
    expect(changes.changed("a.md", note({}, [], ["#Character"]))).toEqual({
      project: false,
      tags: true,
    });
    expect(changes.changed("a.md", note({ tags: ["Research"] })).tags).toBe(
      true,
    );
  });

  it("notices a note's own tab emoji (#404)", () => {
    const changes = new NoteChanges();
    changes.remember("a.md", note());
    expect(changes.changed("a.md", note({ brass_emoji: "👻" }))).toEqual({
      project: false,
      tags: true,
    });
    expect(changes.changed("a.md", note({ brass_emoji: "👻" }))).toEqual(none);
  });

  it("takes a note it hasn't seen as changed, once", () => {
    const changes = new NoteChanges();
    // Not read by Obsidian yet: nothing to remember.
    changes.remember("a.md", null);
    expect(changes.changed("a.md", note())).toEqual({
      project: true,
      tags: true,
    });
    expect(changes.changed("a.md", note())).toEqual(none);
    // Opening it later doesn't replace what's known.
    changes.remember("a.md", note({ screenplay: true }));
    expect(changes.changed("a.md", note())).toEqual(none);
    changes.clear();
    expect(changes.changed("a.md", note()).project).toBe(true);
  });
});

describe("notes that name a note (#376)", () => {
  it("goes through the vault's links once, until told to forget", () => {
    const Made = TFile as unknown as new (path: string) => File;
    const files = new Map(
      ["Plan.md", "Night.md", "Notes.md"].map((path) => [path, new Made(path)]),
    );
    const caches = new Map([
      ["Night.md", note({}, [["outline", "Plan.md"]])],
      ["Notes.md", note({}, [["related", "Plan.md"]])],
    ]);
    const lookup = vi.fn(() => ({ keys: () => caches.keys() }));
    const app = {
      vault: {
        getAbstractFileByPath: (path: string) => files.get(path) ?? null,
      },
      metadataCache: {
        getBacklinksForFile: lookup,
        getFileCache: (file: File) => caches.get(file.path) ?? null,
        getFirstLinkpathDest: (link: string) => files.get(link) ?? null,
      },
    } as unknown as App;
    const plan = files.get("Plan.md");
    if (!plan) throw new Error("missing note");
    const named = (key: "outline" | "boneyard", accept = true) =>
      noteByProperty(app, plan, key, () => accept)?.path ?? null;

    expect(named("outline")).toBe("Night.md");
    expect(named("boneyard")).toBeNull();
    // Whether a note counts is asked each time, not remembered.
    expect(named("outline", false)).toBeNull();
    expect(lookup).toHaveBeenCalledTimes(1);

    caches.set("Night.md", note());
    forgetLinkedNotes(app);
    expect(named("outline")).toBeNull();
    expect(lookup).toHaveBeenCalledTimes(2);
  });
});
