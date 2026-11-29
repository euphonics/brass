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

export type ScreenplayElementType =
  | "scene-heading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition"
  | "centered"
  /** A "~" line, shown in italics; the "~" isn't part of the text. */
  | "lyric";

export interface ScreenplayElement {
  type: ScreenplayElementType;
  text: string;
  line: number;
  characterExtension?: string;
  /** A cue ending in "^": this speech sits beside the one before it. */
  dual?: boolean;
  /** A "===" line came before it: it starts a new page. */
  pageBreakBefore?: boolean;
}

export interface ScreenplayDocument {
  elements: ScreenplayElement[];
  blankLines: number;
  titlePage?: ScreenplayTitlePage;
}

export interface ScreenplayTitlePage {
  title: string;
  credit?: string;
  author?: string;
  source?: string;
  draftDate?: string;
  contact?: string;
}

export type PageSize = "us-letter" | "a4";

export interface PageEstimate {
  pages: number;
  formattedLines: number;
}

export interface PageEstimationOptions {
  pageSize: PageSize;
}

export interface PageEstimator {
  estimate(
    document: ScreenplayDocument,
    options: PageEstimationOptions,
  ): PageEstimate;
}

export interface CharacterUsage {
  name: string;
  dialogueBlocks: number;
}

export interface Usage {
  value: string;
  count: number;
  lastUsedPosition: number;
}

export interface ScreenplayIndex {
  characters: Usage[];
  locations: Usage[];
  timesOfDay: Usage[];
  /** Times used as a whole forced heading, e.g. ".LATER". */
  standaloneTimes: Usage[];
  /** Slug modifiers, e.g. FLASHBACK in "EXT. HIGHWAY - DAY (FLASHBACK)". */
  slugModifiers: Usage[];
  parentheticals: Usage[];
  transitions: Usage[];
  /**
   * Groups of characters written in action ("Jen and Blake", "Jen, Blake,
   * and George"), as written, for "+" lists (#255).
   */
  characterGroups?: Usage[];
  /** The time of day last used with each location, keyed in capitals. */
  lastTimeByLocation?: Record<string, string>;
  /**
   * The whole slug last used with each location, after the scene type
   * ("KITCHEN - NIGHT (FLASHBACK)"), keyed in capitals.
   */
  lastSlugByLocation?: Record<string, string>;
}

export interface ScreenplayStatistics {
  scenes: number;
  words: number;
  characters: CharacterUsage[];
  locations: string[];
  dialogueBlocks: number;
  actionBlocks: number;
  estimatedPages: number;
  /** Whole pages in the PDF, without its title page, once counted. */
  printedPages?: number;
  estimatedRuntimeMinutes: number;
}
