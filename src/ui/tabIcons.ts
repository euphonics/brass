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

import { FileView, type TFile, type WorkspaceLeaf } from "obsidian";
import type BrassPlugin from "../main";
import { pageKind } from "../characters/catalogue";
import {
  PRESET_NOTE_TYPES,
  noteTypeOf,
  type NoteTypeDef,
} from "../characters/noteTypes";
import { inCharacterFolder } from "../projects/characterFolders";

/*
 * Tab icons (#364): a script's tab shows 🎞️, and each note type its
 * emoji (#425): an outline's 📄, a boneyard's 🦴, a character's 🧍 (#392),
 * so the note is easy to spot when tab names are cut off. The writer can
 * pick each type's emoji in settings, and any note can pick its own with
 * the brass_emoji property (#404).
 * The icon is drawn by CSS from an attribute on the tab's title, so the
 * note's name and Obsidian's own title are never changed.
 *
 * Speed (#376): this runs for every open tab each time any note's
 * properties are read again, so it may only look at the note's own
 * properties, and compare its path with the character folders the writer
 * set. Never look for the notes that link to it: Obsidian goes through
 * every link in the vault for that.
 */

/** "script", or a note type's id (#425): character, outline, research… */
export type TabRole = string;

export const TAB_ICONS = {
  script: "🎞️",
  outline: "📄",
  boneyard: "🦴",
  character: "🧍",
} as const;

/** The property that gives one note its own tab emoji (#404). */
export const EMOJI_KEY = "brass_emoji";

/** The setting that holds the script's emoji; types keep their own. */
export const TAB_ICON_SETTINGS = {
  script: "tabIconScript",
} as const;

export interface TabIconSettings {
  tabIconScript: string;
  noteTypes: readonly NoteTypeDef[];
}

/** A note's own emoji, from its brass_emoji property, or null. */
export function ownEmoji(
  properties: Record<string, unknown> | undefined,
): string | null {
  const value: unknown = properties?.[EMOJI_KEY];
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

/**
 * The emoji a note's tab shows: its own, or else its kind's from the
 * settings (a script's default when that box is empty; a type with no emoji
 * shows none), or null for none.
 */
export function tabEmoji(
  properties: Record<string, unknown> | undefined,
  role: TabRole | null,
  settings: TabIconSettings,
): string | null {
  const own = ownEmoji(properties);
  if (own !== null) return own;
  if (role === null) return null;
  if (role === "script")
    return settings.tabIconScript.trim() || TAB_ICONS.script;
  const type = settings.noteTypes.find((item) => item.id === role);
  return type?.emoji.trim() || null;
}

const ATTRIBUTE = "data-brass-tab-icon";

/**
 * A note's role, from its own properties: the type its `brass` property
 * says (#374), even in screenplay format, or else a script if it's a
 * screenplay, or else a type by its tags (#425). Only a note that says
 * nothing goes by its folder: a character in a character folder (#392).
 */
export function tabRole(
  properties: Record<string, unknown> | undefined,
  isScript: boolean,
  inFolder: boolean,
  types: readonly NoteTypeDef[] = PRESET_NOTE_TYPES,
): TabRole | null {
  const kind = pageKind(properties);
  const said = typeof kind === "string" ? kind.trim() : "";
  if (said !== "") {
    const type = noteTypeOf(properties, types);
    if (type !== null) return type;
    return isScript ? "script" : null;
  }
  if (isScript) return "script";
  return noteTypeOf(properties, types) ?? (inFolder ? "character" : null);
}

export class TabIcons {
  private scheduled = false;

  constructor(private readonly plugin: BrassPlugin) {}

  /** Look again at every open tab, once, a moment from now. */
  refresh(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    window.setTimeout(() => {
      this.scheduled = false;
      this.apply();
    }, 50);
  }

  /** Take every icon away (the plugin is unloading). */
  clear(): void {
    this.plugin.app.workspace.iterateAllLeaves((leaf) => {
      header(leaf)?.removeAttribute(ATTRIBUTE);
    });
  }

  private apply(): void {
    const { plugin } = this;
    const on = plugin.settings.tabIcons;
    plugin.app.workspace.iterateAllLeaves((leaf) => {
      const el = header(leaf);
      if (!el) return;
      const file = leaf.view instanceof FileView ? leaf.view.file : null;
      const emoji = on && file ? this.emoji(file) : null;
      if (emoji === null) el.removeAttribute(ATTRIBUTE);
      else el.setAttribute(ATTRIBUTE, emoji);
    });
  }

  /** The emoji for a note's tab (and its row in Project notes), or null. */
  emoji(file: TFile, role: TabRole | null = this.role(file)): string | null {
    const { plugin } = this;
    return tabEmoji(
      plugin.app.metadataCache.getFileCache(file)?.frontmatter,
      role,
      plugin.settings,
    );
  }

  role(file: TFile): TabRole | null {
    const { plugin } = this;
    return tabRole(
      plugin.app.metadataCache.getFileCache(file)?.frontmatter,
      plugin.isScreenplayFile(file),
      inCharacterFolder(file.path, plugin.settings.characterFolders),
      plugin.settings.noteTypes,
    );
  }
}

/**
 * The title in the tab's header (the header is Obsidian's own, not in its
 * public API). The attribute goes on the title itself: CSS `attr()` reads
 * from the element that draws the icon.
 */
function header(leaf: WorkspaceLeaf): HTMLElement | null {
  const el = (leaf as unknown as { tabHeaderEl?: unknown }).tabHeaderEl;
  if (!(el instanceof HTMLElement)) return null;
  return el.querySelector<HTMLElement>(".workspace-tab-header-inner-title");
}
