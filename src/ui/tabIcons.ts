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
import {
  noteType,
  pageKind,
  saysCharacter,
  type NoteType,
} from "../characters/catalogue";
import { inCharacterFolder } from "../projects/characterFolders";

/*
 * Tab icons (#364): a script's tab shows 🎞️, an outline's 📄, a
 * boneyard's 🦴 and a character's 🧍 (#392), so the note is easy to spot
 * when tab names are cut off. The writer can pick each kind's emoji in
 * settings, and any note can pick its own with the brass_emoji property
 * (#404).
 * The icon is drawn by CSS from an attribute on the tab's title, so the
 * note's name and Obsidian's own title are never changed.
 *
 * Speed (#376): this runs for every open tab each time any note's
 * properties are read again, so it may only look at the note's own
 * properties, and compare its path with the character folders the writer
 * set. Never look for the notes that link to it: Obsidian goes through
 * every link in the vault for that.
 */

export type TabRole = "script" | "outline" | "boneyard" | "character";

export const TAB_ICONS: Record<TabRole, string> = {
  script: "🎞️",
  outline: "📄",
  boneyard: "🦴",
  character: "🧍",
};

/** The property that gives one note its own tab emoji (#404). */
export const EMOJI_KEY = "brass_emoji";

/** The setting that holds each kind's emoji. */
export const TAB_ICON_SETTINGS = {
  script: "tabIconScript",
  outline: "tabIconOutline",
  boneyard: "tabIconBoneyard",
  character: "tabIconCharacter",
} as const satisfies Record<TabRole, string>;

export type TabIconSettings = Record<
  (typeof TAB_ICON_SETTINGS)[TabRole],
  string
>;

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
 * settings (the default when that box is empty), or null for none.
 */
export function tabEmoji(
  properties: Record<string, unknown> | undefined,
  role: TabRole | null,
  settings: TabIconSettings,
): string | null {
  const own = ownEmoji(properties);
  if (own !== null) return own;
  if (role === null) return null;
  return settings[TAB_ICON_SETTINGS[role]].trim() || TAB_ICONS[role];
}

const ATTRIBUTE = "data-brass-tab-icon";

/**
 * A note's role, from its own properties: what it says it is in its `brass`
 * property (#374), even in screenplay format, or else a script if it's a
 * screenplay, or else a character by its tags. Only a note that says
 * nothing goes by its folder: a character in a character folder (#392).
 */
export function tabRole(
  properties: Record<string, unknown> | undefined,
  isScript: boolean,
  inFolder: boolean,
): TabRole | null {
  const type: NoteType | null = noteType(properties);
  if (type !== null) return type;
  const kind = pageKind(properties) ?? "";
  if (kind !== "" && saysCharacter(properties)) return "character";
  if (isScript) return "script";
  return saysCharacter(properties) || (kind === "" && inFolder)
    ? "character"
    : null;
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
