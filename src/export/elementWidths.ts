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

/** Default and allowed widths, in characters, of dialogue and wrylies (#433). */
export const DIALOGUE_WIDTH = { default: 35, min: 20, max: 50 };
export const WRYLY_WIDTH = { default: 25, min: 15, max: 46 };

/** The writer's widths for dialogue and wrylies, in characters (#433). */
export interface ElementWidths {
  dialogue?: number;
  parenthetical?: number;
}

/** A width setting kept to whole characters inside its range. */
export function clampWidth(
  value: number | undefined,
  range: { default: number; min: number; max: number },
): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    return range.default;
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}
