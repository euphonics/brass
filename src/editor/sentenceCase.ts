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

import { characterCue, looksLikeCharacterCue } from "../screenplay/lines";
import { capitalizeSentenceStart } from "./smartTab";
import { variableRanges } from "./variables";

/*
 * Sentence case for a line in capitals that stops being a character (#390):
 * "HELIOS GRINS." set to action becomes "Helios grins."
 */

/** Which lines in the character column change. */
export type SentenceCaseLines = "no-dialogue" | "all" | "not-names";

export const SENTENCE_CASE_LINES_LABELS: Record<SentenceCaseLines, string> = {
  "no-dialogue": "Lines with no dialogue under them",
  all: "Every line",
  "not-names": "Only lines that can't be a name",
};

export function isSentenceCaseLines(
  value: unknown,
): value is SentenceCaseLines {
  return typeof value === "string" && value in SENTENCE_CASE_LINES_LABELS;
}

export interface SentenceCaseOptions {
  lines: SentenceCaseLines;
  /** Keep the capitals of the script's character names. */
  keepNames: boolean;
  /** What starts a variable ("$"). */
  variablePrefix: string;
}

/** Links, threads and web addresses. */
const LINKS = /\[\[[^\]]*\]\]|\[&[^\]]*\]|\bhttps?:\/\/\S+/giu;

/** The parts of `text` whose case matters: links, threads and variables. */
function keptRanges(
  text: string,
  variablePrefix: string,
): { from: number; to: number }[] {
  const links = [...text.matchAll(LINKS)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
  return [...links, ...variableRanges(text, 0, variablePrefix)];
}

/** The names on a cue, one by one: "JEN AND BLAKE (O.S.)" -> JEN, BLAKE. */
function namesOnCue(cue: string): string[] {
  return (characterCue(cue)?.name ?? "")
    .split(/\s*[,&/]\s*|\s+and\s+/iu)
    .map((name) => name.trim())
    .filter((name) => /\p{L}/u.test(name));
}

/**
 * `text` in sentence case, or null when it isn't all in capitals. Links,
 * threads and variables stay as they are. `cues` are the cues whose names
 * keep their capitals ("Blake").
 */
export function sentenceCase(
  text: string,
  cues: readonly string[] = [],
  variablePrefix = "$",
): string | null {
  const kept = keptRanges(text, variablePrefix);
  const isKept = (at: number): boolean =>
    kept.some(({ from, to }) => at >= from && at < to);
  const own = [...text.matchAll(/\p{L}/gu)].filter(
    ({ index }) => !isKept(index),
  );
  if (
    !own.some(([letter]) => /\p{Lu}/u.test(letter)) ||
    own.some(([letter]) => /\p{Ll}/u.test(letter))
  )
    return null;

  // Each word of a name, where the whole name is there. (No lookbehind:
  // older iPhones can't read it.)
  const capitals = new Set<number>();
  const isWord = (at: number): boolean => /[\p{L}\p{N}]/u.test(text.charAt(at));
  for (const name of new Set(cues.flatMap(namesOnCue))) {
    const wanted = name.toLocaleUpperCase();
    let found = text.indexOf(wanted);
    for (; found >= 0; found = text.indexOf(wanted, found + wanted.length)) {
      const end = found + wanted.length;
      if ((found > 0 && isWord(found - 1)) || isWord(end)) continue;
      for (const word of wanted.matchAll(/[\p{L}\p{N}'’]+/gu))
        capitals.add(found + word.index);
    }
  }

  let result = "";
  let started = false;
  let at = 0;
  for (const letter of text) {
    if (isKept(at)) {
      result += letter;
      started = true;
    } else if (!/\p{L}/u.test(letter)) {
      result += letter;
    } else {
      const lower = letter.toLocaleLowerCase();
      result +=
        !started || capitals.has(at)
          ? letter
          : (capitalizeSentenceStart(result, lower) ?? lower);
      started = true;
    }
    at += letter.length;
  }
  return result;
}

/** Whether the setting covers this line in the character column. */
export function changesToSentenceCase(
  text: string,
  hasDialogue: boolean,
  lines: SentenceCaseLines,
): boolean {
  if (lines === "all") return true;
  return lines === "no-dialogue" ? !hasDialogue : !looksLikeCharacterCue(text);
}
