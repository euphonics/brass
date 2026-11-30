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

import {
  MarkdownView,
  Menu,
  Modal,
  Notice,
  SearchComponent,
  Setting,
  setIcon,
} from "obsidian";
import type BrassPlugin from "../main";
import {
  sceneFile,
  isFiltered,
  EMPTY_SCENE_FILTERS,
  createScene,
  editSynopsis,
  moveScene,
  type Scene,
  type Section,
  type SceneFile,
  type SceneFilters,
} from "../scenes/model";
import {
  loadSceneWorkspace,
  jumpToScene,
  applySceneChanges,
  readSceneRecovery,
  restoreLastSceneMove,
  type SceneWorkspace,
} from "../scenes/vault";
import {
  buildOutline,
  flattenOutline,
  isBelowHeadings,
  nextFold,
  pageLabel,
  type OutlineNode,
} from "../scenes/outline";
import type { PageMap } from "../screenplay/pageMap";
import type { SceneRecovery } from "../scenes/transactions";
import { parseSceneHeadingParts } from "../screenplay/indexer";

async function report(
  task: () => Promise<void>,
  refresh: () => void,
): Promise<void> {
  try {
    await task();
    refresh();
  } catch (error) {
    new Notice(
      error instanceof Error
        ? error.message
        : "Scene operation failed. Your recovery copy, if any, is preserved.",
      12000,
    );
    refresh();
  }
}
/**
 * A button. `disabled` is false, or why the button is off: true, or a reason.
 * A button with a reason stays tappable and shows the reason in a notice
 * (hover tooltips never show on a phone), and also as a tooltip on hover.
 */
function action(
  container: HTMLElement,
  label: string,
  run: () => void,
  disabled: boolean | string = false,
): HTMLButtonElement {
  const button = container.createEl("button", { text: label });
  if (typeof disabled === "string") {
    button.title = disabled;
    button.setAttribute("aria-disabled", "true");
    button.addClass("brass-button-off");
    button.addEventListener("click", () => new Notice(disabled));
    return button;
  }
  button.disabled = disabled;
  button.addEventListener("click", run);
  return button;
}

/** What the panel remembers while it's open. */
export interface ScenePanelState {
  filters: SceneFilters;
  /** Whether the search field is shown. */
  searchOpen: boolean;
  /** Whether the filters and buttons are shown. */
  toolsOpen: boolean;
  /** The keys of the closed rows (see OutlineNode). */
  collapsed: Set<string>;
  /** The keys of the open rows that only show headings (#387). */
  headingsOnly: Set<string>;
}

export function newScenePanelState(): ScenePanelState {
  return {
    filters: { ...EMPTY_SCENE_FILTERS },
    searchOpen: false,
    toolsOpen: false,
    collapsed: new Set(),
    headingsOnly: new Set(),
  };
}

/** The heading or scene `node` stands for, in `workspace`. */
function blockOf(
  workspace: SceneWorkspace,
  node: OutlineNode,
): Scene | Section | undefined {
  const file = workspace.files[node.file];
  return node.kind === "scene"
    ? file?.scenes[node.index]
    : node.kind === "heading"
      ? file?.sections[node.index]
      : undefined;
}

/** Whether the open note is the script, its project note or a part. */
function isOwnerOpen({ owner, files, activePath }: SceneWorkspace): boolean {
  return (
    owner.path === activePath || files.some((file) => file.path === activePath)
  );
}

/**
 * Everything the panel shows, apart from which row the cursor is in. When
 * it hasn't changed, the panel keeps its elements and only moves the
 * highlight, instead of rebuilding on every keystroke. Line numbers aren't
 * shown: rows look theirs up in the latest data when used.
 */
