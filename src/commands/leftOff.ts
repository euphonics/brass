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

import { Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  MarkdownView,
  Modal,
  Notice,
  Setting,
  moment,
  type App,
  type TFile,
} from "obsidian";
import type BrassPlugin from "../main";
import { dailyNoteFormat } from "../vaultPaths";
import {
  findLeftOff,
  leftOffPattern,
  leftOffPosition,
  leftOffTemplate,
  leftOffText,
  placeLeftOff,
  textStart,
  type FormatNow,
} from "../screenplay/leftOff";

/*
 * The left-off marker (#391): the commands, and going to the marker when a
 * script is opened. Nothing here runs while typing. Opening a script reads
 * that script's own text once; switching tabs only compares which note
 * each tab shows.
 */

/** Obsidian's bundled moment, called as a function. */
const format: FormatNow = (pattern) =>
  (moment as unknown as () => { format: (pattern: string) => string })().format(
    pattern,
  );

/**
 * When to try, in ms after opening. The first wait lets a link, search
 * result or Back go to its own place. The later tries are for reading
 * view, which takes a moment to draw, and for plugins that switch the
 * view between reading and editing just after it opens. The first jump in
 * the editor ends them.
 */
const TRIES_MS = [60, 250, 600, 1200];

/** What Obsidian puts on the place a link or search result goes to. */
const WENT_TO_A_PLACE =
  ".is-flashing, .mod-flashing, .obsidian-search-match-highlight";

function editorView(view: MarkdownView): EditorView | null {
  const { cm } = view.editor as unknown as { cm?: unknown };
  return cm instanceof EditorView ? cm : null;
}

/**
 * The marker's pattern: markers whose date links to its daily note are
 * found too, whether or not that setting is on now (#419).
 */
function markerPattern(plugin: BrassPlugin): RegExp {
  return leftOffPattern(
    leftOffTemplate(plugin.settings.leftOffText),
    format,
    dailyNoteFormat(plugin.app) ?? "YYYY-MM-DD",
  );
}

/** "Mark where you left off": add the marker, or move it here. */
export function markLeftOff(plugin: BrassPlugin, cm: EditorView): void {
  const template = leftOffTemplate(plugin.settings.leftOffText);
  const pattern = markerPattern(plugin);
  const daily = plugin.settings.leftOffDailyLink
    ? (dailyNoteFormat(plugin.app) ?? "YYYY-MM-DD")
    : null;
  const marker = leftOffText(template, format, daily);
  const place = (keepOld: boolean): void => {
    const { changes, cursor } = placeLeftOff(
      cm.state.doc,
      cm.state.selection.main.head,
      pattern,
      marker,
      keepOld,
    );
    cm.dispatch({
      changes,
      selection: { anchor: cursor },
      userEvent: "input",
    });
    new Notice("Marked where you left off.");
  };
  if (
    plugin.settings.leftOffAsk &&
    findLeftOff(cm.state.doc, pattern) !== null
  ) {
    new ReplaceMarkerModal(plugin.app, place).open();
    return;
  }
  place(false);
}

/**
 * The script already has a marker (#419): delete it and add the new one,
 * add the new one and keep the old, or do nothing.
 */
class ReplaceMarkerModal extends Modal {
  constructor(
    app: App,
    private readonly place: (keepOld: boolean) => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("You already left off somewhere");
    this.contentEl.createEl("p", {
      text: "This script already has a marker. Go to where you left off goes to the last one in the script.",
    });
    new Setting(this.contentEl)
      .addButton((button) =>
        button.setButtonText("Cancel").onClick(() => this.close()),
      )
      .addButton((button) =>
        button.setButtonText("Keep both").onClick(() => {
          this.close();
          this.place(true);
        }),
      )
      .addButton((button) => {
        button
          .setButtonText("Delete old, add new")
          .setCta()
          .onClick(() => {
            this.close();
            this.place(false);
          });
        window.setTimeout(() => button.buttonEl.focus(), 0);
      });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** Go to the marker; false when there isn't one. */
export function goToLeftOff(plugin: BrassPlugin, view: MarkdownView): boolean {
  const pattern = markerPattern(plugin);
  const cm = editorView(view);
  if (cm === null) return false;
  if (view.getMode() === "preview") {
    const doc = Text.of(view.getViewData().split("\n"));
    const number = findLeftOff(doc, pattern);
    if (number === null) return false;
    view.previewMode.applyScroll(number - 1);
    return true;
  }
  const { doc } = cm.state;
  const number = findLeftOff(doc, pattern);
  if (number === null) return false;
  const at = leftOffPosition(doc, number);
  cm.dispatch({
    selection: { anchor: at },
    effects: EditorView.scrollIntoView(at, { y: "center" }),
  });
  return true;
}

export class LeftOffJump {
  /** The note each open view showed last. */
  private readonly shown = new WeakMap<MarkdownView, TFile | null>();

  constructor(private readonly plugin: BrassPlugin) {}

  /** Brass was reloaded with notes open: leave them where they are. */
  remember(): void {
    for (const view of this.views()) this.shown.set(view, view.file);
  }

  /** Something was opened or shown: go to the marker in any new script. */
  check(): void {
    for (const view of this.views()) {
      const { file } = view;
      if (this.shown.get(view) === file) continue;
      // Behind another tab: look once it's shown.
      if (!view.containerEl.isShown()) continue;
      this.shown.set(view, file);
      if (file === null || !this.plugin.settings.leftOffJump) continue;
      void this.jump(view, file);
    }
  }

  private views(): MarkdownView[] {
    return this.plugin.app.workspace
      .getLeavesOfType("markdown")
      .map(({ view }) => view)
      .filter((view) => view instanceof MarkdownView);
  }

  private async jump(view: MarkdownView, file: TFile): Promise<void> {
    let waited = 0;
    let scrolledReading = false;
    for (const at of TRIES_MS) {
      await sleep(at - waited);
      waited = at;
      if (view.file !== file || !this.plugin.settings.leftOffJump) return;
      const reading = view.getMode() === "preview";
      if (!this.plugin.isScreenplayFile(file)) continue;
      if (reading && at === TRIES_MS[0]) continue;
      if (this.wentSomewhere(view)) {
        // Its own scroll: wait, in case the view switches to editing.
        if (reading && scrolledReading) continue;
        return;
      }
      if (!goToLeftOff(this.plugin, view) || !reading) return;
      scrolledReading = true;
    }
  }

  /** Whether something already chose a place in the note. */
  private wentSomewhere(view: MarkdownView): boolean {
    if (view.contentEl.querySelector(WENT_TO_A_PLACE) !== null) return true;
    if (view.getMode() === "preview") return view.previewMode.getScroll() > 0;
    const cm = editorView(view);
    if (cm === null) return true;
    const { main } = cm.state.selection;
    // A note opens with the cursor at the start of its text.
    return (
      !main.empty ||
      main.head > textStart(cm.state.doc) ||
      cm.scrollDOM.scrollTop > 0
    );
  }
}
