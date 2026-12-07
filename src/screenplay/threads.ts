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

/*
 * Threads, a Brass addition to Fountain: `[&zosia red herring]` marks a
 * line as part of a named thread. Every `[&…]` with the same name, in any
 * note, belongs to the same thread; clicking one goes to the next. Threads
 * aren't script: the preview, page count and exports leave them out.
 * `[&name|text]` (#289) is the same thread shown with its text, like a
 * wikilink's alias: the text stays in the script and in exports.
 */

/** One `[&name]` in a text: offsets of the whole token, and its name. */
export interface ThreadMark {
  from: number;
  to: number;
  name: string;
  key: string;
  /** The text after "|" (`[&gun|the pistol]`), shown and exported. */
  alias?: string;
  /** `[&gun|]`: a "|" with nothing after it shows the spool only (#295). */
  hidden?: boolean;
}

const THREAD = /\[&([^\]\n]+)\]/gu;

/** The name a thread is matched by: case and extra spaces don't count. */
export function threadKey(name: string): string {
  return name.trim().replace(/\s+/gu, " ").toLocaleLowerCase();
}

/** Every `[&name]` in `text`, in order. Empty names don't count. */
export function findThreads(text: string): ThreadMark[] {
  const marks: ThreadMark[] = [];
  if (!text.includes("[&")) return marks;
  for (const match of text.matchAll(THREAD)) {
    const inner = match[1] ?? "";
    const pipe = inner.indexOf("|");
    const name = (pipe === -1 ? inner : inner.slice(0, pipe))
      .trim()
      .replace(/\s+/gu, " ");
    if (name === "") continue;
    const alias = pipe === -1 ? "" : inner.slice(pipe + 1).trim();
    const from = match.index;
    marks.push({
      from,
      to: from + match[0].length,
      name,
      key: threadKey(name),
      ...(alias !== "" ? { alias } : {}),
      ...(pipe !== -1 && alias === "" ? { hidden: true } : {}),
    });
  }
  return marks;
}

/**
 * `line` without its threads, and the spaces before each one, so
 * `Text.[&x]` and `Text. [&x]` both give `Text.`. A thread at the start of
 * the line takes the spaces after it instead. A thread with text
 * (`[&gun|the pistol]`) leaves its text in place.
 */
export function stripThreads(line: string): string {
  if (!line.includes("[&")) return line;
  return line
    .replace(/\[&[^\]\n|]*\|([^\]\n]*\S[^\]\n]*)\]/gu, (_, text: string) =>
      text.trim(),
    )
    .replace(/^[ \t]*\[&[^\]\n]*[^\]\n\s][^\]\n]*\][ \t]*/u, "")
    .replace(/[ \t]*\[&[^\]\n]*[^\]\n\s][^\]\n]*\]/gu, "");
}

/** Whether `line` holds a thread and nothing else. */
export function onlyThreads(line: string): boolean {
  return line.includes("[&") && stripThreads(line).trim() === "";
}

/**
 * `source` with every thread taken out, for exports. A line that held only
 * threads goes, so it leaves no extra blank line. `kept`, if given,
 * gets which line of `source` each line of the result is (#385).
 */
export function stripThreadsFromSource(
  source: string,
  kept: number[] = [],
): string {
  const lines = source.split("\n");
  if (!source.includes("[&")) {
    for (const index of lines.keys()) kept.push(index);
    return source;
  }
  const out: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (onlyThreads(line)) {
      // On its own block: one of the blank lines around it goes too.
      const blankBefore = out.length > 0 && out[out.length - 1]?.trim() === "";
      if (blankBefore && (lines[index + 1] ?? "x").trim() === "") index += 1;
      continue;
    }
    out.push(stripThreads(line));
    kept.push(index);
  }
  return out.join("\n");
}