function outlineKey(workspace: SceneWorkspace, nodes: OutlineNode[]): string {
  return JSON.stringify({
    issues: workspace.issues,
    owner: workspace.owner.path,
    ownerOpen: isOwnerOpen(workspace),
    files: workspace.files.map((file) => [
      file.path,
      file.issue,
      file.scenes.map((scene) => [
        scene.characters,
        scene.location,
        scene.time,
      ]),
    ]),
    rows: flattenOutline(nodes).map((node) => [
      node.kind,
      node.key,
      node.index,
      node.synopsis,
      node.page === null ? "" : pageLabel(node.page),
    ]),
  });
}

interface RenderedOutline {
  key: string;
  /** The latest data; rows read it when used, so it is never stale. */
  current: { workspace: SceneWorkspace; pages: PageMap | null };
  /** Move the highlight to the row the cursor is in. */
  markActive: () => void;
}

const renderedOutlines = new WeakMap<HTMLElement, RenderedOutline>();

function iconButton(
  container: HTMLElement,
  icon: string,
  label: string,
  run: (event: MouseEvent) => void,
): HTMLButtonElement {
  const button = container.createEl("button", { cls: "clickable-icon" });
  setIcon(button, icon);
  button.setAttribute("aria-label", label);
  button.addEventListener("click", run);
  return button;
}

/**
 * The title row, the place for the search field, and the filters and
 * buttons the row's icon opens.
 */
function panelHeader(
  container: HTMLElement,
  state: ScenePanelState,
  title = "Scene outline",
): {
  icons: HTMLElement;
  searchBox: HTMLElement;
  tools: HTMLElement;
  markFiltered: () => void;
} {
  const header = container.createDiv({ cls: "brass-threads-header" });
  header.createDiv({ cls: "brass-threads-title", text: title });
  const icons = header.createDiv({ cls: "brass-threads-buttons" });
  const searchBox = container.createDiv({ cls: "brass-outline-search" });
  const tools = container.createDiv({ cls: "brass-outline-tools" });
  const toggle = iconButton(
    icons,
    "sliders-horizontal",
    "Filters and more",
    () => {
      state.toolsOpen = !state.toolsOpen;
      show();
    },
  );
  const show = (): void => {
    tools.toggleClass("is-hidden", !state.toolsOpen);
    toggle.setAttribute("aria-expanded", String(state.toolsOpen));
  };
  // With the filters put away, the icon still says some are on.
  const markFiltered = (): void => {
    toggle.toggleClass(
      "is-active",
      isFiltered({ ...state.filters, query: "" }),
    );
  };
  show();
  markFiltered();
  return { icons, searchBox, tools, markFiltered };
}

