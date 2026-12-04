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

import { ItemView, setIcon } from "obsidian";
import type { App, IconName, ViewStateResult, WorkspaceLeaf } from "obsidian";
import type BrassPlugin from "../main";
import { BRASS_ICON } from "./brassIcon";
import { filterPanel } from "./panelSearch";

export const BRASS_PANEL_VIEW_TYPE = "brass-panel";

/** The panel's tabs, in the order they show. */
export const PANEL_TABS = [
  "project",
  "threads",
  "placeholders",
  "shown",
] as const;
export type PanelTabName = (typeof PANEL_TABS)[number];

const TAB_INFO: Record<PanelTabName, { label: string; icon: string }> = {
  project: { label: "Project notes", icon: "folder-open" },
  threads: { label: "Threads", icon: "spool" },
  placeholders: { label: "Placeholders", icon: "dollar-sign" },
  shown: { label: "Show and hide", icon: "eye" },
};

/**
 * One tab of the Brass panel: draws into its own `contentEl`, which the
 * panel shows while the tab is picked.
 */
export abstract class PanelTab {
  readonly contentEl: HTMLElement;

  constructor(
    protected readonly panel: BrassPanelView,
    protected readonly plugin: BrassPlugin,
  ) {
    this.contentEl = createDiv({ cls: "brass-panel-tab" });
  }

  get app(): App {
    return this.panel.app;
  }

  get leaf(): WorkspaceLeaf {
    return this.panel.leaf;
  }

  /** Called once, when the tab is first shown. */
  onOpen(): void {
    this.refresh();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  /** Draw again. `listChanged` false: only the open note may be new. */
  abstract refresh(listChanged?: boolean): void;
}

/**
 * The Brass panel (#414): one sidebar view with the Brass logo, and a tab
 * for each of Brass's panels (Project notes, Threads, Placeholders) and for
 * what shows in each mode (#407). Only the picked tab draws; the others
 * draw when they're picked next, so a hidden tab costs nothing.
 */
export class BrassPanelView extends ItemView {
  private picked: PanelTabName = "project";
  private readonly tabs = new Map<PanelTabName, PanelTab>();
  /** Tabs whose content changed while hidden, and how much. */
  private readonly stale = new Map<PanelTabName, boolean>();
  private bar: HTMLElement | null = null;
  private body: HTMLElement | null = null;
  /** The search box (#417), and what's typed in it for each tab. */
  private search: HTMLElement | null = null;
  private input: HTMLInputElement | null = null;
  private none: HTMLElement | null = null;
  private readonly queries = new Map<PanelTabName, string>();
  /** Narrow a tab again each time it draws its list anew. */
  private readonly watchers = new Map<PanelTabName, MutationObserver>();

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: BrassPlugin,
    private readonly makeTab: (
      name: PanelTabName,
      panel: BrassPanelView,
    ) => PanelTab,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return BRASS_PANEL_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Brass";
  }

  getIcon(): IconName {
    return BRASS_ICON;
  }

  getState(): Record<string, unknown> {
    return { ...super.getState(), tab: this.picked };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const tab = (state as { tab?: unknown } | null)?.tab;
    if (
      typeof tab === "string" &&
      (PANEL_TABS as readonly string[]).includes(tab)
    )
      this.pick(tab as PanelTabName);
    await super.setState(state, result);
  }

  /** The tabs shown now: Threads only while threads are on. */
  private available(): PanelTabName[] {
    return PANEL_TABS.filter(
      (name) => name !== "threads" || this.plugin.settings.threadsEnabled,
    );
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("brass-panel");
    this.bar = this.contentEl.createDiv({ cls: "brass-panel-bar" });
    this.drawSearch();
    this.body = this.contentEl.createDiv({ cls: "brass-panel-body" });
    this.none = this.body.createDiv({
      cls: "brass-threads-empty brass-panel-none is-hidden",
      text: "Nothing matches.",
    });
    this.drawBar();
    this.pick(this.picked);
  }

  async onClose(): Promise<void> {
    for (const watcher of this.watchers.values()) watcher.disconnect();
    this.watchers.clear();
    for (const tab of this.tabs.values()) tab.onClose();
    this.tabs.clear();
    this.contentEl.empty();
  }

