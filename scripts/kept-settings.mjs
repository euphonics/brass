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

// The writer's own settings that a Notes install keeps when it resets the
// rest (install-vault.mjs): these fit how they work and how they organize
// their notes. Add one only when the writer asks.

/** The settings to keep from `stored` (the saved data.json). */
export function keptSettings(stored) {
  const kept = {};
  if (typeof stored !== "object" || stored === null) return kept;
  // Which commands show in the command palette (#296).
  const { commandVisibility } = stored;
  if (
    typeof commandVisibility === "object" &&
    commandVisibility !== null &&
    Object.keys(commandVisibility).length > 0
  )
    kept.commandVisibility = commandVisibility;
  // Project notes (#380). An empty one is a choice too.
  for (const key of ["projectNoteGroups", "projectNoteExcludedTags"])
    if (typeof stored[key] === "string") kept[key] = stored[key];
  return kept;
}
