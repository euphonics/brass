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

import { ItemView, Menu, setIcon } from "obsidian";
import type { IconName, TFile, TFolder, WorkspaceLeaf } from "obsidian";
import type BrassPlugin from "../main";
import { MAX_PROJECT_NOTES, projectNotes } from "../projects/currentProject";
import {
  groupNotes,
  parseNoteGroups,
  parseTags,
  type NoteGroup,
  type ProjectNote,
} from "../projects/noteGroups";

export const PROJECT_NOTES_VIEW_TYPE = "brass-project-notes";

type Note = ProjectNote & { file: TFile };

/** What to do to get a note into an empty group. */
function emptyHint({ tags, folders }: NoteGroup): string {
  return tags.length > 0
    ? `Tag a note #${tags[0] ?? ""} to list it here.`
    : `Put a note in the folder ${folders[0] ?? ""} to list it here.`;
}

/**
 * The Project notes sidebar (#371): the project's script, outline and
 * boneyard, then its other notes in groups made from tags or folders.
 * Shows the set project, or else the open note's. Refreshed when the open
 * note, a note's properties or tags, or the folders change; never while
 * typing.
 */
export class ProjectNotesView extends ItemView {
  /** The groups shown open; they start closed (#388). */
  private readonly opened = new Set<string>();
  /** Opens or closes each group in the last drawing, by its key. */
  private groups = new Map<string, (open: boolean) => void>();
  private shown = "";
  /** Which project was listed last; null before the first time. */
  private listed: string | null = null;
  private rows: { path: string; row: HTMLElement }[] = [];

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: BrassPlugin,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return PROJECT_NOTES_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Project notes";
  }

  getIcon(): IconName {
    return "folder-open";
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass("brass-scenes", "brass-project-notes");
    this.refresh();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  /**
   * `listChanged` false (another note was opened): the notes are only
   * listed again when that note is in another project (#376).
   */
  refresh(listChanged = true): void {
    const { plugin } = this;
    const set = plugin.currentProject.folder;
    const folder = set ?? plugin.openProjectFolder();
    const listed = `${set !== null}\n${folder?.path ?? ""}`;
    if (!listChanged && listed === this.listed) {
      this.markOpen();
      return;
    }
    this.listed = listed;
    const { groups } = parseNoteGroups(plugin.settings.projectNoteGroups);
    const excluded = parseTags(plugin.settings.projectNoteExcludedTags);
    const notes =
      folder === null
        ? []
        : projectNotes(this.app, folder, groups, plugin.projectTests);
    const signature = JSON.stringify([
      folder?.path ?? null,
      set !== null,
      plugin.settings.characterFolders,
      groups,
      excluded,
      notes.map(({ path, role, tags }) => [path, role, tags]),
    ]);
    // Only redraw when something changed, so the list doesn't flicker.
    if (signature !== this.shown) {
      this.shown = signature;
      const scroll = this.contentEl.scrollTop;
      this.contentEl.empty();
      this.rows = [];
      this.groups.clear();
      this.renderHeader(folder, set !== null);
      if (folder !== null) this.renderNotes(folder, notes, groups, excluded);
      this.contentEl.scrollTop = scroll;
    }
    this.markOpen();
  }

  /** Highlight the open note. */
  private markOpen(): void {
    const open = this.plugin.openNotePath();
    for (const { path, row } of this.rows) {
      row.toggleClass("is-active", path === open);
      if (path === open) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
  }

  private renderHeader(folder: TFolder | null, isSet: boolean): void {
    const header = this.contentEl.createDiv({ cls: "brass-threads-header" });
    header.createDiv({
      cls: "brass-threads-title",
      text: folder === null ? "Project notes" : folder.name,
      attr: folder === null ? {} : { title: folder.path },
    });
    const buttons = header.createDiv({ cls: "brass-threads-buttons" });
    const button = (icon: string, label: string, run: () => void): void => {
      const el = buttons.createEl("button", { cls: "clickable-icon" });
      setIcon(el, icon);
      el.setAttribute("aria-label", label);
      el.addEventListener("click", run);
      if (icon === "pin") {
        el.toggleClass("is-active", isSet);
        el.setAttribute("aria-pressed", String(isSet));
      }
    };
    if (folder !== null)
      button(
        "pin",
        isSet
          ? "Clear current project, and follow the open note"
          : "Set as current project",
        () => this.plugin.setCurrentProject(isSet ? null : folder),
      );
    button("folder-search", "Set current project…", () =>
      this.plugin.pickCurrentProject(),
    );
    if (folder !== null)
      button("users", "Set character folder…", () =>
        this.plugin.pickCharacterFolder(folder),
      );
    if (folder !== null)
      button("chevrons-down-up", "Collapse or expand all", () => {
        const open = ![...this.groups.keys()].some((key) =>
          this.opened.has(key),
        );
        for (const set of this.groups.values()) set(open);
      });
    if (folder === null)
      this.contentEl.createDiv({
        cls: "brass-threads-empty",
        text: "Open a note from a screenplay's folder, or set the current project with the icon above. A script at the top of your vault has no folder to follow.",
      });
  }

  private renderNotes(
    folder: TFolder,
    notes: Note[],
    groups: NoteGroup[],
    excluded: string[],
  ): void {
    const list = this.contentEl.createDiv({ cls: "brass-outline" });
    const sorted = groupNotes(notes, groups, folder.path, excluded);
    for (const note of sorted.main) this.renderNote(list, note);
    for (const { group, notes: found } of sorted.groups)
      this.renderGroup(list, group.name, `group:${group.name}`, found, () =>
        emptyHint(group),
      );
    if (sorted.other.length)
      this.renderGroup(list, "Other notes", "other", sorted.other);
    if (notes.length >= MAX_PROJECT_NOTES)
      list.createDiv({
        cls: "brass-threads-empty",
        text: `This folder is very large: only its first ${MAX_PROJECT_NOTES} notes are listed.`,
      });
  }

  private renderGroup(
    list: HTMLElement,
    name: string,
    key: string,
    notes: Note[],
    hint?: () => string,
  ): void {
    const item = list.createDiv({ cls: "brass-threads-item" });
    const row = item.createDiv({
      cls: "brass-threads-self brass-project-group",
    });
    const chevron = row.createDiv({ cls: "brass-threads-chevron" });
    setIcon(chevron, "right-triangle");
    row.createSpan({ cls: "brass-threads-name", text: name });
    row.createSpan({ cls: "brass-threads-count", text: String(notes.length) });
    const children = item.createDiv({ cls: "brass-threads-children" });
    const set = (open: boolean): void => {
      item.toggleClass("is-collapsed", !open);
      row.setAttribute("aria-expanded", String(open));
      if (open) this.opened.add(key);
      else this.opened.delete(key);
    };
    set(this.opened.has(key));
    this.groups.set(key, set);
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.addEventListener("click", () => set(!this.opened.has(key)));
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        set(!this.opened.has(key));
      } else if (event.key === "ArrowRight") set(true);
      else if (event.key === "ArrowLeft") set(false);
    });
    for (const note of notes) this.renderNote(children, note);
    if (notes.length === 0 && hint)
      children.createDiv({ cls: "brass-project-hint", text: hint() });
  }

  private renderNote(container: HTMLElement, note: Note): void {
    const row = container.createDiv({
      cls: "brass-threads-self brass-project-note-row",
    });
    // The same icon as on its tab.
    const role = note.role ?? this.plugin.tabIcons.role(note.file);
    const emoji = this.plugin.tabIcons.emoji(
      note.file,
      role === "project" ? null : role,
    );
    const icon = emoji === null ? "" : `${emoji} `;
    row.createSpan({
      cls: "brass-threads-name",
      text: `${icon}${note.name}`,
    });
    row.title = note.path;
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    this.rows.push({ path: note.path, row });
    const open = (newTab: boolean): void =>
      void this.plugin.openNote(note.file, newTab);
    row.addEventListener("click", (event) =>
      open(event.ctrlKey || event.metaKey),
    );
    row.addEventListener("auxclick", (event) => {
      if (event.button === 1) open(true);
    });
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter") open(event.ctrlKey || event.metaKey);
    });
    // The same menu as in Obsidian's file list.
    row.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const menu = new Menu();
      menu.addItem((item) =>
        item
          .setTitle("Open in new tab")
          .setIcon("file-plus")
          .onClick(() => open(true)),
      );
      this.app.workspace.trigger(
        "file-menu",
        menu,
        note.file,
        PROJECT_NOTES_VIEW_TYPE,
        this.leaf,
      );
      menu.showAtMouseEvent(event);
    });
  }
}
