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
import { applyBoneyardEdits } from "../src/screenplay/boneyard";
import {
  linkedName,
  movePieces,
  places,
  selectionPieces,
  targetPath,
} from "../src/screenplay/moveText";

/**
 * Move the text between the two "|" of `source` to `note`. `pick` is the
 * choice made when it's asked (none by default, so it stops). Gives both
 * notes after it, where the text went, and what was asked.
 */
async function move(
  source: string,
  note: string,
  {
    to = "outline",
    other = "Other",
    pick,
  }: { to?: "outline" | "pages"; other?: string; pick?: number } = {},
) {
  const from = source.indexOf("|");
  const end = source.indexOf("|", from + 1) - 1;
  const text = source.replaceAll("|", "");
  const found = selectionPieces(text, from, end, to === "outline");
  if (found === null) return null;
  const asked: string[][] = [];
  const result = await movePieces(
    note,
    to === "pages",
    found.pieces,
    places(text, to === "outline"),
    (piece) =>
      linkedName(text.split("\n"), piece.anchors, (name) => name === other),
    (piece, targets, all) => {
      asked.push(
        targets.map(
          (target) =>
            `${target.kind}: ${targetPath(piece, target, all).join(" > ")}`,
        ),
      );
      return Promise.resolve(
        pick === undefined ? null : (targets[pick] ?? null),
      );
    },
  );
  return {
    source: applyBoneyardEdits(text, found.edits),
    note: result?.text ?? null,
    where: result?.moved.map(
      ({ path, isNew }) => `${path.join(" > ")}${isNew ? " (new)" : ""}`,
    ),
    asked,
  };
}

const SCRIPT = `---
screenplay: true
---

# Act 1

## Meet

INT. BARN - DAY

Hello.

## Chase

EXT. FIELD - DAY

They run.

# Act 2

## End

INT. BARN - NIGHT

Bye.
`;

