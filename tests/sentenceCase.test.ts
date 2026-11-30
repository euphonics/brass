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

import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({ editorInfoField: {} }));

const { changesToSentenceCase, sentenceCase } =
  await import("../src/editor/sentenceCase");

describe("sentence case for a character line (#390)", () => {
  it("keeps only each sentence's first capital", () => {
    expect(sentenceCase("HELIOS FLASHES A MISCHIEVOUS GRIN.")).toBe(
      "Helios flashes a mischievous grin.",
    );
    expect(sentenceCase("SHE RUNS. HE FOLLOWS DR. MORROW... OUT!")).toBe(
      "She runs. He follows dr. morrow... out!",
    );
    expect(sentenceCase("// MERGE")).toBe("// Merge");
    expect(sentenceCase("ÉMILE SORT")).toBe("Émile sort");
  });

  it("leaves text that isn't all capitals, or has no letters", () => {
    expect(sentenceCase("Helios GRINS")).toBeNull();
    expect(sentenceCase("McCLANE")).toBeNull();
    expect(sentenceCase("1 2 3")).toBeNull();
    expect(sentenceCase("[[BLAKE]]")).toBeNull();
  });

  it("keeps links, threads and variables as they are", () => {
    expect(
      sentenceCase("HE SEES [[Blake page|BLAKE]] AND [&GUN|THE GUN] AT $BAR"),
    ).toBe("He sees [[Blake page|BLAKE]] and [&GUN|THE GUN] at $BAR");
    expect(sentenceCase("[[BLAKE]] RUNS")).toBe("[[BLAKE]] runs");
  });

  it("can keep the script's names", () => {
    const cues = ["JEN AND BLAKE (O.S.)", "DR. MORROW ^", "@O'NEIL", "WILL"];
    expect(
      sentenceCase("HELIOS GRINS AT BLAKE, O'NEIL AND DR. MORROW.", cues),
    ).toBe("Helios grins at Blake, O'neil and Dr. Morrow.");
    // Whole names only.
    expect(sentenceCase("THE WILLOW. JENNY LEFT", cues)).toBe(
      "The willow. Jenny left",
    );
  });

  it("goes by the setting for which lines", () => {
    expect(changesToSentenceCase("BLAKE", true, "no-dialogue")).toBe(false);
    expect(changesToSentenceCase("BLAKE", false, "no-dialogue")).toBe(true);
    expect(changesToSentenceCase("BLAKE", true, "all")).toBe(true);
    expect(changesToSentenceCase("BLAKE", false, "not-names")).toBe(false);
    expect(changesToSentenceCase("HE GRINS.", false, "not-names")).toBe(true);
  });
});
