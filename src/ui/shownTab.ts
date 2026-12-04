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
  HIDE_KINDS,
  SHOWN_MODES,
  type HideKind,
  type ShowWay,
  type ShownMode,
} from "../screenplay/hiddenText";
import { PanelTab } from "./brassPanel";

const TITLES: Record<ShownMode, string> = {
  fountain: "Fountain",
  script: "Script",
  reading: "Reading",
};

const ROWS: Record<HideKind, [string, string]> = {
  heading: ["Headings", "# Act one"],
  synopsis: ["Synopses", "= It goes wrong."],
  comment: ["Comments", "// a note, /* cut */"],
  thread: ["Threads", "[&gun]"],
  task: ["Tasks", "- [ ] call Sam"],
};

/**
 * The Show and hide tab of the Brass panel (#414; was "What shows in each
 * mode" in Settings, #407): for headings, synopses and comments, Shown,
 * Folded or Hidden in each mode, and links as plain text.
 */
export class ShownTab extends PanelTab {
  onOpen(): void {
    this.contentEl.addClass("brass-shown");
    this.refresh();
  }

  refresh(): void {
    const el = this.contentEl;
    el.empty();
    const settings = this.plugin.settings;
    const header = el.createDiv({ cls: "brass-threads-header" });
    header.createDiv({ cls: "brass-threads-title", text: "Show and hide" });
    el.createDiv({
      cls: "brass-shown-intro",
      text: "Text that Fountain apps and the PDF don't print. Folded: the line folds away and comes back while the cursor is on it. Hidden: the cursor goes past it; going to it from the outline or a link shows it again.",
    });
    const save = (): void => {
      void this.plugin.saveSettings();
      this.app.workspace.updateOptions();
      this.plugin.refreshReadingViews();
    };
    const table = el.createEl("table", { cls: "brass-shown-table" });
    const head = table.createEl("thead").createEl("tr");
    head.createEl("th");
    for (const mode of SHOWN_MODES) head.createEl("th", { text: TITLES[mode] });
    const body = table.createEl("tbody");
    for (const kind of HIDE_KINDS) {
      const tr = body.createEl("tr");
      const info = tr.createEl("th", { attr: { scope: "row" } });
      info.createDiv({ text: ROWS[kind][0] });
      info.createDiv({ cls: "brass-shown-example", text: ROWS[kind][1] });
      for (const mode of SHOWN_MODES) {
        const select = tr.createEl("td").createEl("select", {
          cls: "dropdown",
        });
        const ways: [ShowWay, string][] =
          mode === "reading"
            ? [
                ["show", "Shown"],
                ["hide", "Hidden"],
              ]
            : [
                ["show", "Shown"],
                ["fold", "Folded"],
                ["hide", "Hidden"],
              ];
        for (const [way, label] of ways) {
          select.createEl("option", { value: way, text: label });
        }
        select.value = settings.shownText[kind][mode];
        select.setAttr("aria-label", `${ROWS[kind][0]} in ${TITLES[mode]}`);
        select.addEventListener("change", () => {
          settings.shownText[kind][mode] = select.value as ShowWay;
          save();
        });
      }
    }
    const links = body.createEl("tr");
    const info = links.createEl("th", { attr: { scope: "row" } });
    info.createDiv({ text: "Plain links" });
    info.createDiv({
      cls: "brass-shown-example",
      text: "Only the text, no link color",
    });
    for (const mode of SHOWN_MODES) {
      const box = links.createEl("td").createEl("input", { type: "checkbox" });
      box.checked = settings.plainLinks[mode];
      box.setAttr("aria-label", `Links as plain text in ${TITLES[mode]}`);
      box.addEventListener("change", () => {
        settings.plainLinks[mode] = box.checked;
        save();
      });
    }
    el.createDiv({
      cls: "brass-shown-intro",
      text: "Reading is Obsidian's reading view.",
    });
  }
}
