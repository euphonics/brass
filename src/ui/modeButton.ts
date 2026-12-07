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

import { MarkdownView, setIcon, type WorkspaceLeaf } from "obsidian";
import { EditorView } from "@codemirror/view";
import type BrassPlugin from "../main";

/*
 * The view button in a script's header (#406). Obsidian's button switches
 * between editing and reading; in a script, Brass's button goes round
 * three ways and shows where the note is now:
 *
 *   ✏️ Fountain text  →  🎬 screenplay layout  →  📖 reading  →  ✏️ ...
 *
 * Script and Fountain mode are one setting for every note, so the button
 * on every open script changes with it. Obsidian's own button is hidden on
 * scripts only, and comes back when the setting is off or Brass unloads.
 *
 * Speed: this looks only at the open tabs, on layout changes and when the
 * mode changes; nothing runs while typing.
 */

export type ViewState = "fountain" | "script" | "reading";

/** Where a script is now, from its view mode and Brass's mode. */
export function viewState(
  mode: "source" | "preview",
  scriptMode: boolean,
): ViewState {
  if (mode === "preview") return "reading";
  return scriptMode ? "script" : "fountain";
}

/** Where a click goes from each state. */
export const NEXT_STATE: Record<ViewState, ViewState> = {
  fountain: "script",
  script: "reading",
  reading: "fountain",
};

export const STATE_ICONS: Record<ViewState, string> = {
  fountain: "pencil",
  script: "clapperboard",
  reading: "book-open",
};

const STATE_NAMES: Record<ViewState, string> = {
  fountain: "Fountain text",
  script: "screenplay layout",
  reading: "reading",
};

/** The button's tooltip: where the note is, and where a click goes. */
export function stateLabel(state: ViewState): string {
  return `Current view: ${STATE_NAMES[state]}\nClick for ${STATE_NAMES[NEXT_STATE[state]]}`;
}

const HIDDEN = "brass-hidden-view-button";

export class ModeButtons {
  private readonly buttons = new Map<MarkdownView, HTMLElement>();
  private scheduled = false;

  constructor(private readonly plugin: BrassPlugin) {}

  /** Look again at every open tab, once, a moment from now. */
  refresh(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    window.setTimeout(() => {
      this.scheduled = false;
      this.apply();
    }, 30);
  }

  /** Give Obsidian its buttons back (the plugin is unloading). */
  clear(): void {
    for (const [view, button] of this.buttons) {
      button.remove();
      obsidianButton(view)?.removeClass(HIDDEN);
    }
    this.buttons.clear();
  }

  private apply(): void {
    const { plugin } = this;
    const seen = new Set<MarkdownView>();
    plugin.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;
      const file = view.file;
      if (
        !plugin.settings.threeWayViewButton ||
        file === null ||
        !plugin.isScreenplayFile(file)
      ) {
        return;
      }
      seen.add(view);
      this.show(view, leaf);
    });
    for (const [view, button] of this.buttons) {
      if (seen.has(view)) continue;
      button.remove();
      obsidianButton(view)?.removeClass(HIDDEN);
      this.buttons.delete(view);
    }
  }

  private show(view: MarkdownView, leaf: WorkspaceLeaf): void {
    const state = viewState(view.getMode(), this.plugin.isScriptMode());
    let button = this.buttons.get(view);
    if (button === undefined || !button.isConnected) {
      button = view.addAction(
        STATE_ICONS[state],
        "",
        () => void this.next(view, leaf),
      );
      button.addClass("brass-view-button");
      // In the same place as Obsidian's.
      const own = obsidianButton(view);
      if (own) own.before(button);
      this.buttons.set(view, button);
    }
    obsidianButton(view)?.addClass(HIDDEN);
    if (button.dataset.state !== state) {
      button.dataset.state = state;
      setIcon(button, STATE_ICONS[state]);
    }
    button.setAttribute("aria-label", stateLabel(state));
  }

  private async next(view: MarkdownView, leaf: WorkspaceLeaf): Promise<void> {
    const { plugin } = this;
    const state = viewState(view.getMode(), plugin.isScriptMode());
    const next = NEXT_STATE[state];
    if (next === "reading") {
      await setMode(leaf, "preview");
    } else {
      // The line at the top, to keep there (#432): changing the layout
      // while reading view shows left the editor's line heights stale,
      // and it came back 4 or 5 lines low in a long script.
      const top = topLine(view);
      if ((next === "script") !== plugin.isScriptMode()) {
        await plugin.setEditorMode(next === "script");
      }
      if (view.getMode() !== "source") await setMode(leaf, "source");
      if (top !== null) scrollToLine(view, top);
    }
    this.refresh();
  }
}

/** The tab's top line (0-based), as Obsidian keeps it; null if unknown. */
function topLine(view: MarkdownView): number | null {
  const line = (view as unknown as { scroll?: unknown }).scroll;
  return typeof line === "number" && Number.isFinite(line) ? line : null;
}

/** Put note line `line` (0-based) at the top of the editor, measured. */
function scrollToLine(view: MarkdownView, line: number): void {
  const cm = (view.editor as unknown as { cm?: EditorView }).cm;
  if (!cm) return;
  const doc = cm.state.doc;
  const number = Math.min(doc.lines, Math.max(1, Math.floor(line) + 1));
  cm.dispatch({
    effects: EditorView.scrollIntoView(doc.line(number).from, {
      y: "start",
      yMargin: 0,
    }),
  });
}

/** Switch a tab between editing and reading, keeping the rest of its state. */
async function setMode(
  leaf: WorkspaceLeaf,
  mode: "source" | "preview",
): Promise<void> {
  const state = leaf.getViewState();
  await leaf.setViewState({
    ...state,
    state: { ...state.state, mode },
  });
}

/** Obsidian's own editing/reading button (not in its public API). */
function obsidianButton(view: MarkdownView): HTMLElement | null {
  const el = (view as unknown as { modeButtonEl?: unknown }).modeButtonEl;
  return el instanceof HTMLElement ? el : null;
}
