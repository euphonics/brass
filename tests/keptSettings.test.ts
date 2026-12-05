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
import { keptSettings } from "../scripts/kept-settings.mjs";

describe("settings a Notes install keeps", () => {
  it("keeps the writer's listed settings, nothing else", () => {
    const mine = {
      commandVisibility: { "show-threads": false },
      projectNoteGroups: "Scenes: #Scene, #Fragments",
      projectNoteExcludedTags: "#Archive",
      characterFolders: { "Scripts/Night": "Scripts/Night/Cast" },
      sentenceCaseCharacters: false,
      sentenceCaseLines: "all",
      sentenceCaseKeepNames: true,
      leftOffText: "// here {{date}}",
      leftOffJump: false,
      outlineSluglines: false,
      noteTemplateEmpty: "ask",
      noteTemplateText: "never",
      noteTypes: [
        {
          id: "pitch",
          name: "Pitch",
          emoji: "🎤",
          template: "T/Pitch",
          tag: "pitch",
        },
      ],
    };
    expect(
      keptSettings({ ...mine, tabIcons: false, editorLayout: "plain" }),
    ).toEqual(mine);
  });

  it("keeps an empty text, but not missing or broken settings", () => {
    expect(keptSettings({ projectNoteExcludedTags: "" })).toEqual({
      projectNoteExcludedTags: "",
    });
    expect(
      keptSettings({
        commandVisibility: {},
        projectNoteGroups: 5,
        projectNoteExcludedTags: null,
        characterFolders: [],
        sentenceCaseLines: 1,
        leftOffText: null,
        leftOffJump: "yes",
        outlineSluglines: "no",
        noteTypes: [],
        noteTemplateText: 3,
      }),
    ).toEqual({});
    expect(keptSettings({ commandVisibility: null })).toEqual({});
    expect(keptSettings(null)).toEqual({});
  });
});
