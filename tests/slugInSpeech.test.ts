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

import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPLETION_PREFERENCES,
  getScreenplayCompletionPlan,
} from "../src/editor/completionEngine";
import { isSceneHeadingWhereItStands } from "../src/screenplay/lines";

// #435: "." typed at the start of a line right under a wryly is dialogue,
// not a forced slugline.

function where(lines: string[]): boolean {
  const line = lines[lines.length - 1] ?? "";
  return isSceneHeadingWhereItStands(
    line,
    (distance) => lines[lines.length - 1 - distance],
  );
}

describe("isSceneHeadingWhereItStands (#435)", () => {
  it("is dialogue under a wryly, a cue or dialogue", () => {
    expect(where(["JEN", "I'm...", "(beat)", ".sick of it"])).toBe(false);
    expect(where(["JEN", ".sick of it"])).toBe(false);
    expect(where(["JEN", "I'm...", "."])).toBe(false);
  });

  it("is a slugline after a blank line or at the top", () => {
    expect(where(["JEN", "Hi.", "", ".KITCHEN"])).toBe(true);
    expect(where([".KITCHEN"])).toBe(true);
    expect(where(["Text.", "", "INT. HOUSE - DAY"])).toBe(true);
  });

  it("stays a slugline right under action, as before", () => {
    expect(where(["She runs.", "INT. HOUSE - DAY"])).toBe(true);
  });

  it("is never a slugline when the line isn't one", () => {
    expect(where(["Hello there."])).toBe(false);
  });
});

describe("slug list in a speech (#435)", () => {
  const script = `INT. STUDIO, BARN - NIGHT

Jen paces.

JEN
I'm...
(beat)
`;

  it("doesn't open after '.' under a wryly", () => {
    const source = `${script}.`;
    const plan = getScreenplayCompletionPlan(
      source,
      source.length,
      DEFAULT_COMPLETION_PREFERENCES,
    );
    expect(plan?.kind).not.toBe("location");
    expect(
      plan?.candidates.some((c) => c.label.includes("STUDIO")) ?? false,
    ).toBe(false);
  });

  it("still opens after '.' on its own block", () => {
    const source = `${script}Fine.\n\n.`;
    const plan = getScreenplayCompletionPlan(
      source,
      source.length,
      DEFAULT_COMPLETION_PREFERENCES,
    );
    expect(
      plan?.candidates.some((c) => c.label.includes("STUDIO")) ?? false,
    ).toBe(true);
  });
});
