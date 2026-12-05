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
import type { NoteTypeDef } from "../characters/noteTypes";

/*
 * A note type's template on a note that already exists (#424, #425): when
 * the note becomes that type, or with the command.
 */

function firstString(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value))
    return value.find((item): item is string => typeof item === "string") ?? "";
  return "";
}

/**
 * The type's template filled in for this note: its properties and its
 * text; null when the type has none (only characters have a built-in one).
 */
async function templateFor(
  app: App,
  file: TFile,
  type: NoteTypeDef,
): Promise<{ yaml: string; body: string } | null> {
  const templateSetting = type.template;
  const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
  const { character, project } = characterFromNote(file.basename, frontmatter);
  const cue = normalizeCharacterName(character);
  const screenplayLink = wikiLinkTarget(firstString(frontmatter?.screenplays));
  const templateFile = templateSetting.trim()
    ? resolveCharacterTemplate(app, templateSetting)
    : null;
  if (templateSetting.trim() && templateFile === null) {
    new Notice(
      type.id === "character"
        ? `Character template "${templateSetting}" was not found. Using the built-in template.`
        : `${type.name} template "${templateSetting}" was not found.`,
    );
  }
  if (templateFile === null) {
    if (type.id !== "character") return null;
    // The built-in properties are made for pages Brass names; only its
    // headings go on a note of the writer's own.
    const { body } = splitProperties(
      characterPageTemplate(cue, screenplayLink, project),
    );
    // A note's own name is kept as written ("TT Bob", not "Tt Bob").
    const heading =
      typeof frontmatter?.character === "string"
        ? body
        : body.replace(/^# .*$/mu, `# ${character}`);
    return { yaml: "", body: heading };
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

/**
 * Add the type's template to the note: its text below, its missing
 * properties. False when the type has no template.
 */
export async function addNoteTemplate(
  app: App,
  file: TFile,
  type: NoteTypeDef,
): Promise<boolean> {
  const template = await templateFor(app, file, type);
  if (template === null) return false;
  const { yaml, body } = template;
  if (body.trim())
    await app.vault.process(file, (text) => addTemplateBody(text, body));
  let properties: unknown = null;
  try {
    properties = yaml.trim() ? parseYaml(yaml) : null;
  } catch {
    new Notice(
      `The ${type.name.toLowerCase()} template's properties couldn't be read.`,
    );
  }
  if (properties === null || typeof properties !== "object") return true;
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
  return true;
}

class AddTemplateModal extends Modal {
  constructor(
    app: App,
    private readonly file: TFile,
    private readonly type: NoteTypeDef,
    private readonly blank: boolean,
    private readonly add: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const name = this.type.name.toLowerCase();
    this.setTitle(`Add the ${name} template?`);
    const now = `${this.file.basename} is now a ${name} note.`;
    this.contentEl.createEl("p", {
      text: this.blank
        ? now
        : `${now} The template goes below what's already there.`,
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

/** A note open in Brass just became a type. */
export async function noteBecameType(
  plugin: BrassPlugin,
  file: TFile,
  id: string,
): Promise<void> {
  const { app, settings } = plugin;
  const type = settings.noteTypes.find((item) => item.id === id);
  // Without a template there's nothing to add or ask about.
  if (!type || (!type.template.trim() && type.id !== "character")) return;
  const text = await app.vault.read(file);
  const blank = isBlankBody(splitProperties(text).body);
  const when = blank ? settings.noteTemplateEmpty : settings.noteTemplateText;
  const add = () => void addNoteTemplate(app, file, type);
  if (when === "auto") add();
  else if (when === "ask")
    new AddTemplateModal(app, file, type, blank, add).open();
}