export async function renderSceneWorkspace(
  plugin: BrassPlugin,
  container: HTMLElement,
  state: ScenePanelState,
  isCurrent: () => boolean,
  refresh: () => void,
): Promise<void> {
  let loaded: SceneWorkspace;
  let pages: PageMap | null;
  try {
    loaded = await loadSceneWorkspace(plugin, plugin.sceneTarget());
    ({ map: pages } = await plugin.pageCounts.count(loaded.files));
  } catch (error) {
    if (!isCurrent()) return;
    renderedOutlines.delete(container);
    container.empty();
    const { tools } = panelHeader(container, state);
    const bar = tools.createDiv({ cls: "brass-scene-actions" });
    action(bar, "Refresh", refresh);
    action(bar, "Inspect continuity", () => plugin.openContinuityInspector());
    container.createEl("p", {
      text: error instanceof Error ? error.message : "Could not load scenes.",
    });
    return;
  }
  if (!isCurrent()) return;
  const rendered = renderedOutlines.get(container);
  // The cursor only moved: the files are the same objects as last time
  // (see cachedSceneFile), so there's nothing to compare.
  const shown = rendered?.current.workspace;
  if (
    rendered !== undefined &&
    shown !== undefined &&
    shown.owner === loaded.owner &&
    isOwnerOpen(shown) === isOwnerOpen(loaded) &&
    shown.issues.join("\n") === loaded.issues.join("\n") &&
    shown.files.length === loaded.files.length &&
    shown.files.every((file, at) => file === loaded.files[at]) &&
    rendered.current.pages === pages
  ) {
    rendered.current.workspace = loaded;
    rendered.markActive();
    return;
  }
  const key = outlineKey(
    loaded,
    buildOutline(loaded.files, EMPTY_SCENE_FILTERS, pages),
  );
  if (rendered !== undefined && rendered.key === key) {
    rendered.current.workspace = loaded;
    rendered.markActive();
    return;
  }

  const current = { workspace: loaded, pages };
  const { filters, collapsed, headingsOnly } = state;
  const all = loaded.files.flatMap((file) => file.scenes);
  const writeIssue = loaded.issues[0] ?? null;
  const oldList = container.querySelector(".brass-outline");
  const scroll = oldList?.scrollTop ?? 0;
  // Redrawn while the writer is searching: keep the cursor in the field.
  const searching = container.querySelector(
    ".brass-outline-search input:focus",
  );
  container.empty();
  const { icons, searchBox, tools, markFiltered } = panelHeader(
    container,
    state,
    // Another note is open: say whose scenes these are.
    isOwnerOpen(loaded) ? undefined : loaded.owner.basename,
  );

  const bar = tools.createDiv({ cls: "brass-scene-actions" });
  action(
    bar,
    "New scene",
    () =>
      new SceneEditModal(
        plugin,
        current.workspace,
        null,
        "create",
        refresh,
      ).open(),
    writeIssue ??
      (loaded.files.some((file) => !file.issue)
        ? false
        : (loaded.files[0]?.issue ?? true)),
  );
  action(bar, "Refresh", refresh);
  action(bar, "Inspect continuity", () =>
    plugin.openContinuityInspector(current.workspace.owner),
  );
  action(
    bar,
    "Restore last move",
    () =>
      void report(
        async () => {
          const record = await readSceneRecovery(plugin);
          if (!record) {
            new Notice("No scene move recovery copy is available.");
            return;
          }
          new RecoveryModal(plugin, record, refresh).open();
        },
        () => {},
      ),
  );

  const controls = tools.createDiv({ cls: "brass-scene-filters" });
  const selects: {
    key: "part" | "character" | "location" | "time";
    label: string;
    values: string[];
  }[] = [
    {
      key: "part",
      label: "All parts",
      values: loaded.files.map((file) => file.path),
    },
    {
      key: "character",
      label: "All characters",
      values: all.flatMap((scene) => scene.characters),
    },
    {
      key: "location",
      label: "All locations",
      values: all.map((scene) => scene.location),
    },
    {
      key: "time",
      label: "All times",
      values: all.map((scene) => scene.time),
    },
  ];
  const menus: HTMLSelectElement[] = [];
  for (const { key: name, label, values } of selects) {
    const select = controls.createEl("select", { cls: "dropdown" });
    select.setAttribute("aria-label", label);
    select.createEl("option", { value: "", text: label });
    for (const value of [...new Set(values)].filter(Boolean))
      select.createEl("option", { value, text: value });
    if (!values.includes(filters[name])) filters[name] = "";
    select.value = filters[name];
    select.addEventListener("change", () => {
      filters[name] = select.value;
      renderList();
    });
    menus.push(select);
  }
  const clearFilters = (): void => {
    Object.assign(filters, EMPTY_SCENE_FILTERS);
    search.setValue("");
    for (const select of menus) select.value = "";
    renderList();
  };
  action(controls, "Clear filters", clearFilters);

  const issues = [
    ...loaded.issues,
    ...loaded.files.flatMap((file) =>
      file.issue ? [`${file.path}: ${file.issue}`] : [],
    ),
  ];
  if (issues.length)
    container.createEl("p", {
      cls: "brass-scene-warning",
      text: issues.join("\n"),
    });

  const list = container.createDiv({ cls: "brass-outline" });
  // Every row on screen, top to bottom, with its parent row.
  const rows: {
    node: OutlineNode;
    row: HTMLElement;
    item: HTMLElement;
    parent: number;
  }[] = [];

  /** Highlight the cursor's row, or the closed heading it's inside. */
  const markActive = (): void => {
    const { workspace } = current;
    let found = -1;
    for (const [at, { node }] of rows.entries()) {
      if (workspace.files[node.file]?.path !== workspace.activePath) continue;
      const block = blockOf(workspace, node);
      if (!block || block.line > workspace.activeLine) continue;
      found = at;
      // With filters on, the cursor may be in a scene that isn't listed.
      if (
        node.kind === "scene" &&
        isFiltered(filters) &&
        workspace.activeLine >=
          block.line + block.text.replace(/\n$/u, "").split("\n").length
      )
        found = -1;
    }
    for (let at = found; at >= 0; at = rows[at]?.parent ?? -1) {
      const entry = rows[at];
      const above = rows[entry?.parent ?? -1];
      if (entry?.item.hasClass("is-collapsed")) found = at;
      else if (
        entry?.item.hasClass("brass-outline-below") &&
        above?.item.hasClass("is-headings-only")
      )
        found = entry.parent;
    }
    for (const [at, { row }] of rows.entries()) {
      row.toggleClass("is-active", at === found);
      if (at === found) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
  };

  const openMenu = (
    node: OutlineNode,
    event: MouseEvent,
    button?: HTMLElement,
  ): void => {
    const menu = new Menu();
    // The system's own menu can't dim an item and still explain why.
    menu.setUseNativeMenu(false);
    const file = current.workspace.files[node.file];
    const block = blockOf(current.workspace, node);
    /** `off` is why the item can't be used; picking it says so (#328). */
    const add = (
      title: string,
      icon: string,
      run: () => void,
      off: string | false = false,
    ): void => {
      menu.addItem((item) => {
        item.setTitle(title).setIcon(icon);
        item.onClick(off === false ? run : () => void new Notice(off));
        if (off !== false)
          (item as unknown as { dom?: HTMLElement }).dom?.addClass(
            "brass-menu-off",
          );
      });
    };
    if (file && block) {
      const edit = (mode: "synopsis" | "move"): void => {
        const live = blockOf(current.workspace, node);
        if (!live) return;
        new SceneEditModal(
          plugin,
          current.workspace,
          live,
          mode,
          refresh,
        ).open();
      };
      add(
        block.synopsis ? "Edit synopsis" : "Add synopsis",
        "text",
        () => edit("synopsis"),
        // An unclosed boneyard or note doesn't affect the lines under a
        // heading (see editSynopsis), so only project problems turn it off.
        writeIssue ?? false,
      );
      if (node.kind === "scene") {
        const off = writeIssue ?? file.issue ?? false;
        const filteredOff =
          isFiltered(filters) &&
          "Clear the search and filters to move scenes up or down.";
        const shift = (offset: -1 | 1): void =>
          void report(async () => {
            const liveFile = current.workspace.files[node.file];
            const scene = liveFile?.scenes[node.index];
            const target = liveFile?.scenes[node.index + offset];
            if (!liveFile || !scene || !target) return;
            await applySceneChanges(
              plugin,
              moveScene(
                liveFile,
                scene,
                liveFile,
                target,
                offset < 0 ? "before" : "after",
              ),
              current.workspace.owner,
            );
          }, refresh);
        menu.addSeparator();
        add(
          "Move up",
          "arrow-up",
          () => shift(-1),
          off ||
            (node.index === 0 && "Already the first scene in this file.") ||
            filteredOff,
        );
        add(
          "Move down",
          "arrow-down",
          () => shift(1),
          off ||
            (node.index === file.scenes.length - 1 &&
              "Already the last scene in this file.") ||
            filteredOff,
        );
        add("Move to…", "corner-up-right", () => edit("move"), off);
      }
    }
    if (node.children.length) {
      const inside = flattenOutline([node]).filter(
        (item) => item.children.length,
      );
      menu.addSeparator();
      add("Expand all inside", "chevrons-up-down", () => {
        for (const item of inside) {
          collapsed.delete(item.key);
          headingsOnly.delete(item.key);
        }
        renderList();
      });
      add("Collapse all inside", "chevrons-down-up", () => {
        for (const item of inside) {
          collapsed.add(item.key);
          headingsOnly.delete(item.key);
        }
        renderList();
      });
    }
    // From the keyboard there's no pointer, so it opens under the button.
    if (event.detail === 0 && button) {
      const box = button.getBoundingClientRect();
      menu.showAtPosition({ x: box.left, y: box.bottom });
    } else menu.showAtMouseEvent(event);
  };

  const renderNode = (
    container: HTMLElement,
    node: OutlineNode,
    parent: number,
    filtered: boolean,
  ): void => {
    const item = container.createDiv({
      cls: `brass-threads-item brass-outline-${node.kind}`,
    });
    const row = item.createDiv({
      cls: "brass-threads-self brass-outline-row",
    });
    const at = rows.push({ node, row, item, parent }) - 1;
    const above = rows[parent]?.node;
    if (above !== undefined && isBelowHeadings(above, node))
      item.addClass("brass-outline-below");
    const chevron = row.createDiv({ cls: "brass-threads-chevron" });
    const foldable = node.children.length > 0;
    const body = row.createDiv({ cls: "brass-outline-body" });
    const line = body.createDiv({ cls: "brass-outline-line" });
    line.createSpan({ cls: "brass-outline-title", text: node.title });
    if (node.page !== null)
      line.createSpan({
        cls: "brass-outline-page",
        text: pageLabel(node.page),
      });
    if (node.synopsis)
      body.createDiv({ cls: "brass-outline-synopsis", text: node.synopsis });

    const isOpen = (): boolean => !item.hasClass("is-collapsed");
    const setOpen = (open: boolean): void => {
      if (!foldable) return;
      item.toggleClass("is-collapsed", !open);
      // Opened by the writer, it shows everything in it.
      item.removeClass("is-headings-only");
      body.setAttribute("aria-expanded", String(open));
      // A search shows everything it finds, so closing a row then is brief.
      if (!filtered) {
        if (open) collapsed.delete(node.key);
        else collapsed.add(node.key);
        headingsOnly.delete(node.key);
      }
      markActive();
    };
    if (foldable) {
      setIcon(chevron, "right-triangle");
      chevron.addEventListener("click", (event) => {
        event.stopPropagation();
        setOpen(!isOpen());
      });
      const open = filtered || !collapsed.has(node.key);
      item.toggleClass("is-collapsed", !open);
      // Not when its last such heading is gone: it would look empty.
      item.toggleClass(
        "is-headings-only",
        !filtered &&
          headingsOnly.has(node.key) &&
          node.children.some((child) => !isBelowHeadings(node, child)),
      );
      body.setAttribute("aria-expanded", String(open));
    }
    const go = (): void => {
      const { workspace } = current;
      const file = workspace.files[node.file];
      const block = blockOf(workspace, node);
      if (file && block)
        void report(() => jumpToScene(plugin, file, block), refresh);
      else setOpen(!isOpen());
    };
    body.setAttribute("role", "button");
    body.setAttribute("tabindex", "0");
    row.addEventListener("click", go);
    body.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        go();
      } else if (event.key === "ArrowRight") setOpen(true);
      else if (event.key === "ArrowLeft") setOpen(false);
    });
    // Always there (a phone has no hover), and on right-click too.
    const options = iconButton(
      row,
      "more-horizontal",
      `Options for ${node.title}`,
      (event) => {
        event.stopPropagation();
        openMenu(node, event, options);
      },
    );
    options.addClass("brass-outline-options");
    row.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      openMenu(node, event);
    });

    if (foldable) {
      const children = item.createDiv({ cls: "brass-threads-children" });
      for (const child of node.children)
        renderNode(children, child, at, filtered);
    }
  };

  const renderList = (): void => {
    const top = list.scrollTop;
    list.empty();
    rows.length = 0;
    markFiltered();
    const filtered = isFiltered(filters);
    const nodes = buildOutline(current.workspace.files, filters, current.pages);
    if (filtered) {
      const note = list.createDiv({ cls: "brass-outline-filtered" });
      const shown = flattenOutline(nodes).filter(
        (node) => node.kind === "scene",
      ).length;
      note.createSpan({ text: `${shown} of ${all.length} scenes` });
      action(note, "Clear filters", clearFilters);
    }
    if (!nodes.length)
      list.createEl("p", {
        cls: "brass-threads-empty",
        text: filtered
          ? "Nothing matches the search and filters."
          : "No scenes or headings yet. Type a slugline, or choose New scene under the icon above.",
      });
    for (const node of nodes) renderNode(list, node, -1, filtered);
    markActive();
    list.scrollTop = top;
  };

  // The search field, as in Obsidian's outline: its icon shows and hides
  // it, and hiding it ends the search, so nothing stays filtered unseen.
  const search = new SearchComponent(searchBox)
    .setPlaceholder("Search...")
    .setValue(filters.query)
    .onChange((value) => {
      filters.query = value;
      renderList();
    });
  search.inputEl.setAttribute(
    "aria-label",
    "Search scenes, headings and synopses",
  );
  const showSearch = (open: boolean): void => {
    state.searchOpen = open;
    searchBox.toggleClass("is-hidden", !open);
    searchToggle.toggleClass("is-active", open);
    searchToggle.setAttribute("aria-expanded", String(open));
    searchToggle.setAttribute(
      "aria-label",
      open ? "Hide search" : "Show search",
    );
  };
  const closeSearch = (): void => {
    showSearch(false);
    if (filters.query === "") return;
    filters.query = "";
    search.setValue("");
    renderList();
  };
  const searchToggle = iconButton(icons, "search", "Show search", () => {
    if (state.searchOpen) closeSearch();
    else {
      showSearch(true);
      search.inputEl.focus();
    }
  });
  search.inputEl.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    closeSearch();
    searchToggle.focus();
  });
  showSearch(state.searchOpen);

  const foldAll = iconButton(
    icons,
    "chevrons-down-up",
    "Show main headings, more headings or everything",
    () => {
      const next = nextFold(
        buildOutline(
          current.workspace.files,
          EMPTY_SCENE_FILTERS,
          current.pages,
        ),
        { closed: collapsed, headingsOnly },
      );
      collapsed.clear();
      headingsOnly.clear();
      for (const key of next.closed) collapsed.add(key);
      for (const key of next.headingsOnly) headingsOnly.add(key);
      renderList();
    },
  );
  icons.prepend(searchToggle, foldAll);
  renderList();
  list.scrollTop = scroll;
  if (searching !== null) search.inputEl.focus();
  renderedOutlines.set(container, { key, current, markActive });
}

