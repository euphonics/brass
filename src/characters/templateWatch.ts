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

import { saysCharacter } from "./catalogue";

/*
 * A note becoming a character note (#424). Brass only knows what a note
 * said before if it saw the note open, so a note changed elsewhere (sync,
 * another plugin, a note never opened) is never taken for one the writer
 * just made a character. Each check looks at that one note's properties.
 */

export class CharacterWatch {
  /** Path → whether it said character; null when that's not known yet. */
  private readonly known = new Map<string, boolean | null>();

  /**
   * A note was opened. `frontmatter` is undefined before Obsidian has read
   * it; a note with nothing in it (just made) is known not to be a
   * character.
   */
  opened(
    path: string,
    frontmatter: Record<string, unknown> | undefined,
    read: boolean,
    empty: boolean,
  ): void {
    if (this.known.get(path) != null) return;
    if (read) this.known.set(path, saysCharacter(frontmatter));
    else this.known.set(path, empty ? false : null);
  }

  /** Obsidian read a note again: true when it just became a character. */
  changed(path: string, frontmatter: Record<string, unknown> | undefined) {
    if (!this.known.has(path)) return false;
    const before = this.known.get(path);
    const now = saysCharacter(frontmatter);
    this.known.set(path, now);
    return before === false && now;
  }

  renamed(oldPath: string, path: string): void {
    if (!this.known.has(oldPath)) return;
    this.known.set(path, this.known.get(oldPath) ?? null);
    this.known.delete(oldPath);
  }

  deleted(path: string): void {
    this.known.delete(path);
  }
}

/** Where a note's text after its properties starts (0 without any). */
export function bodyStart(text: string): number {
  const match = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u.exec(text);
  return match ? match[0].length : 0;
}

/** Split a note into its properties block (YAML only) and its text. */
export function splitProperties(text: string): {
  yaml: string;
  body: string;
} {
  const start = bodyStart(text);
  if (start === 0) return { yaml: "", body: text };
  const block = text.slice(0, start);
  const yaml = block
    .replace(/^---\r?\n/u, "")
    .replace(/\r?\n---[ \t]*(?:\r?\n)?$/u, "");
  return { yaml, body: text.slice(start) };
}

/** Nothing written yet: only blank lines and tags (#character). */
export function isBlankBody(body: string): boolean {
  return body.replace(/(^|\s)#[^\s#]+/gu, " ").trim() === "";
}

/**
 * The note with the template's text added: in place of a blank body, or
 * below what's there with a blank line between.
 */
export function addTemplateBody(text: string, templateBody: string): string {
  const start = bodyStart(text);
  const head = text.slice(0, start);
  const body = text.slice(start);
  const added = templateBody.replace(/^\s*\n/u, "").replace(/\s*$/u, "\n");
  if (body.trim() === "") return `${head}${start > 0 ? "\n" : ""}${added}`;
  return `${head}${body.replace(/\s*$/u, "")}\n\n${added}`;
}

/** The character a note is about, from its properties or its name. */
export function characterFromNote(
  basename: string,
  frontmatter: Record<string, unknown> | undefined,
): { character: string; project: string } {
  const named = /^(.*?)\s*\(Character in (.+)\)$/u.exec(basename);
  const fromProperty =
    typeof frontmatter?.character === "string"
      ? frontmatter.character.trim()
      : "";
  return {
    character: fromProperty || (named?.[1] ?? basename).trim(),
    project: named?.[2]?.trim() ?? "",
  };
}
