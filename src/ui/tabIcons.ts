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
import { noteType } from "../characters/catalogue";
import { noteByProperty, scriptByOutline } from "../projects/relatedNotes";

/*
 * Tab icons (#364): a script's tab shows 🎞️, its outline's 📄 and its
 * boneyard's 🦴, so the note is easy to spot when tab names are cut off.
 * The icon is drawn by CSS from an attribute on the tab's title, so the
 * note's name and Obsidian's own title are never changed. Worked out only
 * for open tabs, when tabs or properties change, never while typing.
 */

export type TabRole = "script" | "outline" | "boneyard";

export const TAB_ICONS: Record<TabRole, string> = {
  script: "🎞️",
  outline: "📄",
  boneyard: "🦴",
};

const ATTRIBUTE = "data-brass-tab-icon";

/**
 * The role a note plays, given what's known about it. A boneyard in
 * screenplay format is still a boneyard (#372); otherwise a script wins.
 */
export function tabRole(facts: {
  script: boolean;
  outline: boolean;
  boneyard: boolean;
}): TabRole | null {
  if (facts.script) return facts.boneyard ? "boneyard" : "script";
  if (facts.outline) return "outline";
  if (facts.boneyard) return "boneyard";
  return null;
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
      const role = on && file ? this.role(file) : null;
      if (role === null) el.removeAttribute(ATTRIBUTE);
      else el.setAttribute(ATTRIBUTE, TAB_ICONS[role]);
    });
  }

  private role(file: TFile): TabRole | null {
    const { plugin } = this;
    // What the note says it is (#374), or else what links to it say.
    const type = noteType(
      plugin.app.metadataCache.getFileCache(file)?.frontmatter,
    );
    if (type !== null) return type;
    const script = plugin.isScreenplayFile(file);
    const isScript = (other: TFile) => plugin.isScreenplayFile(other);
    return tabRole({
      script,
      outline: !script && scriptByOutline(plugin.app, file, isScript) !== null,
      // A script or an outline (#300) names its boneyard note.
      boneyard:
        noteByProperty(
          plugin.app,
          file,
          "boneyard",
          (source) => source !== file,
        ) !== null,
    });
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
