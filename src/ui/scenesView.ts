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

import { ItemView } from "obsidian";
import type { IconName, WorkspaceLeaf } from "obsidian";
import type BrassPlugin from "../main";
import { SCENE_OUTLINE_ICON } from "./brassIcon";
import { newScenePanelState, renderSceneWorkspace } from "./sceneWorkspace";

/** Kept from the old palette so sidebars saved with it still open. */
export const SCENES_VIEW_TYPE = "brass-palette";

/**
 * The sidebar outline (#369): headings, scenes, synopses and pages. Jump to,
 * find, add, describe and move scenes.
 */
export class ScenesView extends ItemView {
  private renderGeneration = 0;
  private readonly panelState = newScenePanelState();

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: BrassPlugin,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return SCENES_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Scene outline";
  }

  getIcon(): IconName {
    return SCENE_OUTLINE_ICON;
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass("brass-scenes", "brass-scene-outline");
    this.refresh();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  refresh(): void {
    const generation = ++this.renderGeneration;
    void renderSceneWorkspace(
      this.plugin,
      this.contentEl,
      this.panelState,
      () => generation === this.renderGeneration,
      () => this.refresh(),
    );
  }
}
