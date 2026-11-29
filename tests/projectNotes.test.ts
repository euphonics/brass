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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App, TFile as File, TFolder as Folder } from "obsidian";

vi.mock("obsidian", () => {
  class TFile {
    parent: unknown = null;
    stat = { mtime: 0 };
    constructor(public path: string) {}
    get name(): string {
      return this.path.split("/").pop() ?? "";
    }
    get extension(): string {
      return this.name.split(".").pop() ?? "";
    }
    get basename(): string {
      return this.name.replace(/\.[^.]+$/u, "");
    }
  }
  class TFolder {
    parent: unknown = null;
    children: unknown[] = [];
    constructor(public path: string) {}
    isRoot(): boolean {
      return this.path === "/";
    }
  }
  return {
    TFile,
    TFolder,
    getAllTags: (cache: { tags?: string[] }) => cache.tags ?? [],
    getFrontMatterInfo: () => ({ exists: false }),
    parseYaml: () => null,
  };
});

const { TFile, TFolder } = await import("obsidian");
const { groupNotes, groupFolderPath, parseNoteGroups, DEFAULT_NOTE_GROUPS } =
  await import("../src/projects/noteGroups");
const {
  CurrentProject,
  isInFolder,
  mainScript,
  projectChoices,
  projectFolderOf,
  projectNotes,
} = await import("../src/projects/currentProject");

describe("project note groups (#371)", () => {
  it("starts with Character and Research", () => {
    expect(parseNoteGroups(DEFAULT_NOTE_GROUPS)).toEqual({
      groups: [
        { name: "Character", tags: ["Character"], folders: [] },
        { name: "Research", tags: ["Research"], folders: [] },
      ],
      problem: null,
    });
  });

  it("reads several tags and folders on a line", () => {
    expect(
      parseNoteGroups("\nPlaces: #Location, Sets/, /World/Maps\n").groups,
    ).toEqual([
      { name: "Places", tags: ["Location"], folders: ["Sets", "/World/Maps"] },
    ]);
  });

  it.each(["Places", "Places:", ": #x", "A: #", "A: /", "A: #x\na: #y"])(
    "says what's wrong with %j",
    (text) => {
      expect(parseNoteGroups(text).problem).not.toBeNull();
    },
  );

  it("starts folders from the project, or the vault with a /", () => {
    expect(groupFolderPath("Sets", "Films/Night")).toBe("Films/Night/Sets");
    expect(groupFolderPath("/World", "Films/Night")).toBe("World");
  });

  it("sorts notes by role, tag and folder; the rest are other notes", () => {
    const note = (
      path: string,
      tags: string[] = [],
      role: "script" | "outline" | "boneyard" | null = null,
    ) => ({ path, name: path.split("/").pop() ?? "", role, tags });
    const { main, groups, other } = groupNotes(
      [
        note("P/Bones", ["#Research"], "boneyard"),
        note("P/Script", [], "script"),
        note("P/Outline", [], "outline"),
        note("P/Zed", ["#character/lead"]),
        note("P/Amy", ["#Character"]),
        note("P/Both", ["#Character", "#research"]),
        note("P/Sets/Barn"),
        note("P/Setsy/Not here"),
        note("P/Cast", ["#Characters"]),
      ],
      parseNoteGroups(`${DEFAULT_NOTE_GROUPS}\nPlaces: sets/`).groups,
      "P",
    );
    const names = (notes: { name: string }[]): string[] =>
      notes.map(({ name }) => name);
    expect(names(main)).toEqual(["Script", "Outline", "Bones"]);
    expect(groups.map(({ notes }) => names(notes))).toEqual([
      ["Amy", "Both", "Zed"],
      ["Both"],
      ["Barn"],
    ]);
    expect(names(other)).toEqual(["Cast", "Not here"]);
  });
});

interface Cache {
  tags?: string[];
  frontmatter?: Record<string, unknown>;
  frontmatterLinks?: { key: string; link: string }[];
}

