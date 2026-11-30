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
 * Each project's character folder (#392): every file in it, at any depth,
 * shows the character icon. Kept as project folder -> character folder,
 * both whole paths, so knowing whether a note is in one only compares
 * paths: no folder is ever opened and no link followed.
 */

export type CharacterFolders = Record<string, string>;

/** The stored setting, without anything that isn't a pair of paths. */
export function normalizeCharacterFolders(value: unknown): CharacterFolders {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" && entry[1].startsWith(`${entry[0]}/`),
    ),
  );
}

export function inCharacterFolder(
  path: string,
  folders: CharacterFolders,
): boolean {
  return Object.values(folders).some((folder) => path.startsWith(`${folder}/`));
}

/**
 * The folders after `oldPath` was renamed or moved, or null when nothing
 * changes. A character folder moved out of its project is no longer its.
 */
export function renameCharacterFolders(
  folders: CharacterFolders,
  oldPath: string,
  newPath: string,
): CharacterFolders | null {
  const move = (path: string): string =>
    path === oldPath || path.startsWith(`${oldPath}/`)
      ? newPath + path.slice(oldPath.length)
      : path;
  const moved = Object.entries(folders).map(([project, folder]) => [
    move(project),
    move(folder),
  ]);
  return JSON.stringify(moved) === JSON.stringify(Object.entries(folders))
    ? null
    : normalizeCharacterFolders(Object.fromEntries(moved));
}
