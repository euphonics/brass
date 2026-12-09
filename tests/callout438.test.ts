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
import { classifySmartTabLine } from "../src/editor/smartTab";
import { classifyLines, continuesCallout } from "../src/screenplay/lines";
import { parseFountain } from "../src/screenplay/parser";

const lines = [
  "",
  "> [!info] Note",
  "> > WHAT IF EVERYTHING GOES RIGHT?",
  "> CUT TO:",
  "",
  "> CUT TO:",
  "",
];

describe("callouts (#438)", () => {
  it("knows the lines that go on with a callout", () => {
    expect(continuesCallout(lines, 2)).toBe(true);
    expect(continuesCallout(lines, 3)).toBe(true);
    expect(continuesCallout(lines, 5)).toBe(false);
  });

  it("doesn't lay out a callout's lines as transitions", () => {
    const kinds = classifyLines(lines, { frontmatter: false });
    expect(kinds.slice(1, 4)).toEqual([null, null, null]);
    expect(kinds[5]).toBe("transition");
  });

  it("leaves Tab alone in a callout", () => {
    expect(classifySmartTabLine(lines, 2)).toBeNull();
    expect(classifySmartTabLine(lines, 5)).toBe("transition");
  });

  it("parses a callout's lines as no element", () => {
    const types = parseFountain(lines.join("\n")).elements.map(
      (element) => element.type,
    );
    expect(types.filter((type) => type === "transition")).toHaveLength(1);
  });
});