describe("the current project (#371)", () => {
  let files: Map<string, File>;
  let folders: Map<string, Folder>;
  let caches: Map<string, Cache>;
  let stored: Map<string, unknown>;
  let app: App;

  const folder = (path: string): Folder => {
    const known = folders.get(path);
    if (known) return known;
    const Made = TFolder as unknown as new (path: string) => Folder;
    const made = new Made(path);
    folders.set(path, made);
    if (path !== "/") {
      const parent = folder(path.split("/").slice(0, -1).join("/") || "/");
      made.parent = parent;
      parent.children.push(made);
    }
    return made;
  };
  const add = (path: string, cache: Cache = {}): File => {
    const Made = TFile as unknown as new (path: string) => File;
    const made = new Made(path);
    const parent = folder(path.split("/").slice(0, -1).join("/") || "/");
    made.parent = parent;
    parent.children.push(made);
    files.set(path, made);
    caches.set(path, cache);
    return made;
  };
  const links = (key: string, link: string): Cache => ({
    frontmatterLinks: [{ key, link }],
  });
  const tests = {
    isProject: (file: File) => file.basename === "Project",
    isScript: (file: File) => file.extension === "fountain",
  };

  beforeEach(() => {
    files = new Map();
    folders = new Map();
    caches = new Map();
    stored = new Map();
    app = {
      loadLocalStorage: (key: string) => stored.get(key) ?? null,
      saveLocalStorage: (key: string, value: unknown) => {
        if (value === null) stored.delete(key);
        else stored.set(key, value);
      },
      vault: {
        getAbstractFileByPath: (path: string) =>
          files.get(path) ?? folders.get(path) ?? null,
      },
      metadataCache: {
        getFileCache: (file: File) => caches.get(file.path) ?? null,
        getFirstLinkpathDest: (link: string) => files.get(link) ?? null,
        getBacklinksForFile: (file: File) => ({
          keys: () =>
            [...caches.entries()]
              .filter(([, cache]) =>
                cache.frontmatterLinks?.some(({ link }) => link === file.path),
              )
              .map(([path]) => path),
        }),
      },
    } as unknown as App;
  });

  it("finds the project of scripts, notes in subfolders and linked notes", () => {
    const script = add("Films/Night/Night.fountain", {
      frontmatterLinks: [
        { key: "outline", link: "Plans/Outline.md" },
        { key: "boneyard", link: "Plans/Bones.md" },
      ],
    });
    const character = add("Films/Night/People/Leads/Amy.md");
    const outline = add("Plans/Outline.md");
    const bones = add("Plans/Bones.md");
    const diary = add("Diary/Today.md");
    const of = (file: File) => projectFolderOf(app, file, tests)?.path ?? null;
    expect([script, character, outline, bones].map(of)).toEqual(
      Array(4).fill("Films/Night"),
    );
    expect(of(diary)).toBeNull();
  });

  it("prefers a project note further up, and never the whole vault", () => {
    add("Show/Project.md");
    const episode = add("Show/One/One.fountain");
    const loose = add("Loose.fountain");
    expect(projectFolderOf(app, episode, tests)?.path).toBe("Show");
    expect(projectFolderOf(app, loose, tests)).toBeNull();
  });

  it("lists the notes, with roles, linked notes and vault folders", () => {
    add("P/Night.fountain", links("outline", "Plans/Outline.md"));
    add("Plans/Outline.md", links("boneyard", "Plans/Bones.md"));
    add("Plans/Bones.md");
    add("Plans/Unrelated.md");
    add("P/Amy.md", { frontmatter: { brass: "character" } });
    add("P/cover.png");
    add("World/Map.md");
    const { groups } = parseNoteGroups("World: /World");
    expect(
      projectNotes(app, folder("P"), groups, tests).map(
        ({ path, role, tags }) => [path, role, tags],
      ),
    ).toEqual([
      ["P/Night.fountain", "script", []],
      ["P/Amy.md", null, ["#Character"]],
      ["Plans/Outline.md", "outline", []],
      ["Plans/Bones.md", "boneyard", []],
      ["World/Map.md", null, []],
    ]);
  });

  it("remembers the set project, follows a rename, and can be cleared", () => {
    add("Films/Night/Night.fountain");
    const project = new CurrentProject(app);
    expect(project.folder).toBeNull();
    project.set(folder("Films/Night"));
    expect(project.folder?.path).toBe("Films/Night");
    folder("Movies/Night");
    project.renamed("Film", "Wrong");
    project.renamed("Films", "Movies");
    expect(project.folder?.path).toBe("Movies/Night");
    expect(project.recent.map(({ path }) => path)).toEqual(["Movies/Night"]);
    project.set(folder("Movies/Day"));
    project.set(folder("/"));
    expect(project.folder?.path).toBe("Movies/Day");
    project.set(null);
    expect(project.folder).toBeNull();
    expect(project.recent.map(({ path }) => path)).toEqual([
      "Movies/Day",
      "Movies/Night",
    ]);
    folders.delete("Movies/Day");
    expect(project.recent.map(({ path }) => path)).toEqual(["Movies/Night"]);
  });

  it("offers projects without looking through the vault", () => {
    add("Films/Night/Night.fountain");
    const open = add("Films/Night/People/Amy.md");
    const other = add("Films/Day/Day.fountain");
    add("Hidden/Never offered.fountain");
    const diary = add("Diary.md");
    const choices = (file: File | null): string[] =>
      projectChoices(app, file, [other], [folder("Old")], tests).map(
        ({ path }) => path,
      );
    expect(choices(open)).toEqual([
      "Films/Night",
      "Films/Day",
      "Old",
      "Films/Night/People",
      "Films",
    ]);
    expect(choices(diary)).toEqual(["Films/Day", "Old"]);
  });

  it("shows the last open script, or else the newest one", () => {
    const old = add("P/Old.fountain");
    const recent = add("P/New.fountain");
    recent.stat.mtime = 5;
    const home = folder("P");
    expect(mainScript(app, home, null, tests)).toBe(recent);
    expect(mainScript(app, home, "P/Old.fountain", tests)).toBe(old);
    expect(mainScript(app, home, "Other/Film.fountain", tests)).toBe(recent);
    expect(mainScript(app, folder("Empty"), null, tests)).toBeNull();
  });

  it("takes a boneyard in screenplay format for a boneyard (#372)", () => {
    const script = add(
      "P/Night.fountain",
      links("boneyard", "P/Bones.fountain"),
    );
    const bones = add(
      "P/Bones.fountain",
      links("boneyard", "P/Bones.fountain"),
    );
    // A note that names itself isn't a boneyard for that.
    add("P/Own.fountain", links("boneyard", "P/Own.fountain"));
    bones.stat.mtime = 9;
    script.stat.mtime = 5;
    expect(
      projectNotes(app, folder("P"), [], tests).map(({ name, role }) => [
        name,
        role,
      ]),
    ).toEqual([
      ["Night", "script"],
      ["Bones", "boneyard"],
      ["Own", "script"],
    ]);
    expect(mainScript(app, folder("P"), null, tests)).toBe(script);
    expect(mainScript(app, folder("P"), bones.path, tests)).toBe(script);
  });

  it("goes by what a note says it is, then by links (#374)", () => {
    const script = add(
      "P/Night.fountain",
      links("boneyard", "P/Really an outline.md"),
    );
    const bones = add("P/Bones.fountain", {
      frontmatter: { brass: "Boneyard" },
    });
    add("P/Plan.md", { frontmatter: { brass: "outline" } });
    add("P/Really an outline.md", { frontmatter: { brass: "outline" } });
    add("P/Amy.md", { frontmatter: { brass: "character" } });
    bones.stat.mtime = 9;
    expect(
      projectNotes(app, folder("P"), [], tests).map(({ name, role }) => [
        name,
        role,
      ]),
    ).toEqual([
      ["Night", "script"],
      ["Bones", "boneyard"],
      ["Plan", "outline"],
      ["Really an outline", "outline"],
      ["Amy", null],
    ]);
    expect(mainScript(app, folder("P"), null, tests)).toBe(script);
    expect(mainScript(app, folder("P"), bones.path, tests)).toBe(script);
  });

  it("doesn't take a folder with a similar name for the project", () => {
    expect(isInFolder("Night/a.md", folder("Night"))).toBe(true);
    expect(isInFolder("Night 2/a.md", folder("Night"))).toBe(false);
  });
});