  /** Draw the row of tab buttons again (after Threads is turned on or off). */
  drawBar(): void {
    const bar = this.bar;
    if (bar === null) return;
    bar.empty();
    const names = this.available();
    if (!names.includes(this.picked)) this.picked = names[0] ?? "project";
    for (const name of names) {
      const { label, icon } = TAB_INFO[name];
      const button = bar.createEl("button", {
        cls: "clickable-icon brass-panel-button",
        attr: { "aria-label": label, "data-tab": name },
      });
      setIcon(button, icon);
      const on = name === this.picked;
      button.toggleClass("is-active", on);
      button.setAttribute("aria-pressed", String(on));
      button.addEventListener("click", () => {
        this.pick(name);
        this.app.workspace.requestSaveLayout();
      });
    }
  }

  /** The search box under the tab buttons, for the lists (#417). */
  private drawSearch(): void {
    const search = this.contentEl.createDiv({
      cls: "search-input-container brass-panel-search",
    });
    const input = search.createEl("input", {
      type: "search",
      attr: {
        placeholder: "Search...",
        spellcheck: "false",
        enterkeyhint: "search",
      },
    });
    const clear = search.createDiv({
      cls: "search-input-clear-button",
      attr: { "aria-label": "Clear search" },
    });
    input.addEventListener("input", () => {
      this.queries.set(this.picked, input.value);
      this.applySearch();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && input.value !== "") {
        event.preventDefault();
        input.value = "";
        this.queries.set(this.picked, "");
        this.applySearch();
      }
    });
    clear.addEventListener("click", () => {
      input.value = "";
      this.queries.set(this.picked, "");
      this.applySearch();
      input.focus();
    });
    this.search = search;
    this.input = input;
  }

  /** Narrow the tab showing to what's typed for it. */
  private applySearch(): void {
    const tab = this.tabs.get(this.picked);
    const query = this.queries.get(this.picked) ?? "";
    this.search?.toggleClass("is-hidden", this.picked === "shown");
    if (this.input !== null && this.input.value !== query)
      this.input.value = query;
    const shown = tab ? filterPanel(tab.contentEl, query) : null;
    this.none?.toggleClass(
      "is-hidden",
      query.trim() === "" || shown === null || shown > 0,
    );
  }

  /** The tab now showing. */
  get current(): PanelTabName {
    return this.picked;
  }

  /** Show tab `name`, drawing it if it's new or changed while hidden. */
  pick(name: PanelTabName): PanelTab | null {
    if (!this.available().includes(name)) return null;
    this.picked = name;
    for (const button of this.bar?.querySelectorAll("button") ?? []) {
      const on = button.getAttribute("data-tab") === name;
      button.toggleClass("is-active", on);
      button.setAttribute("aria-pressed", String(on));
    }
    const body = this.body;
    if (body === null) return null;
    let tab = this.tabs.get(name);
    const fresh = tab === undefined;
    if (tab === undefined) {
      tab = this.makeTab(name, this);
      this.tabs.set(name, tab);
      body.appendChild(tab.contentEl);
      // Threads and Placeholders draw a moment later: narrow when they do.
      const watcher = new MutationObserver(() => {
        if (this.picked === name) this.applySearch();
      });
      watcher.observe(tab.contentEl, { childList: true });
      this.watchers.set(name, watcher);
    }
    for (const [other, shown] of this.tabs)
      shown.contentEl.toggleClass("is-hidden", other !== name);
    if (fresh) {
      this.stale.delete(name);
      tab.onOpen();
    } else if (this.stale.has(name)) {
      const listChanged = this.stale.get(name) ?? true;
      this.stale.delete(name);
      tab.refresh(listChanged);
    }
    this.applySearch();
    return tab;
  }

  /** The tab `name` if it has been drawn. */
  tab(name: PanelTabName): PanelTab | null {
    return this.tabs.get(name) ?? null;
  }

  /**
   * Something tab `name` shows changed: draw it now if it's showing, or
   * when it's picked next.
   */
  refresh(name: PanelTabName, listChanged = true): void {
    const tab = this.tabs.get(name);
    if (tab === undefined) return;
    if (name === this.picked) tab.refresh(listChanged);
    else this.stale.set(name, (this.stale.get(name) ?? false) || listChanged);
  }
}
