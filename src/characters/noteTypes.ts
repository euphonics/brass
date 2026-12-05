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

import { pageKind } from "./catalogue";

/*
 * Note types (#425): character, outline, boneyard and the writer's own. A
 * note says its type with `brass: <id>`, or with the type's tag in its tags
 * property. Each type has a tab emoji and a template that Brass adds when a
 * note becomes that type. Only the `brass` property turns on what outlines
 * and boneyards do in a script; their tags give the emoji and template.
 */

export interface NoteTypeDef {
  /** The value of `brass:` (research → `brass: research`). */
  id: string;
  /** What the writer calls it, in menus. */
  name: string;
  emoji: string;
  /** Template note's path or name; empty for none. */
  template: string;
  /** Tag that marks the type, without #; empty for none. */
  tag: string;
}

/** Types Brass has its own features for: they can't be removed or renamed. */
export const BUILT_IN_TYPES = ["character", "outline", "boneyard"] as const;

/** `brass` values that are something else, never a note type. */
const RESERVED_IDS = new Set(["screenplay-project", "script", "screenplay"]);

export const PRESET_NOTE_TYPES: readonly NoteTypeDef[] = [
  {
    id: "character",
    name: "Character",
    emoji: "🧍",
    template: "",
    tag: "character",
  },
  { id: "outline", name: "Outline", emoji: "📄", template: "", tag: "outline" },
  {
    id: "boneyard",
    name: "Boneyard",
    emoji: "🦴",
    template: "",
    tag: "boneyard",
  },
  {
    id: "research",
    name: "Research",
    emoji: "🔎",
    template: "",
    tag: "research",
  },
  {
    id: "beat-sheet",
    name: "Beat sheet",
    emoji: "📋",
    template: "",
    tag: "beat-sheet",
  },
  {
    id: "one-pager",
    name: "One pager",
    emoji: "📃",
    template: "",
    tag: "one-pager",
  },
];

export function isBuiltInType(id: string): boolean {
  return (BUILT_IN_TYPES as readonly string[]).includes(id);
}

/** "Beat Sheet" → "beat-sheet": what goes after `brass:`. */
export function noteTypeId(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "");
}

/** A tag as typed ("#Beat sheet") → "beat-sheet"; empty for none. */
export function noteTypeTag(text: string): string {
  return text
    .trim()
    .replace(/^#+/u, "")
    .replace(/\s+/gu, "-")
    .replace(/[^\p{L}\p{N}_/-]/gu, "");
}

/** What's wrong with a type's id, or null. */
export function noteTypeIdProblem(
  id: string,
  types: readonly NoteTypeDef[],
  self: number,
): string | null {
  if (id === "") return "Give the type a name.";
  if (RESERVED_IDS.has(id)) return `Brass already uses brass: ${id}.`;
  if (types.some((type, at) => at !== self && type.id === id))
    return `There's already a type called ${id}.`;
  return null;
}

function stringValues(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

/** Whether the note's tags property has `tag` (or a tag inside it). */
function hasTag(
  frontmatter: Record<string, unknown> | undefined,
  tag: string,
): boolean {
  const wanted = tag.toLowerCase();
  return [frontmatter?.tags, frontmatter?.tag]
    .flatMap(stringValues)
    .flatMap((value) => value.split(/[\s,]+/u))
    .map((value) => value.replace(/^#/u, "").toLowerCase())
    .some((value) => value === wanted || value.startsWith(`${wanted}/`));
}

/**
 * The note's type from its own properties: its `brass` value if that's a
 * type, else the first type whose tag it has. Null when `brass` says it's
 * something else (a project) or nothing matches.
 */
export function noteTypeOf(
  frontmatter: Record<string, unknown> | undefined,
  types: readonly NoteTypeDef[],
): string | null {
  const kind = pageKind(frontmatter);
  const said = typeof kind === "string" ? kind.trim().toLowerCase() : "";
  if (said !== "") {
    return types.some((type) => type.id === said) || isBuiltInType(said)
      ? said
      : null;
  }
  return (
    types.find((type) => type.tag && hasTag(frontmatter, type.tag))?.id ?? null
  );
}

/**
 * Saved note types, made safe: each built-in type is there once, ids are
 * unique, and an old setting's emoji or template carries over.
 */
export function normalizeNoteTypes(
  stored: unknown,
  carried: Record<string, Partial<NoteTypeDef> | undefined> = {},
): NoteTypeDef[] {
  const fromStored = Array.isArray(stored)
    ? (stored as unknown[])
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          id: noteTypeId(typeof item.id === "string" ? item.id : ""),
          name: typeof item.name === "string" ? item.name.trim() : "",
          emoji: typeof item.emoji === "string" ? item.emoji.trim() : "",
          template:
            typeof item.template === "string" ? item.template.trim() : "",
          tag: noteTypeTag(typeof item.tag === "string" ? item.tag : ""),
        }))
    : PRESET_NOTE_TYPES.map((type) => ({ ...type, ...carried[type.id] }));
  const seen = new Set<string>();
  const types: NoteTypeDef[] = [];
  for (const type of fromStored) {
    if (type.id === "" || RESERVED_IDS.has(type.id) || seen.has(type.id))
      continue;
    seen.add(type.id);
    types.push({ ...type, name: type.name || type.id });
  }
  for (const id of BUILT_IN_TYPES) {
    if (seen.has(id)) continue;
    const preset = PRESET_NOTE_TYPES.find((type) => type.id === id);
    if (preset) types.splice(BUILT_IN_TYPES.indexOf(id), 0, { ...preset });
  }
  return types;
}

/** The template set for a type ("" for none). */
export function typeTemplate(
  types: readonly NoteTypeDef[],
  id: string,
): string {
  return types.find((type) => type.id === id)?.template ?? "";
}
