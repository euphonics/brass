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

import { Modal, Notice, Setting, parseYaml } from "obsidian";
import type { App, TFile } from "obsidian";
import type BrassPlugin from "../main";
import {
  characterPageTemplate,
  normalizeCharacterName,
  characterTitle,
  renderCharacterTemplate,
  wikiLinkTarget,
} from "../characters/catalogue";
import {
  addTemplateBody,
  characterFromNote,
  isBlankBody,
  splitProperties,
} from "../characters/templateWatch";
import { resolveCharacterTemplate } from "../characters/vault";

/*
 * The character page template on a note that already exists (#424): when
 * it becomes a character note, or with the command.
 */

function firstString(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value))
    return value.find((item): item is string => typeof item === "string") ?? "";
  return "";
}

/** The template filled in for this note: its properties and its text. */
async function templateFor(
  app: App,
  file: TFile,
  templateSetting: string,
): Promise<{ yaml: string; body: string }> {
  const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
  const { character, project } = characterFromNote(file.basename, frontmatter);
  const cue = normalizeCharacterName(character);
  const screenplayLink = wikiLinkTarget(firstString(frontmatter?.screenplays));
  const templateFile = templateSetting.trim()
    ? resolveCharacterTemplate(app, templateSetting)
    : null;
  if (templateSetting.trim() && templateFile === null) {
    new Notice(
      `Character template "${templateSetting}" was not found. Using the built-in template.`,
    );
  }
  if (templateFile === null) {
    // The built-in properties are made for pages Brass names; only its
    // headings go on a note of the writer's own.
    const { body } = splitProperties(
      characterPageTemplate(cue, screenplayLink, project),
    );
    return { yaml: "", body };
  }
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return splitProperties(
    renderCharacterTemplate(await app.vault.read(templateFile), {
      // A note's own name is kept as written ("TT Bob", not "Tt Bob").
      character:
        typeof frontmatter?.character === "string"
          ? characterTitle(cue)
          : character,
      cue,
      project,
      title: file.basename,
      screenplayLink,
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    }),
  );
}

/** Lists the note and the template both have are joined, not replaced. */
const JOINED_KEYS = new Set(["tags", "aliases", "screenplays", "related"]);

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value as unknown[];
  return value === null || value === undefined || value === "" ? [] : [value];
}

/** Add the template to the note: its text below, its missing properties. */
export async function addCharacterTemplate(
  app: App,
  file: TFile,
  templateSetting: string,
): Promise<void> {
  const { yaml, body } = await templateFor(app, file, templateSetting);
  if (body.trim())
    await app.vault.process(file, (text) => addTemplateBody(text, body));
  let properties: unknown = null;
  try {
    properties = yaml.trim() ? parseYaml(yaml) : null;
  } catch {
    new Notice("The character template's properties couldn't be read.");
  }
  if (properties === null || typeof properties !== "object") return;
  await app.fileManager.processFrontMatter(
    file,
    (frontmatter: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(
        properties as Record<string, unknown>,
      )) {
        if (!(key in frontmatter)) frontmatter[key] = value;
        else if (JOINED_KEYS.has(key)) {
          const list = asList(frontmatter[key]);
          for (const item of asList(value))
            if (!list.includes(item)) list.push(item);
          frontmatter[key] = list;
        }
      }
    },
  );
}

class AddTemplateModal extends Modal {
  constructor(
    app: App,
    private readonly file: TFile,
    private readonly blank: boolean,
    private readonly add: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("Add the character template?");
    this.contentEl.createEl("p", {
      text: this.blank
        ? `${this.file.basename} is now a character note.`
        : `${this.file.basename} is now a character note. The template goes below what's already there.`,
    });
    new Setting(this.contentEl)
      .addButton((button) =>
        button.setButtonText("Not now").onClick(() => this.close()),
      )
      .addButton((button) => {
        button
          .setButtonText("Add template")
          .setCta()
          .onClick(() => {
            this.close();
            this.add();
          });
        window.setTimeout(() => button.buttonEl.focus(), 0);
      });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** A note open in Brass just became a character note. */
export async function noteBecameCharacter(
  plugin: BrassPlugin,
  file: TFile,
): Promise<void> {
  const { app, settings } = plugin;
  const text = await app.vault.read(file);
  const blank = isBlankBody(splitProperties(text).body);
  const when = blank
    ? settings.characterTemplateEmpty
    : settings.characterTemplateText;
  const add = () =>
    void addCharacterTemplate(app, file, settings.characterTemplate);
  if (when === "auto") add();
  else if (when === "ask") new AddTemplateModal(app, file, blank, add).open();
}
