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

import { Notice, type App, type TFile } from "obsidian";

/**
 * A banner after text went to another note, with a "Go to note" link that
 * opens that note in a new tab (#441).
 */
export function movedNotice(
  app: App,
  message: string,
  target: TFile,
  duration?: number,
): Notice {
  const fragment = createFragment((root) => {
    root.appendText(`${message} `);
    const link = root.createEl("a", { text: "Go to note", href: "#" });
    link.addEventListener("click", (event) => {
      event.preventDefault();
      void app.workspace.getLeaf("tab").openFile(target);
    });
  });
  return new Notice(fragment, duration);
}
