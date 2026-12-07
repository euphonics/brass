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
  buildScreenplayIndex,
  parseSceneHeadingParts,
  preferredAndRecent,
  preferredAndRecentTimes,
  rankUsages,
} from "../src/screenplay/indexer";
import { parseFountain } from "../src/screenplay/parser";

describe("screenplay index", () => {
  it("never offers CONT'D or other extensions as part of a character", () => {
    const index = buildScreenplayIndex(
      parseFountain(`INT. ROOM - DAY

ALEX (V.O.)
One.

ALEX (V.O.) (CONT'D)
Two.

ALEX (CONT’D)
Three.
`),
    );
    expect(index.characters.map((usage) => usage.value)).toEqual(["ALEX"]);
    expect(index.parentheticals).toEqual([]);
  });

  it("extracts screenplay element usage", () => {
    const index = buildScreenplayIndex(
      parseFountain(`INT. MILITARY BASE - THERAPY ROOM - DAY

JANE
(quietly)
Hello.

CUT TO:

EXT. PARADE GROUND - NIGHT

MILLER
Report.

INT. MILITARY BASE - THERAPY ROOM - NIGHT

JANE
Ready.
`),
    );

    expect(index.characters).toMatchObject([
      { value: "JANE", count: 2 },
      { value: "MILLER", count: 1 },
    ]);
    expect(index.locations).toMatchObject([
      { value: "MILITARY BASE - THERAPY ROOM", count: 2 },
      { value: "PARADE GROUND", count: 1 },
    ]);
    expect(index.timesOfDay).toMatchObject([
      { value: "DAY", count: 1 },
      { value: "NIGHT", count: 2 },
    ]);
    expect(index.parentheticals).toMatchObject([
      { value: "(quietly)", count: 1 },
    ]);
    expect(index.transitions).toMatchObject([{ value: "CUT TO:", count: 1 }]);
  });

  it("splits the final scene-heading segment as time", () => {
    expect(
      parseSceneHeadingParts("INT. MILITARY BASE - THERAPY ROOM - EVENING"),
    ).toEqual({
      type: "INT.",
      location: "MILITARY BASE - THERAPY ROOM",
      timeOfDay: "EVENING",
    });
  });

  it("combines frequency and recency deterministically", () => {
    const usages = [
      { value: "JANE", count: 4, lastUsedPosition: 10 },
      { value: "JACKSON", count: 1, lastUsedPosition: 100 },
    ];

    expect(rankUsages(usages, "JA", 0, 8)[0]?.value).toBe("JANE");
    expect(rankUsages(usages, "JA", 1, 8)[0]?.value).toBe("JACKSON");
  });

  it("indexes slug modifiers apart from the time of day", () => {
    const index = buildScreenplayIndex(
      parseFountain(
        "EXT. HIGHWAY - DAY (FLASHBACK) #4#" + String.fromCharCode(10),
      ),
    );
    expect(index.slugModifiers.map((usage) => usage.value)).toEqual([
      "FLASHBACK",
    ]);
    expect(index.timesOfDay.map((usage) => usage.value)).toEqual(["DAY"]);
    expect(index.locations.map((usage) => usage.value)).toEqual(["HIGHWAY"]);
  });
});

describe("smart quotes", () => {
  it("treats O'BRIEN and O’BRIEN as one character", () => {
    const index = buildScreenplayIndex(
      parseFountain("O'BRIEN\nHi.\n\nO\u2019BRIEN\nHi again.\n"),
    );
    expect(index.characters).toHaveLength(1);
    expect(index.characters[0]?.count).toBe(2);
  });
});

describe("character groups (#255)", () => {
  it("finds groups of characters written in action", () => {
    const index = buildScreenplayIndex(
      parseFountain(`INT. ROOM - DAY

JEN
Hi.

BLAKE
Hey.

GEORGE
Welcome.

Jen and Blake sit. Later, Jen, Blake, and George eat. Jen and Blake leave.`),
    );
    expect(
      index.characterGroups?.map((usage) => [usage.value, usage.count]),
    ).toEqual([
      ["Jen and Blake", 2],
      ["Jen, Blake, and George", 1],
    ]);
  });
});

describe("preferred times and modifiers (#332)", () => {
  const times = (source: string) =>
    rankUsages(
      preferredAndRecentTimes(buildScreenplayIndex(parseFountain(source))),
      "",
      0.5,
      20,
    ).map((usage) => usage.value);

  it("keeps the preferred order when the script uses no times", () => {
    expect(times("She waits.").slice(0, 6)).toEqual([
      "DAY",
      "NIGHT",
      "MORNING",
      "AFTERNOON",
      "EVENING",
      "DAWN",
    ]);
  });

  it("keeps DAY above the rarer times after a few scenes", () => {
    const list = times(
      "INT. OFFICE - DAWN\n\nShe types.\n\nINT. HALL - DUSK\n\nHe waits.\n",
    );
    expect(list.indexOf("DAY")).toBeLessThan(list.indexOf("MOMENTS LATER"));
    expect(list.indexOf("DAY")).toBeLessThan(list.indexOf("CONTINUOUS"));
    expect(list.indexOf("NIGHT")).toBeLessThan(list.indexOf("LATER"));
  });

  it("still puts a time the script uses a lot first", () => {
    const scenes = Array.from(
      { length: 6 },
      (_, n) => `INT. ROOM ${n} - DUSK\n\nAction.\n`,
    ).join("\n");
    expect(times(scenes)[0]).toBe("DUSK");
  });

  it("keeps the order of other preferred lists too", () => {
    expect(
      rankUsages(
        preferredAndRecent([], ["FLASHBACK", "DREAM", "PRESENT"]),
        "",
        0.5,
        10,
      ).map((usage) => usage.value),
    ).toEqual(["FLASHBACK", "DREAM", "PRESENT"]);
  });
});

describe("names without their spaces (#431)", () => {
  const usages = [
    { value: "MARY ANN", count: 2, lastUsedPosition: 5 },
    { value: "MARK", count: 1, lastUsedPosition: 9 },
  ];
  it("finds Mary Ann from maryann only when spaces are loose", () => {
    expect(
      rankUsages(usages, "maryann", 0, 8, true).map((u) => u.value),
    ).toEqual(["MARY ANN"]);
    expect(rankUsages(usages, "maryann", 0, 8)).toEqual([]);
    expect(
      rankUsages(usages, "mary a", 0, 8, true).map((u) => u.value),
    ).toEqual(["MARY ANN"]);
  });
});