class SceneEditModal extends Modal {
  private targetFile: SceneFile;
  private target: Scene | null = null;
  private position: "before" | "after" = "after";
  private heading = "INT. LOCATION - DAY";
  private synopsis = "";
  private submitting = false;
  /** The scene to move; null for a heading, which only has a synopsis. */
  private readonly scene: Scene | null;
  constructor(
    private plugin: BrassPlugin,
    private workspace: SceneWorkspace,
    private block: Scene | Section | null,
    private mode: "create" | "move" | "synopsis",
    private refresh: () => void,
  ) {
    super(plugin.app);
    this.scene = block !== null && "characters" in block ? block : null;
    this.targetFile =
      workspace.files.find((file) => file.path === block?.path) ??
      workspace.files.find((file) => !file.issue) ??
      workspace.files[0];
    this.synopsis = mode === "synopsis" ? (block?.synopsis ?? "") : "";
  }
  onOpen(): void {
    this.setTitle(
      this.mode === "create"
        ? "New scene"
        : this.mode === "move"
          ? "Move scene"
          : "Edit synopsis",
    );
    this.contentEl.empty();
    if (this.block) {
      this.contentEl.createEl("p", { text: this.block.heading });
      this.contentEl.createEl("p", { text: `Source: ${this.block.path}` });
    }
    if (this.mode !== "synopsis") {
      new Setting(this.contentEl).setName("Part").addDropdown((dropdown) => {
        for (const file of this.workspace.files.filter((file) => !file.issue))
          dropdown.addOption(file.path, file.path);
        dropdown.setValue(this.targetFile.path).onChange((path) => {
          this.targetFile =
            this.workspace.files.find((file) => file.path === path) ??
            this.targetFile;
          this.target = null;
          this.onOpen();
        });
      });
      new Setting(this.contentEl)
        .setName("Destination scene")
        .addDropdown((dropdown) => {
          dropdown.addOption("end", "End of part");
          for (const [index, scene] of this.targetFile.scenes.entries())
            if (scene !== this.scene)
              dropdown.addOption(
                String(scene.start),
                `${index + 1}. ${scene.heading}`,
              );
          dropdown
            .setValue(this.target ? String(this.target.start) : "end")
            .onChange((start) => {
              this.target =
                this.targetFile.scenes.find(
                  (scene) => String(scene.start) === start,
                ) ?? null;
            });
        });
      new Setting(this.contentEl).setName("Position").addDropdown((dropdown) =>
        dropdown
          .addOption("before", "Before destination scene")
          .addOption("after", "After destination scene")
          .setValue(this.position)
          .onChange((value) => {
            this.position = value === "before" ? "before" : "after";
          }),
      );
    }
    if (this.mode === "create") {
      new Setting(this.contentEl)
        .setName("Suggested scene type")
        .addDropdown((dropdown) => {
          for (const type of this.plugin.settings.preferredSceneTypes)
            dropdown.addOption(type, type);
          dropdown.setValue(
            parseSceneHeadingParts(this.heading)?.type ?? "INT.",
          );
          dropdown.onChange((type) => {
            const current = parseSceneHeadingParts(this.heading);
            this.heading = `${type} ${current?.location ?? "LOCATION"} - ${current?.timeOfDay ?? "DAY"}`;
            this.onOpen();
          });
        });
      new Setting(this.contentEl)
        .setName("Suggested location")
        .addDropdown((dropdown) => {
          dropdown.addOption("", "Choose or type in the heading");
          for (const location of [
            ...new Set(
              this.workspace.files.flatMap((file) =>
                file.scenes.map((scene) => scene.location),
              ),
            ),
          ].filter(Boolean))
            dropdown.addOption(location, location);
          dropdown.setValue(
            parseSceneHeadingParts(this.heading)?.location ?? "",
          );
          dropdown.onChange((location) => {
            if (location) {
              const current = parseSceneHeadingParts(this.heading);
              this.heading = `${current?.type ?? "INT."} ${location} - ${current?.timeOfDay ?? "DAY"}`;
              this.onOpen();
            }
          });
        });
      new Setting(this.contentEl)
        .setName("Suggested time")
        .addDropdown((dropdown) => {
          dropdown.addOption("", "Choose or type in the heading");
          for (const time of [
            ...new Set([
              ...this.plugin.settings.preferredTimesOfDay,
              ...this.workspace.files.flatMap((file) =>
                file.scenes.map((scene) => scene.time),
              ),
            ]),
          ].filter(Boolean))
            dropdown.addOption(time, time);
          dropdown.setValue(
            parseSceneHeadingParts(this.heading)?.timeOfDay ?? "",
          );
          dropdown.onChange((time) => {
            if (time) {
              const current = parseSceneHeadingParts(this.heading);
              this.heading = `${current?.type ?? "INT."} ${current?.location ?? "LOCATION"} - ${time}`;
              this.onOpen();
            }
          });
        });
      new Setting(this.contentEl).setName("Slugline").addText((text) =>
        text.setValue(this.heading).onChange((value) => {
          this.heading = value;
        }),
      );
    }
    if (this.mode !== "move")
      new Setting(this.contentEl)
        .setName("Synopsis (optional)")
        .addTextArea((text) =>
          text.setValue(this.synopsis).onChange((value) => {
            this.synopsis = value;
          }),
        );
    if (this.mode === "move")
      this.contentEl.createEl("p", {
        text: "Confirm the destination before moving. Cross-file moves save a local recovery copy; save both notes first. A new cross-file move replaces the previous recovery copy.",
      });
    const error = this.contentEl.createEl("p", {
      cls: "brass-scene-warning",
    });
    const button = action(
      this.contentEl,
      this.mode === "move" ? "Confirm move" : "Save",
      () => {
        if (this.submitting) return;
        this.submitting = true;
        button.disabled = true;
        void this.submit()
          .then(() => {
            this.close();
            this.refresh();
          })
          .catch((problem: unknown) => {
            error.setText(
              problem instanceof Error
                ? problem.message
                : "Scene operation failed.",
            );
            this.submitting = false;
            button.disabled = false;
          });
      },
    );
  }
  private async submit(): Promise<void> {
    if (this.mode === "synopsis" && this.block) {
      await applySceneChanges(
        this.plugin,
        [editSynopsis(this.targetFile, this.block, this.synopsis)],
        this.workspace.owner,
      );
      return;
    }
    if (this.mode === "move" && this.scene) {
      const source = this.workspace.files.find(
        (file) => file.path === this.scene?.path,
      );
      if (!source) throw new Error("The source part is unavailable.");
      await applySceneChanges(
        this.plugin,
        moveScene(
          source,
          this.scene,
          this.targetFile,
          this.target,
          this.position,
        ),
        this.workspace.owner,
      );
      return;
    }
    const change = createScene(
      this.targetFile,
      this.heading,
      this.synopsis,
      this.target,
      this.position,
    );
    await applySceneChanges(this.plugin, [change], this.workspace.owner);
    const updated = sceneFile(
      change.path,
      change.after,
      this.plugin.settings.pageSize,
    );
    const inserted = updated.scenes.find(
      (scene) => scene.start === change.focus,
    );
    if (inserted) {
      await jumpToScene(this.plugin, updated, inserted);
      const editor =
        this.plugin.app.workspace.getActiveViewOfType(MarkdownView)?.editor;
      if (editor) {
        const line =
          inserted.line +
          1 +
          (this.synopsis.trim()
            ? this.synopsis.trim().split(/\r?\n/u).length
            : 0);
        editor.setCursor({ line, ch: 0 });
        editor.focus();
      }
    }
  }
}

class RecoveryModal extends Modal {
  constructor(
    private plugin: BrassPlugin,
    private record: SceneRecovery,
    private refresh: () => void,
  ) {
    super(plugin.app);
  }
  onOpen(): void {
    this.setTitle("Restore last scene move");
    this.contentEl.createEl("p", {
      text: "Restore the pre-move contents of these files? Restore stops if either file contains later edits. The recovery copy stays local in plugin configuration.",
    });
    for (const change of this.record.changes)
      this.contentEl.createEl("p", { text: change.path });
    const details = this.contentEl.createEl("details");
    details.createEl("summary", { text: "Preview affected file changes" });
    for (const change of this.record.changes) {
      details.createEl("h4", { text: change.path });
      details.createEl("p", { text: "Restore this pre-move text:" });
      details.createEl("pre", { text: change.before });
    }
    const button = action(this.contentEl, "Confirm restore", () => {
      button.disabled = true;
      void report(async () => {
        await restoreLastSceneMove(this.plugin, this.record);
        this.close();
        new Notice("Pre-move screenplay contents restored.");
      }, this.refresh).finally(() => {
        button.disabled = false;
      });
    });
  }
}