describe("moving text between a script and its outline (#381)", () => {
  it("goes at the end of the heading's own text, before subheadings", async () => {
    const result = await move(
      "# Act 1\n\nKeep.\n\n|Note for act 1.|\n\n## Meet\n\nText.\n",
      "# Act 1\n\nAbout act 1.\n\n## Meet\n\nThey meet.\n\n# Act 2\n",
    );
    expect(result).toEqual({
      source: "# Act 1\n\nKeep.\n\n## Meet\n\nText.\n",
      note: "# Act 1\n\nAbout act 1.\n\nNote for act 1.\n\n## Meet\n\nThey meet.\n\n# Act 2\n",
      where: ["Act 1"],
      asked: [],
    });
  });

  it("finds the heading whatever its level or capitals", async () => {
    const result = await move(
      "# Act 1\n\n### The Chase\n\n|They should run.|\n",
      "## ACT 1\n\n#### the chase\n\nRunning.\n\n#### After\n",
    );
    expect(result?.note).toBe(
      "## ACT 1\n\n#### the chase\n\nRunning.\n\nThey should run.\n\n#### After\n",
    );
  });

  it("moves from an outline into the pages, after the heading's scenes", async () => {
    const fountain = "EXT. ROAD - DAY\n\nBLAKE\nWait!";
    const result = await move(
      `# Act 1\n\n## Chase\n\nThey run.\n\n|${fountain}|\n`,
      SCRIPT,
      { to: "pages" },
    );
    expect(result?.note).toBe(
      SCRIPT.replace("They run.\n", `They run.\n\n${fountain}\n`),
    );
    expect(result?.source).toBe("# Act 1\n\n## Chase\n\nThey run.\n");
  });

  it("matches an outline heading to a slugline", async () => {
    const result = await move(
      "## INT. BARN - DAY\n\n|New line.|\n",
      "INT. BARN - DAY\n\nHello.\n\nEXT. FIELD - DAY\n\nRun.\n",
      { to: "pages" },
    );
    expect(result?.note).toBe(
      "INT. BARN - DAY\n\nHello.\n\nNew line.\n\nEXT. FIELD - DAY\n\nRun.\n",
    );
  });

  it("goes by the slugline in a script with no headings", async () => {
    const script = "INT. BARN - DAY\n\nHello.\n\n|A thought.|\n";
    expect((await move(script, "# INT. BARN - DAY\n\nX.\n"))?.note).toBe(
      "# INT. BARN - DAY\n\nX.\n\nA thought.\n",
    );
    expect((await move(script, ""))?.note).toBe(
      "## INT. BARN - DAY\n\nA thought.\n",
    );
  });

  it("goes by links first, from a slugline or a heading", async () => {
    const outline = "# Plan\n\n## Run away\n\nText.\n\n## Chase\n\nMore.\n";
    const wanted =
      "# Plan\n\n## Run away\n\nText.\n\nMoved.\n\n## Chase\n\nMore.\n";
    for (const source of [
      "## Chase\n\nEXT. FIELD - DAY\n= Synopsis\n= [[Other#Run away]]\n\n|Moved.|\n",
      "## Chase\n= [[Other#Run away]]\n\nEXT. FIELD - DAY\n\n|Moved.|\n",
      "## Chase\n[[Other#Plan#Run away]]\n\n|Moved.|\n",
    ])
      expect((await move(source, outline))?.note).toBe(wanted);
    expect(
      linkedName(["## Chase", "", "[[Other#Run away|see]]"], [0], () => true),
    ).toBe("Run away");
    // Not a link to another note, in a sentence, or past other text.
    for (const source of [
      "## Chase\n= [[Else#Run away]]\n\n|Moved.|\n",
      "## Chase\nSee [[Other#Run away]]\n\n|Moved.|\n",
      "## Chase\nText.\n[[Other#Run away]]\n\n|Moved.|\n",
    ])
      expect((await move(source, outline))?.where).toEqual(["Plan > Chase"]);
  });

  it("adds a missing heading where it is in the other note", async () => {
    const outline = "# Act 1\n\n## Meet\n\nA.\n\n### Detail\n\n# Act 2\n\nB.\n";
    const chase = "## Chase\n\nEXT. FIELD - DAY\n\nThey run.";
    const result = await move(
      SCRIPT.replace(chase, `## Chase\n\nEXT. FIELD - DAY\n\n|They run.|`),
      outline,
    );
    expect(result?.note).toBe(
      "# Act 1\n\n## Meet\n\nA.\n\n### Detail\n\n## Chase\n\nThey run.\n\n# Act 2\n\nB.\n",
    );
    expect(result?.where).toEqual(["Act 1 > Chase (new)"]);

    // Before the one after it, when none before it is there.
    const first = await move(
      SCRIPT.replace("Hello.", "|Hello.|"),
      "# Act 1\n\nIntro.\n\n## Chase\n\nRun.\n",
    );
    expect(first?.note).toBe(
      "# Act 1\n\nIntro.\n\n## Meet\n\nHello.\n\n## Chase\n\nRun.\n",
    );
  });

  it("adds missing headings above it too, in order", async () => {
    const result = await move(
      SCRIPT.replace("Hello.", "|Hello.|"),
      "# Act 2\n\nEnd.\n",
    );
    expect(result?.note).toBe(
      "# Act 1\n\n## Meet\n\nHello.\n\n# Act 2\n\nEnd.\n",
    );
  });

  it("fits new headings to the other note's levels", async () => {
    // Acts are "##" there: the scene goes one deeper.
    expect(
      (await move("# Act 1\n\n## New\n\n|Text.|\n", "## Act 1\n\n## Act 2\n"))
        ?.note,
    ).toBe("## Act 1\n\n### New\n\nText.\n\n## Act 2\n");
    // Nothing in common: not under the last act.
    expect(
      (await move("### New\n\n|Text.|\n", "# Act 1\n\n# Act 2\n\nEnd.\n"))
        ?.note,
    ).toBe("# Act 1\n\n# Act 2\n\nEnd.\n\n# New\n\nText.\n");
  });

  it("puts each part under its own heading", async () => {
    const result = await move(
      "# Act 1\n\n|For act 1.\n\n## Meet\n\nFor meet.\n\n## Chase\n\nFor chase.\n\n# Act 2\n\n## End\n\nFor end.|\n",
      "# Act 1\n\n## Chase\n\nRun.\n\n# Act 2\n\nTwo.\n",
    );
    expect(result?.note).toBe(
      "# Act 1\n\nFor act 1.\n\n## Meet\n\nFor meet.\n\n## Chase\n\nRun.\n\nFor chase.\n\n# Act 2\n\nTwo.\n\n## End\n\nFor end.\n",
    );
    expect(result?.where).toEqual([
      "Act 1",
      "Act 1 > Meet (new)",
      "Act 1 > Chase",
      "Act 2",
      "Act 2 > End (new)",
    ]);
    expect(result?.source).toBe("# Act 1\n");
  });

  it("asks when the same heading is under another act", async () => {
    const source = "# Act 2\n\n## Notes\n\n|Mine.|\n";
    const note = "# Act 1\n\n## Notes\n\nA.\n\n# Act 2\n\nB.\n";
    const stopped = await move(source, note);
    expect(stopped?.asked).toEqual([
      ["new: Act 2 > Notes", "existing: Act 1 > Notes"],
    ]);
    expect(stopped?.note).toBeNull();
    expect((await move(source, note, { pick: 0 }))?.note).toBe(
      "# Act 1\n\n## Notes\n\nA.\n\n# Act 2\n\nB.\n\n## Notes\n\nMine.\n",
    );
    expect((await move(source, note, { pick: 1 }))?.note).toBe(
      "# Act 1\n\n## Notes\n\nA.\n\nMine.\n\n# Act 2\n\nB.\n",
    );
  });

  it("asks when the only match is under a different act", async () => {
    // "Act 2" isn't there at all, but "Act 1" is another act here.
    const source = "# Act 1\n\n# Act 2\n\n## Meet\n\n|Again.|\n";
    const note = "# Act 1\n\n## Meet\n\nHello.\n";
    expect((await move(source, note))?.asked).toEqual([
      ["new: Act 2 > Meet", "existing: Act 1 > Meet"],
    ]);
    expect((await move(source, note, { pick: 0 }))?.note).toBe(
      "# Act 1\n\n## Meet\n\nHello.\n\n# Act 2\n\n## Meet\n\nAgain.\n",
    );
    // A heading only that note has says nothing: no need to ask.
    expect(
      (await move("# Act 2\n\n## Meet\n\n|Again.|\n", "# Draft\n\n## Meet\n"))
        ?.where,
    ).toEqual(["Draft > Meet"]);
  });

  it("tells the same heading apart by its act, or asks", async () => {
    const note =
      "# Act 1\n\n## Notes\n\nA.\n\n# Act 2\n\n## Notes\n\nB.\n\n## Notes\n";
    expect(
      (await move("# Act 1\n\n## Notes\n\n|Mine.|\n", note))?.where,
    ).toEqual(["Act 1 > Notes"]);
    expect(
      (await move("# Act 2\n\n## Notes\n\n|Mine.|\n", note))?.asked,
    ).toEqual([["existing: Act 2 > Notes", "existing: Act 2 > Notes"]]);
    // A link to a name that's there twice: the act tells.
    expect(
      (await move("# Act 1\n\n## Notes\n= [[Other#Notes]]\n\n|Mine.|\n", note))
        ?.where,
    ).toEqual(["Act 1 > Notes"]);
  });

  it("goes before the first heading when it's under none", async () => {
    const source = "|Logline idea.|\n\n# Act 1\n";
    expect(
      (await move(source, "---\na: b\n---\n\nIntro.\n\n# Act 1\n"))?.note,
    ).toBe("---\na: b\n---\n\nIntro.\n\nLogline idea.\n\n# Act 1\n");
    expect((await move(source, "Only text."))?.note).toBe(
      "Only text.\n\nLogline idea.\n",
    );
  });

  it("moves text as it is: indents, boneyards, part of a line", async () => {
    const tasks = "  - [ ] one\n    - [ ] two\n\n/*\n# Not a heading\n*/";
    const whole = await move(`# A\n\n|${tasks}|\n\nRest.\n`, "# A\n");
    expect(whole?.note).toBe(`# A\n\n${tasks}\n`);
    expect(whole?.source).toBe("# A\n\nRest.\n");
    // From after the indent, and with the line break after it.
    const loose = await move("# A\n\n  |- [ ] one\n|Rest.\n", "# A\n");
    expect(loose?.note).toBe("# A\n\n  - [ ] one\n");
    expect(loose?.source).toBe("# A\n\nRest.\n");
    const part = await move("# A\n\nShe runs. |(Why?)| He waits.\n", "# A\n");
    expect(part?.note).toBe("# A\n\n(Why?)\n");
    expect(part?.source).toBe("# A\n\nShe runs. He waits.\n");
  });

  it("takes part of a heading's line as text", async () => {
    const result = await move("# A\n\n## B |and C|\n\nText.\n", "# A\n");
    expect(result?.where).toEqual(["A"]);
    expect(result?.note).toBe("# A\n\nand C\n");
  });

  it("keeps Windows line breaks", async () => {
    expect((await move("# A\n\n|One\nTwo|\n", "# A\r\n\r\nX\r\n"))?.note).toBe(
      "# A\r\n\r\nX\r\n\r\nOne\r\nTwo\r\n",
    );
  });

  it("won't move blanks or properties", async () => {
    expect(selectionPieces("a\n\n  \nb", 1, 4, true)).toBeNull();
    expect(selectionPieces("---\na: b\n---\n\nText", 4, 8, true)).toBeNull();
    expect(await move("# A\n\n| \n|", "# A\n")).toBeNull();
  });
});

describe("places in a note (#381)", () => {
  const names = (text: string, script = true): string[] =>
    places(text, script).map(({ text: name }) => name);

  it("leaves out hidden headings, but not after an unclosed marker", () => {
    expect(
      names(
        "---\n# no: 1\n---\n# A\n\n/*\n# No\n*/\n\n[[a\n# No\nb]]\n\n%%\n# No\n%%\n\n```\n# No\n```\n\n# B /* x */\n\n#tag\n\n/* open\n\n# C\n\n[[open\n\n# D\n\n[[x]]",
      ),
    ).toEqual(["A", "B /* x */", "C", "D"]);
  });

  it("finds sluglines in scripts only", () => {
    const text =
      "# A\n\nINT. BARN - DAY\n\nText\nEXT. NOT ONE - DAY\n\n.HALL\n";
    expect(names(text)).toEqual(["A", "INT. BARN - DAY", ".HALL"]);
    expect(names(text, false)).toEqual(["A"]);
  });
});
