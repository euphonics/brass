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
import { stripThreads } from "./threads";

/*
 * The one set of rules for what kind of screenplay line a line is. The editor
 * layout, the parser (suggestions, statistics, checks, export), Smart Tab and
 * the character cue checks all use these, so they agree.
 */

/** What kind of screenplay line a line is. */
export type LineKind =
  | "scene-heading"
  | "action"
  | "character"
  | "parenthetical"
  | "dialogue"
  | "transition"
  | "centered"
  | "lyric"
  | "page-break"
  | "note";

const SCENE_HEADING = /^(?:INT|EXT|EST|INT\.\/EXT|INT\/EXT|I\/E)(?:\.|\s)/iu;
const HAS_LETTER = /\p{L}/u;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;
/** Transitions written without ">" that end in something other than "TO:". */
const FADE_TRANSITION = /^FADE (?:IN:|OUT\.|TO BLACK\.)$/u;
/** Lines that are something else, never a character cue. */
const NOT_A_CUE = /^(?:!|>|#|=|~|\[\[|\/\*|%%)/u;
const CUE_EXTENSIONS = /(?:\s+\([^)]*\))+\s*$/u;
/** Closed extensions, if any, then one still open: " (V.O.) (CONT". */
const OPEN_EXTENSION = /(?:\s+\([^)]*\))*\s*\([^()]*$/u;
const ENDS_IN_PUNCTUATION = /[.!?,;:\u2026\u2013\u2014-]$/u;
const DUAL_DIALOGUE_CARET = /\s*\^\s*$/u;

const SLASH = 47; // "/"
const STAR = 42; // "*"

/**
 * Where a line comment starts: "//" at the start of the line or after a
 * space ("Dialogue. // note"), outside a boneyard ("/* ... *\/"). A
 * Brass addition to Fountain: the comment is shown faded and isn't
 * part of the script. "https://" isn't a comment (no space before "//").
 * `inBoneyard` says whether the line starts inside a boneyard; the result
 * says whether it ends inside one.
 */
export function findLineComment(
  line: string,
  inBoneyard = false,
): { at: number | null; inBoneyard: boolean } {
  // Most lines have no "/" at all: nothing to find (and a boneyard that
  // started above can only close with "*/").
  if (!line.includes("/")) return { at: null, inBoneyard };
  let open = inBoneyard;
  for (let index = 0; index < line.length - 1; index += 1) {
    const first = line.charCodeAt(index);
    const second = line.charCodeAt(index + 1);
    if (open) {
      if (first === STAR && second === SLASH) {
        open = false;
        index += 1;
      }
    } else if (first === SLASH && second === STAR) {
      open = true;
      index += 1;
    } else if (
      first === SLASH &&
      second === SLASH &&
      (index === 0 || /\s/u.test(line[index - 1] ?? ""))
    ) {
      return { at: index, inBoneyard: false };
    }
  }
  return { at: null, inBoneyard: open };
}

/** `line` without its line comment (see `findLineComment`). */
export function stripLineComment(line: string): string {
  const { at } = findLineComment(line);
  return at === null ? line : line.slice(0, at).trimEnd();
}

function isBlank(line: string | undefined): boolean {
  return line === undefined || line.trim() === "";
}

/**
 * Index of the line that closes the front matter at the top ("---" ...
 * "---"), or -1 when there is none or it is never closed.
 */
export function frontmatterEnd(lines: readonly string[]): number {
  if (lines[0]?.replace(/^\uFEFF/u, "").trim() !== "---") return -1;
  return lines.findIndex((line, index) => index > 0 && line.trim() === "---");
}

/** "INT. KITCHEN - DAY", or forced with a dot: ".FLASHBACK". */
export function isSceneHeading(line: string): boolean {
  const text = line.trim();
  if (text.startsWith("!")) return false;
  // A forced heading is "." and then anything but another "." (an
  // ellipsis) or a space: ".KITCHEN", ".(FLASHBACK)".
  return /^\.(?![.\s])/u.test(text) || SCENE_HEADING.test(text);
}

/** How far up `isSceneHeadingWhereItStands` looks for its block's start. */
const BLOCK_LOOKBACK = 200;

/**
 * Whether a line that reads as a scene heading on its own (".KITCHEN",
 * "INT. HOUSE") is one where it stands. Not right under a cue, wryly or
 * dialogue with no blank line between: there it is part of the speech
 * (".SICK OF IT." under "(beat)" is dialogue). `lineAbove(1)` is the
 * line right above, `lineAbove(2)` the one above that, undefined past the
 * top. Only the block above is read (up to the first blank line), so the
 * cost is the length of the speech, not the note.
 */
export function isSceneHeadingWhereItStands(
  line: string,
  lineAbove: (distance: number) => string | undefined,
): boolean {
  if (!isSceneHeading(line)) return false;
  const above: string[] = [];
  for (let distance = 1; distance <= BLOCK_LOOKBACK; distance += 1) {
    const text = lineAbove(distance);
    if (text === undefined || text.trim() === "") break;
    above.unshift(text);
  }
  if (above.length === 0) return true;
  const kinds = classifyLines([...above, line], { frontmatter: false });
  return kinds[kinds.length - 1] === "scene-heading";
}

/**
 * Forced transition line: "> CUT TO:". Not centered text ("> THE END <")
 * and not an Obsidian callout ("> [!note]").
 */
export function isForcedTransition(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.startsWith(">") &&
    !trimmed.endsWith("<") &&
    !/^>\s*\[!/u.test(trimmed)
  );
}

/**
 * Whether line `index` (0-based) goes on with an Obsidian callout: a ">"
 * line with only ">" lines between it and a "> [!type]" line above (#438).
 * Looks up only through the callout's own lines.
 */
export function continuesCallout(
  lines: readonly string[],
  index: number,
): boolean {
  if (!(lines[index] ?? "").trim().startsWith(">")) return false;
  for (let at = index - 1; at >= 0; at -= 1) {
    const text = (lines[at] ?? "").trim();
    if (!text.startsWith(">")) return false;
    if (/^>[\s>]*\[!/u.test(text)) return true;
  }
  return false;
}

/** A transition: forced with ">", or all caps and ending in "TO:". */
export function isTransitionText(text: string): boolean {
  const trimmed = text.trim();
  if (isForcedTransition(trimmed)) return true;
  return (
    trimmed.endsWith("TO:") &&
    UPPERCASE_LETTER.test(trimmed) &&
    !LOWERCASE_LETTER.test(trimmed)
  );
}

/** Markdown heading or Fountain section: "# Act One", "## Sequence". */
export function isMarkdownHeading(text: string): boolean {
  return /^#{1,6}\s+\S/u.test(text.trim());
}

/** Centered text: "> THE END <". */
export function isCenteredText(text: string): boolean {
  return /^>.*<$/u.test(text.trim());
}

/** "> THE END <" -> "THE END". */
export function centeredContent(text: string): string {
  return text.trim().replace(/^>\s*/u, "").replace(/\s*<$/u, "");
}

export interface CharacterCue {
  /** The name without "@", extensions or "^": "JANE". */
  name: string;
  /** Everything in brackets after the name: "(V.O.) (CONT'D)". */
  extension: string | null;
}

/**
 * The character cue on a line, or null when the line can't be one. A cue is
 * a name in capitals, or any name forced with "@". Extensions may be in any
 * case ("JANE (v.o.)"). Sluglines, transitions and other marked lines are
 * never cues. Whether a cue line really is a cue also depends on the lines
 * around it; see `classifyLines`.
 */
export function characterCue(line: string): CharacterCue | null {
  const text = line.trim();
  const forced = text.startsWith("@");
  // Fast path for most lines (action, dialogue): a lowercase letter before
  // any "(" is in the name, so this can't be a cue. Same result as the
  // checks below, without running them.
  if (!forced) {
    const paren = text.indexOf("(");
    if (LOWERCASE_LETTER.test(paren === -1 ? text : text.slice(0, paren)))
      return null;
  }
  const candidate = (forced ? text.slice(1) : text)
    .replace(DUAL_DIALOGUE_CARET, "")
    .trim();
  // "@" forces a cue whatever the name ("@123", "@???"); without it a cue
  // needs a letter.
  if (!candidate || (!forced && !HAS_LETTER.test(candidate))) return null;
  if (!forced) {
    if (NOT_A_CUE.test(candidate)) return null;
    if (isSceneHeading(candidate) || isTransitionText(candidate)) return null;
    if (FADE_TRANSITION.test(candidate)) return null;
  }
  const extensionMatch = CUE_EXTENSIONS.exec(candidate);
  const extension = extensionMatch?.[0].trim() ?? null;
  // An extension still being typed, with no ")" yet ("JEN (V.O."), keeps
  // the line a cue, but isn't an extension until it is closed.
  const open = extensionMatch ? null : OPEN_EXTENSION.exec(candidate);
  const name = extensionMatch
    ? candidate.slice(0, extensionMatch.index).trim()
    : open
      ? candidate.slice(0, open.index).trim()
      : candidate;
  if (!name) return null;
  if (
    !forced &&
    (!UPPERCASE_LETTER.test(name) || LOWERCASE_LETTER.test(name))
  ) {
    return null;
  }
  // A line in capitals ending in punctuation ("BANG!", "SILENCE.") is
  // action, not a name. An extension after the name is fine: "JEN (V.O.)".
  if (!forced && ENDS_IN_PUNCTUATION.test(name)) return null;
  return { name, extension };
}

/** Character cue text: all caps (or forced with @), not a heading or transition. */
export function looksLikeCharacterCue(text: string): boolean {
  return characterCue(text) !== null;
}

/** A speech line in brackets, closed or still being typed: "(beat)", "(whis". */
function isParentheticalText(text: string): boolean {
  return text.startsWith("(") && (text.endsWith(")") || !text.includes(")"));
}

export interface ClassifyOptions {
  /**
   * The line the cursor is on (0-based), or -1. A cue being typed shows as a
   * cue before its dialogue exists, and the empty line being typed on takes
   * the column it is about to get.
   */
  cursorLine?: number;
  /** A line the writer set to an element (Shift+Tab, "Set line to …"). */
  forced?: { line: number; kind: LineKind } | null;
  /** Skip front matter at the top. Off when it has already been removed. */
  frontmatter?: boolean;
}

/**
 * The kind of every line of a Fountain document. `null` means the line is not
 * part of the script: blank lines, front matter, Markdown headings and
 * sections, tag lines and callouts.
 */
export function classifyLines(
  lines: readonly string[],
  options: ClassifyOptions = {},
): (LineKind | null)[] {
  const cursorLine = options.cursorLine ?? -1;
  const forced = options.forced ?? null;
  const kinds: (LineKind | null)[] = new Array<LineKind | null>(
    lines.length,
  ).fill(null);
  const firstContentLine =
    options.frontmatter === false ? 0 : frontmatterEnd(lines) + 1;
  let inDialogue = false;
  let inBoneyard = false;
  let inComment = false;
  let inNote = false;
  // Inside an Obsidian callout ("> [!note]" and the ">" lines under it).
  let inCallout = false;
  // An open ``` or ~~~ fence: its marker, and whether it is ```fountain.
  let fence: { marker: string; fountain: boolean } | null = null;
  // The line just before was a fence: the next line starts a block.
  let afterFence = false;

  for (let index = firstContentLine; index < lines.length; index += 1) {
    let text = (lines[index] ?? "").trim();
    // The ">" lines of a callout are Obsidian's, not transitions (#438).
    if (inCallout) {
      if (text.startsWith(">")) continue;
      inCallout = false;
    }

    // Fenced code blocks aren't script: their lines (and the fences) keep
    // Obsidian's look. Only a ```fountain block is laid out, as a script
    // of its own.
    if (fence === null && !inBoneyard && !inComment) {
      const open = /^(`{3,}|~{3,})\s*([^\s`]*)/u.exec(text);
      if (open) {
        fence = {
          marker: open[1] ?? "```",
          fountain: (open[2] ?? "").toLowerCase() === "fountain",
        };
        inDialogue = false;
        afterFence = true;
        continue;
      }
    } else if (fence !== null) {
      const closes =
        text.length >= fence.marker.length &&
        text === (fence.marker[0] ?? "`").repeat(text.length);
      if (closes) {
        fence = null;
        inDialogue = false;
        afterFence = true;
        continue;
      }
      if (!fence.fountain) continue;
    }
    const followsFence = afterFence;
    afterFence = false;

    // A note "[[ ... ]]" over several lines. It ends at "]]", or at an
    // empty line (a line of two spaces keeps it going), as in Fountain.
    if (inNote) {
      if (text === "" && !/^ {2,}$/u.test(lines[index] ?? "")) {
        inNote = false;
      } else {
        kinds[index] = "note";
        if (text.includes("]]")) inNote = false;
        continue;
      }
    } else if (
      !inBoneyard &&
      !inComment &&
      text.startsWith("[[") &&
      !text.includes("]]")
    ) {
      kinds[index] = "note";
      inNote = true;
      continue;
    }

    // Boneyard /* ... */ and Obsidian %% ... %% comments can span lines.
    if (
      inBoneyard ||
      inComment ||
      text.startsWith("/*") ||
      text.startsWith("%%")
    ) {
      kinds[index] = "note";
      if (inComment) {
        if (text.endsWith("%%")) inComment = false;
        inDialogue = false;
      } else if (inBoneyard) {
        if (text.endsWith("*/")) inBoneyard = false;
        inDialogue = false;
      } else {
        const opener = text.startsWith("%%") ? "%%" : "/*";
        const closer = opener === "%%" ? "%%" : "*/";
        const oneLine = text.length >= 4 && text.endsWith(closer);
        // A one-line comment inside a speech doesn't end it.
        if (!oneLine) {
          if (opener === "%%") inComment = true;
          else inBoneyard = true;
          inDialogue = false;
        }
      }
      continue;
    }

    if (forced !== null && index === forced.line) {
      // A dialogue line that now starts with "(" is a wryly, as in Fade In.
      kinds[index] =
        forced.kind === "dialogue" && isParentheticalText(text)
          ? "parenthetical"
          : forced.kind;
      if (forced.kind === "character") inDialogue = true;
      else if (forced.kind !== "parenthetical" && forced.kind !== "dialogue") {
        inDialogue = false;
      }
      continue;
    }

    // A line comment ("// note") isn't script: a line that is only a
    // comment is a note and doesn't end a speech; otherwise the line is
    // read without it ("JEN // note" is still a cue).
    {
      const comment = findLineComment(lines[index] ?? "").at;
      if (comment !== null) {
        const before = (lines[index] ?? "").slice(0, comment).trim();
        if (before === "") {
          kinds[index] = "note";
          continue;
        }
        text = before;
      }
    }
    // Threads ("[&name]") aren't script either: a line holding only threads
    // is a note; otherwise the line is read without them.
    if (text.includes("[&")) {
      const without = stripThreads(text).trim();
      if (without === "") {
        kinds[index] = "note";
        continue;
      }
      text = without;
    }

    // A line of two or more spaces inside a speech keeps it going
    // (Fountain's way to put a blank line in dialogue).
    if (inDialogue && text === "" && /^ {2,}$/u.test(lines[index] ?? "")) {
      kinds[index] = "dialogue";
      continue;
    }

    if (text === "") {
      // The empty line being typed on: right under a cue or a wryly it is
      // the dialogue line; after a speech and a blank line, with nothing
      // right below, it is where the next cue goes. (With text right below,
      // a cue there would turn that text into its dialogue.)
      if (index === cursorLine) {
        const previous = kinds[index - 1];
        const beforeBlank = kinds[index - 2];
        if (previous === "character" || previous === "parenthetical") {
          kinds[index] = "dialogue";
        } else if (
          isBlank(lines[index - 1]) &&
          isBlank(lines[index + 1]) &&
          (beforeBlank === "dialogue" || beforeBlank === "parenthetical")
        ) {
          kinds[index] = "character";
        }
      }
      inDialogue = false;
      continue;
    }

    const startsBlock =
      index === firstContentLine || followsFence || isBlank(lines[index - 1]);

    // A "# heading" always ends a speech, even with no blank line before it.
    if (inDialogue && isMarkdownHeading(text)) inDialogue = false;

    if (inDialogue) {
      kinds[index] = isParentheticalText(text) ? "parenthetical" : "dialogue";
      continue;
    }

    if (/^={3,}$/u.test(text)) {
      kinds[index] = "page-break";
      continue;
    }
    // Markdown headings, Fountain sections and tag lines aren't script.
    if (text.startsWith("#") || isMarkdownHeading(text)) continue;
    // Synopses ("= ...") and notes ("[[...]]").
    if (/^=(?!=)/u.test(text) || /^\[\[.*\]\]$/u.test(text)) {
      kinds[index] = "note";
      continue;
    }
    if (/^>[\s>]*\[!/u.test(text)) {
      inCallout = true;
      continue;
    }
    if (isCenteredText(text)) {
      kinds[index] = "centered";
      continue;
    }
    if (text.startsWith("~")) {
      kinds[index] = "lyric";
      continue;
    }
    if (text.startsWith("!")) {
      kinds[index] = "action";
      continue;
    }
    if (isSceneHeading(text)) {
      kinds[index] = "scene-heading";
      continue;
    }
    if (isForcedTransition(text) || (startsBlock && isTransitionText(text))) {
      kinds[index] = "transition";
      continue;
    }
    if (
      startsBlock &&
      characterCue(text) !== null &&
      // A cue needs a line under it. A cue just picked or ended with Enter,
      // with the cursor on the empty line below, counts before its
      // dialogue is typed. While it is typed, a line in capitals stays
      // action ("INTENSE MUSIC", "BOB"): the editor moves it to the cue's
      // column once the character list shows it. A forced "@name" counts
      // at once.
      (!isBlank(lines[index + 1]) ||
        (index === cursorLine && /^@./u.test(text)) ||
        index + 1 === cursorLine)
    ) {
      kinds[index] = "character";
      inDialogue = true;
      continue;
    }
    kinds[index] = "action";
  }
  return kinds;
}
