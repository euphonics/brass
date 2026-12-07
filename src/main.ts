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

import { createDualDialogueExtension } from "./editor/dualDialogueView";
import { EditorView } from "@codemirror/view";
import type { Extension } from "@codemirror/state";
import { pressTab } from "./editor/pressTab";
import { cycleElement, setLineToDialogue } from "./editor/cycleElement";
import { stripObsidianFrontmatter } from "./export/fountain";
import type { ScreenplayStatistics } from "./screenplay/model";
import {
  applyScreenplayFont,
  screenplayFontCss,
  applyLineCommentColor,
  applyThreadColor,
  applyElementWidths,
} from "./editor/screenplayFont";
import {
  clampWidth,
  DIALOGUE_WIDTH,
  WRYLY_WIDTH,
  type ElementWidths,
} from "./export/elementWidths";
import { createBottomMarginExtension } from "./editor/bottomMargin";
import {
  convertOldKeys,
  migrateFromScribidian,
  notesWithOldKey,
  readOldSettings,
  turnOffOldPlugin,
} from "./migration/fromScribidian";
import { createScreenplayLayoutExtension } from "./editor/screenplayLayout";
import {
  MarkdownView,
  Notice,
  Platform,
  Plugin,
  getFrontMatterInfo,
  parseYaml,
  TFile,
  TFolder,
  type WorkspaceLeaf,
} from "obsidian";
import type { Command, Editor } from "obsidian";
import {
  forgetLinkedNotes,
  scriptByOutline,
  scriptForRelatedNote,
} from "./projects/relatedNotes";
import { renderThreads } from "./threads/threadRender";
import { openCharacterPicker } from "./commands/character";
import { BRASS_ICON, registerBrassIcons } from "./ui/brassIcon";
import { registerBundledFont } from "./editor/bundledFont";
import { createHiddenTextExtension, KIND_NAMES } from "./editor/hiddenText";
import { createBoneyardCloseExtension } from "./editor/boneyardClose";
import { hideInReading, type PreviewRenderer } from "./ui/hiddenTextReading";
import type { HideKind, ShowWay } from "./screenplay/hiddenText";
import { createPhoneBarExtension, type PhoneButton } from "./editor/phoneBar";
import {
  normalizePhoneButtons,
  phoneActionInfo,
  type PhoneAction,
} from "./editor/phoneActions";
import { copyConfiguration } from "./commands/copyConfiguration";
import { toggleDualDialogueInEditor } from "./commands/dualDialogue";
import {
  type BoneyardSource,
  moveSelectionToBoneyard,
  moveToBoneyard,
  wrapSelectionInBoneyard,
} from "./commands/moveToBoneyard";
import { linkSceneHeadings } from "./commands/linkSceneHeadings";
import { quietCompletr } from "./integrations/completr";
import { elementLines } from "./commands/selectElement";
import { createThreadExtension } from "./editor/threads";
import {
  putSuggestFirst,
  ThreadNavigator,
  ThreadSuggest,
} from "./threads/threadNavigator";
import { exportFdx } from "./commands/exportFdx";
import { exportFountain } from "./commands/exportFountain";
import { exportPdf } from "./commands/exportPdf";
import {
  isLikelyCharacterCue,
  openCharacterExtension,
} from "./commands/characterExtension";
import { openCharacterDossier } from "./commands/characterPage";
import { openCharacterGraph } from "./commands/characterGraph";
import { checkCharacters } from "./commands/checkCharacters";
import { createExampleScreenplay } from "./commands/createExample";
import { activateScreenplayNote } from "./commands/activateScreenplay";
import { openMiniSlug, openNewScene } from "./commands/newScene";
import { openParenthetical } from "./commands/parenthetical";
import { openTransition } from "./commands/transition";
import { previewScreenplay } from "./commands/previewScreenplay";
import {
  createScreenplayCompletionExtension,
  forceElement,
  newActionLine,
  newCharacterLine,
  newSceneLine,
} from "./editor/completion";
import type { ForcedElement } from "./editor/forceElement";
import {
  createBlankLineLockExtension,
  mergeWithLineAbove,
  mergeWithLineBelow,
} from "./editor/blankLineLock";
import {
  createBoneyardMarkerExtension,
  createLineCommentExtension,
} from "./editor/boneyardMarkers";
import { createVariableHighlightExtension } from "./editor/variables";
import { registerFountainCodeBlockProcessor } from "./editor/fountainCodeBlock";
import {
  isCharacterFrontmatter,
  noteType,
  type NoteType,
} from "./characters/catalogue";
import {
  loadScreenplayContext,
  openAdjacentProjectPart,
  projectForFile,
  frontmatterTitlePage,
  projectForPart,
} from "./projects/vault";
import { isScreenplayProjectFrontmatter } from "./projects/model";
import { isScreenplayMode } from "./screenplay/mode";
import { formatScreenplayStatus } from "./screenplay/status";
import { classifyLines, type LineKind } from "./screenplay/lines";
import { lineKindField } from "./editor/lineKindOverride";
import {
  DEFAULT_SETTINGS,
  migrateSettings,
  BrassSettingTab,
  type BrassSettings,
} from "./settings/settings";
import { PickerModal } from "./ui/pickers";
import { PageCounts, type ScriptPart } from "./screenplay/pageCounts";
import { pageAt, withPages } from "./screenplay/pageMap";
import { moveSelectionTo, scriptsNamedLike } from "./commands/moveToLinked";
import { ObsidianOutline } from "./integrations/obsidianOutline";
import { NoteChanges } from "./projects/noteChanges";
import { NoteTypeWatch } from "./characters/templateWatch";
import { noteTypeOf } from "./characters/noteTypes";
import { addNoteTemplate, noteBecameType } from "./commands/characterTemplate";
import {
  PROJECT_NOTES_VIEW_TYPE,
  ProjectNotesTab,
} from "./ui/projectNotesView";
import {
  BRASS_PANEL_VIEW_TYPE,
  BrassPanelView,
  type PanelTab,
  type PanelTabName,
} from "./ui/brassPanel";
import { ShownTab } from "./ui/shownTab";
import {
  CurrentProject,
  projectChoices,
  projectFolderOf,
  type ProjectTests,
  foldersInside,
} from "./projects/currentProject";
import { THREADS_VIEW_TYPE, ThreadsTab } from "./ui/threadsView";
import { PLACEHOLDERS_VIEW_TYPE, PlaceholdersTab } from "./ui/placeholdersView";
import { CheatSheetModal } from "./ui/cheatSheetModal";
import { StatisticsModal } from "./ui/statisticsModal";
import { StatisticsWorker } from "./workers/statisticsClient";
import { ContinuityInspectorModal } from "./ui/continuityInspectorModal";
import { NoteContext, resolveNoteProperties } from "./ui/noteContext";
import type { NoteProperties } from "./ui/noteContext";
import { TabIcons } from "./ui/tabIcons";
import { ModeButtons } from "./ui/modeButton";
import { goToLeftOff, LeftOffJump, markLeftOff } from "./commands/leftOff";
import type { SentenceCaseOptions } from "./editor/sentenceCase";
import {
  renameCharacterFolders,
  type CharacterFolders,
} from "./projects/characterFolders";

/**
 * Obsidian's command palette lists matching commands shortest name first
 * (ties alphabetically). Padding a name with zero-width spaces past every
 * other command's length puts a group of commands last, in `rank` order.
 */
const PALETTE_GROUP_LENGTH = 64;

/** How each element is named in the status bar ("Current element"). */
const ELEMENT_LABELS: Partial<Record<LineKind, string>> = {
  "scene-heading": "Scene heading",
  action: "Action",
  character: "Character",
  parenthetical: "Wryly",
  dialogue: "Dialogue",
  transition: "Transition",
  centered: "Centered",
  lyric: "Lyrics",
  "page-break": "Page break",
  note: "Note",
};
export function paletteOrdered(name: string, rank: number): string {
  const pad = Math.max(0, PALETTE_GROUP_LENGTH + rank - name.length);
  return name + "\u200b".repeat(pad);
}

/**
 * Marks the editor extensions this plugin registered, across reloads (a
 * reloaded plugin is new code, so only a global symbol is shared).
 */
const EXTENSIONS_TAG = Symbol.for("brass.editorExtensions");
/**
 * Commands that start hidden from the command palette (#296, #297): used
 * once, niche, or with a better choice next to them (the clean exports).
 * The writer can show any of them in Settings -> Getting started.
 */
const HIDDEN_BY_DEFAULT = new Set([
  "create-example-screenplay",
  "character-open-local-graph",
  "screenplay-select-element",
  "toggle-strict-cursor",
  "screenplay-export-pdf",
  "screenplay-export-final-draft-fdx",
  "open-screenplay-cheat-sheet",
]);
/** The loaded instance, on window, so a reloaded copy can find it (#220). */
const LIVE_INSTANCE = Symbol.for("brass.liveInstance");

export default class BrassPlugin extends Plugin {
  settings: BrassSettings = { ...DEFAULT_SETTINGS };
  /**
   * Commands kept out of the command palette unless "Show all commands in
   * the command palette" is on: ones with their own key or menu (Tab,
   * Shift+Backspace, the suggestion lists) or rarely needed.
   */
  private readonly knownCommands = new Map<
    string,
    { command: Command; extra: boolean }
  >();
  /** Commands registered with Obsidian now (the others are hidden). */
  private readonly shownCommands = new Set<string>();
  private statusBarItem: HTMLElement | null = null;
  /** Threads ("[&name]"): the vault index and going between places. */
  threads!: ThreadNavigator;
  readonly tabIcons = new TabIcons(this);
  readonly modeButtons = new ModeButtons(this);
  private readonly leftOffJump = new LeftOffJump(this);
  private refreshTimer: number | null = null;
  private readonly noteContext = new NoteContext<TFile, MarkdownView>();
  /** Set up and not unloaded yet (see claimLiveInstance). */
  private live = false;
  /** This start took its settings from Scribidian (the old plugin ID). */
  private cameFromScribidian = false;

  async onload(): Promise<void> {
    await this.loadSettings();
    if (!this.claimLiveInstance()) return;
    // Scribidian (the old ID) would fight Brass for .fountain and the
    // editor, so it goes off before Brass sets anything up.
    const oldTurnedOff = await turnOffOldPlugin(this.app).catch(() => false);
    if (this.cameFromScribidian || oldTurnedOff) {
      this.app.workspace.onLayoutReady(() => {
        void migrateFromScribidian(this.app, this.manifest.id, oldTurnedOff);
      });
    }
    this.applyScreenplayFont();
    this.registerFountainExtension();
    this.threads = new ThreadNavigator(this);
    // Status items left by an earlier copy that was never unloaded (#220).
    activeDocument
      .querySelectorAll(".status-bar-item.brass-status")
      .forEach((item) => item.remove());
    this.statusBarItem = this.addStatusBarItem();
    this.statusBarItem.addClass("brass-status");
    this.statusBarItem.hide();
    this.addSettingTab(new BrassSettingTab(this.app, this));
    // One call, in this order: each call makes Obsidian reconfigure every
    // open editor.
    const editorExtensions = [
      createScreenplayCompletionExtension(this),
      createScreenplayLayoutExtension(this),
      createDualDialogueExtension(this),
      createBottomMarginExtension(this),
      createBlankLineLockExtension(this),
      createBoneyardMarkerExtension(this),
      createLineCommentExtension(this),
      createHiddenTextExtension({
        way: (kind) => this.shownWay(kind),
        plainLinks: () =>
          this.settings.plainLinks[this.isScriptMode() ? "script" : "fountain"],
        isScreenplayFile: (file) => this.isScreenplayFile(file),
        reveal: (kind, view) => this.revealHidden(kind, view),
      }),
      createBoneyardCloseExtension({
        enabled: () => this.settings.autoCloseBoneyard,
        isScreenplayFile: (file) => this.isScreenplayFile(file),
      }),
      // Phones and tablets only: buttons for screenplay elements.
      ...(Platform.isMobile
        ? [
            createPhoneBarExtension({
              enabled: () => this.settings.phoneButtons,
              isScreenplayFile: (file) => this.isScreenplayFile(file),
              buttons: () => this.phoneButtons(),
              version: () => this.phoneToolbarVersion,
            }),
          ]
        : []),
      createVariableHighlightExtension(this),
      createThreadExtension(
        (view, mark, step, panel, across) => {
          // Ctrl/Cmd+click: the thread in the Threads panel.
          if (panel) void this.openThreads(mark.key);
          else void this.threads.open(view, mark, step, false, across);
        },
        () => ({
          enabled: this.settings.threadsEnabled,
          display: this.settings.threadDisplay,
        }),
      ),
      EditorView.updateListener.of((update) => {
        if (update.selectionSet && !update.docChanged) this.onCursorMoved();
      }),
    ];
    this.registerOwnEditorExtensions(editorExtensions);
    // Threads in rendered Markdown: callouts in Live Preview and the
    // reading view (#323).
    // What shows in reading view (#407), for scripts only.
    this.registerMarkdownPostProcessor((el, context) => {
      // Live Preview draws callouts and embeds this way too: not those.
      const container = (context as unknown as { containerEl?: HTMLElement })
        .containerEl;
      if (container?.closest(".markdown-source-view")) return;
      const renderer = this.readingRenderer(container);
      if (!this.readingIsScript(context.sourcePath, renderer)) return;
      hideInReading(el, context, {
        way: (kind) => this.settings.shownText[kind].reading,
        plainLinks: this.settings.plainLinks.reading,
        layout: this.settings.readingLayout,
        renderer,
      });
    });
    this.registerMarkdownPostProcessor((el, context) => {
      if (!this.settings.threadsEnabled) return;
      renderThreads(el, this.settings.threadDisplay, (mark, nth, event) => {
        if (event.ctrlKey || event.metaKey) {
          void this.openThreads(mark.key);
          return;
        }
        void this.threads.openRendered(
          context.sourcePath,
          context.getSectionInfo(el)?.lineStart ?? 0,
          mark.key,
          nth,
          event.shiftKey ? -1 : 1,
          event.altKey,
        );
      });
    });
    const threadSuggest = new ThreadSuggest(this.threads);
    this.registerEditorSuggest(threadSuggest);
    // First in line, so other plugins' popups don't close it (#283); again
    // once every plugin has loaded, and whenever the editor changes.
    putSuggestFirst(this.app, threadSuggest);
    this.app.workspace.onLayoutReady(() =>
      putSuggestFirst(this.app, threadSuggest),
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        putSuggestFirst(this.app, threadSuggest);
        this.quietCompletrIfOn();
      }),
    );
    this.app.workspace.onLayoutReady(() => this.quietCompletrIfOn());
    this.app.workspace.onLayoutReady(() => {
      this.tabIcons.refresh();
      this.modeButtons.refresh();
    });
    // Obsidian is starting: go to the markers in the scripts it reopens.
    // Already running: Brass was reloaded, so leave them alone (#391).
    if (this.app.workspace.layoutReady) this.leftOffJump.remember();
    else this.app.workspace.onLayoutReady(() => this.leftOffJump.check());
    this.register(() => this.restoreCompletr());
    this.app.workspace.onLayoutReady(() => this.followLinkOnThreads());
    registerFountainCodeBlockProcessor(this);
    registerBrassIcons();
    // Courier Prime on every device (phones have no installed copy), in
    // the main window and in pop-out windows.
    this.register(registerBundledFont(this.app.workspace.containerEl.doc));
    this.registerEvent(
      this.app.workspace.on("window-open", (win) =>
        win.doc.defaultView?.addEventListener(
          "unload",
          registerBundledFont(win.doc),
        ),
      ),
    );
    // The Scene outline sidebar is gone (#411): Obsidian's own Outline shows
    // scenes (#377). Close any left in the layout.
    this.app.workspace.onLayoutReady(() =>
      this.app.workspace.detachLeavesOfType("brass-palette"),
    );
    // One Brass panel with a tab for each of Brass's panels (#414).
    this.registerOwnView(
      BRASS_PANEL_VIEW_TYPE,
      (leaf) =>
        new BrassPanelView(leaf, this, (name, panel) =>
          this.makePanelTab(name, panel),
        ),
    );
    this.addRibbonIcon(BRASS_ICON, "Open Brass panel", () =>
      this.openPanel(null),
    );
    this.addCommand({
      id: "show-brass-panel",
      name: "Show panel",
      icon: BRASS_ICON,
      callback: () => void this.openPanel(null),
    });
    this.addCommand({
      id: "show-show-and-hide",
      name: "Show and hide headings, synopses and comments",
      icon: "eye",
      callback: () => void this.openPanel("shown"),
    });
    // Project notes, Threads and Placeholders were panels of their own:
    // put their tabs in the Brass panel instead.
    this.app.workspace.onLayoutReady(() => {
      const { workspace } = this.app;
      const old = [
        PROJECT_NOTES_VIEW_TYPE,
        THREADS_VIEW_TYPE,
        PLACEHOLDERS_VIEW_TYPE,
      ].filter((type) => workspace.getLeavesOfType(type).length > 0);
      for (const type of old) workspace.detachLeavesOfType(type);
      if (
        old.length > 0 &&
        workspace.getLeavesOfType(BRASS_PANEL_VIEW_TYPE).length === 0
      )
        void this.openPanel(null, false);
    });
    this.addCommand({
      id: "show-project-notes",
      name: "Show project notes",
      icon: "folder-open",
      callback: () => void this.openProjectNotes(),
    });
    this.addCommand({
      id: "set-current-project",
      name: "Set current project",
      icon: "pin",
      callback: () => this.pickCurrentProject(),
    });
    this.addCommand({
      id: "clear-current-project",
      name: "Clear current project",
      icon: "pin-off",
      checkCallback: (checking) => {
        if (this.currentProject.folder === null) return false;
        if (!checking) this.setCurrentProject(null);
        return true;
      },
    });
    this.addCommand({
      id: "set-character-folder",
      name: "Set character folder",
      icon: "users",
      callback: () => {
        const folder = this.currentProject.folder ?? this.openProjectFolder();
        if (folder !== null) this.pickCharacterFolder(folder);
        else
          new Notice(
            "Brass: open a note in the project's folder first, then set its character folder.",
          );
      },
    });
    this.addCommand({
      id: "show-placeholders",
      name: "Show placeholders",
      icon: "dollar-sign",
      callback: () => void this.openPlaceholders(),
    });
    this.addCommand({
      id: "inspect-continuity",
      name: "Inspect continuity",
      callback: () => this.openContinuityInspector(),
    });

    this.addCommand({
      id: "toggle-editor-mode",
      name: "Screenplay: Toggle script/Fountain mode",
      icon: "file-type",
      callback: () => void this.toggleEditorMode(),
    });
    this.addCommand({
      id: "toggle-strict-cursor",
      name: "Screenplay: Toggle strict cursor placement",
      icon: "lock",
      callback: () => void this.toggleStrictCursor(),
    });
    this.addCommand({
      id: "copy-configuration",
      name: "Copy configuration to clipboard",
      icon: "clipboard-copy",
      callback: () => void copyConfiguration(this),
    });
    this.addCommand({
      id: "thread-next",
      name: "Next in thread",
      icon: "spool",
      editorCheckCallback: (checking, editor) => {
        if (!this.settings.threadsEnabled) return false;
        if (!checking) this.threads.openFromCursor(editor, 1);
        return true;
      },
    });
    this.addCommand({
      id: "thread-previous",
      name: "Previous in thread",
      icon: "spool",
      editorCheckCallback: (checking, editor) => {
        if (!this.settings.threadsEnabled) return false;
        if (!checking) this.threads.openFromCursor(editor, -1);
        return true;
      },
    });
    this.addCommand({
      id: "show-threads",
      name: "Show threads",
      icon: "spool",
      checkCallback: (checking) => {
        if (!this.settings.threadsEnabled) return false;
        if (checking) return true;
        const editor = this.activeMarkdownView()?.editor ?? null;
        void this.openThreads(
          editor === null ? null : this.threads.keyAtCursor(editor),
        );
        return true;
      },
    });
    this.addCommand({
      id: "thread-next-across",
      name: "Next in thread, across notes",
      icon: "spool",
      editorCheckCallback: (checking, editor) => {
        if (!this.settings.threadsEnabled) return false;
        if (!checking) this.threads.openFromCursor(editor, 1, true);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-select-element",
      name: "Screenplay: Select element",
      icon: "text-select",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (checking) return true;
        const lines = editor.getValue().split("\n");
        const range = elementLines(lines, editor.getCursor("head").line);
        if (range === null) return true;
        editor.setSelection(
          { line: range.from, ch: 0 },
          { line: range.to, ch: (lines[range.to] ?? "").length },
        );
        return true;
      },
    });

    this.addCommand({
      id: "use-note-as-screenplay",
      name: "Use this note as a screenplay",
      checkCallback: (checking) => {
        const file = this.activeMarkdownView()?.file;
        if (
          !file ||
          file.extension !== "md" ||
          this.isScreenplayFile(file) ||
          this.isCharacterFile(file) ||
          this.isProjectFile(file)
        )
          return false;
        if (!checking) void activateScreenplayNote(this, file);
        return true;
      },
    });

    this.addCommand({
      id: "create-example-screenplay",
      name: "Create example screenplay",
      callback: () => void createExampleScreenplay(this),
    });

    this.addCommand({
      id: "screenplay-link-scene-headings",
      name: "Screenplay: Link scene headings across documents",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (view === null || !this.isScreenplayFile(view.file)) return false;
        if (!checking) void linkSceneHeadings(this, view);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-wrap-in-boneyard",
      name: "Screenplay: Wrap selection in boneyard",
      editorCheckCallback: (checking, editor, context) => {
        if (this.boneyardSource(context.file) === null) return false;
        if (!checking) wrapSelectionInBoneyard(editor);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-move-selection-to-boneyard",
      name: "Screenplay: Move selection to the boneyard note",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        const source = this.boneyardSource(view?.file ?? null);
        if (view === null || source === null) return false;
        if (!checking) void moveSelectionToBoneyard(this, view, source);
        return true;
      },
    });
    for (const to of ["outline", "pages"] as const) {
      this.addCommand({
        id: `screenplay-move-selection-to-${to}`,
        name: `Screenplay: Move selection to the ${to}`,
        checkCallback: (checking) => {
          const view = this.activeMarkdownView();
          const file = view?.file ?? null;
          if (view === null || file === null) return false;
          if (to === "outline" ? !this.isScript(file) : !this.isOutline(file))
            return false;
          if (!checking) void moveSelectionTo(this, view, to);
          return true;
        },
      });
    }
    this.addCommand({
      id: "screenplay-move-to-boneyard",
      name: "Screenplay: Move boneyard to the boneyard note",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        const source = this.boneyardSource(view?.file ?? null);
        if (view === null || source === null) return false;
        if (!checking) void moveToBoneyard(this, view, source);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-toggle-dual-dialogue",
      name: "Screenplay: Toggle dual dialogue",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (!checking) toggleDualDialogueInEditor(editor);
        return true;
      },
    });

    this.addCommand({
      id: "open-screenplay-cheat-sheet",
      name: "Open screenplay cheat sheet",
      callback: () => new CheatSheetModal(this.app).open(),
    });

    const forceCommands: [ForcedElement, string, string][] = [
      // The ids stayed the same when the names lost their numbers, so
      // assigned hotkeys keep working.
      ["scene-heading", "set-line-scene-heading", "Set line to slugline"],
      ["action", "set-line-action", "Set line to action"],
      ["character", "set-line-character", "Set line to character"],
      ["parenthetical", "set-line-parenthetical", "Set line to wryly"],
      ["transition", "set-line-transition", "Set line to transition"],
      ["centered", "set-line-centered", "Set line to centered text"],
    ];
    // Dialogue depends on the cue above, so it isn't a forced element
    // (#365): it sets the line's column, after wryly in the palette.
    // The phone toolbar's 🔄 button, for a hotkey (#378).
    this.addCommand({
      id: "screenplay-cycle-element",
      name: "Screenplay: Cycle element",
      icon: "refresh-cw",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking) cycleElement(cm, this.sentenceCaseOptions());
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-new-action-line",
      name: "Screenplay: New action line",
      icon: "pilcrow",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking) newActionLine(cm);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-mark-left-off",
      // "Anchor:" groups them in the palette (#419); the ids stayed, so
      // assigned hotkeys keep working.
      name: "Anchor: Mark where you left off",
      icon: "anchor",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking) markLeftOff(this, cm);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-go-to-left-off",
      name: "Anchor: Go to where you left off",
      icon: "anchor",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (view === null || !this.isScreenplayFile(view.file)) return false;
        if (!checking && !goToLeftOff(this, view))
          new Notice("This script has no marker yet. Add one first.");
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-set-line-dialogue",
      name: paletteOrdered("Screenplay: Set line to dialogue", 3),
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking && !setLineToDialogue(cm)) {
          new Notice("Dialogue goes right under a character or wryly.");
        }
        return true;
      },
    });
    forceCommands.forEach(([element, id, name], rank) => {
      this.addCommand({
        id: `screenplay-${id}`,
        name: paletteOrdered(`Screenplay: ${name}`, rank),
        editorCheckCallback: (checking, editor, context) => {
          if (!this.isScreenplayFile(context.file)) return false;
          const cm = (editor as { cm?: unknown }).cm;
          if (!(cm instanceof EditorView)) return false;
          if (!checking)
            forceElement(cm, element, undefined, this.sentenceCaseOptions());
          return true;
        },
      });
    });

    // Phone keyboards have no Tab key. These commands press Tab and
    // Shift+Tab in the editor, so Smart Tab can go on the mobile toolbar.
    const smartTabCommands: [string, string, boolean][] = [
      ["screenplay-smart-tab", "Screenplay: Smart Tab", false],
      ["screenplay-smart-tab-back", "Screenplay: Smart Tab back", true],
    ];
    for (const [id, name, shiftKey] of smartTabCommands) {
      this.addExtraCommand({
        id,
        name,
        icon: shiftKey ? "arrow-left-to-line" : "arrow-right-to-line",
        editorCheckCallback: (checking, editor, context) => {
          if (!this.isScreenplayFile(context.file)) return false;
          const cm = (editor as { cm?: unknown }).cm;
          if (!(cm instanceof EditorView)) return false;
          if (!checking) pressTab(cm, shiftKey);
          return true;
        },
      });
    }

    // Strict cursor placement stops Backspace from joining two different
    // elements; this joins them anyway. Shift+Backspace in the editor runs
    // it too (see createBlankLineLockExtension).
    this.addExtraCommand({
      id: "screenplay-merge-with-line-above",
      name: "Screenplay: Delete and merge with line above",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking) mergeWithLineAbove(cm);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-merge-with-line-below",
      name: "Screenplay: Delete and merge with line below",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        const cm = (editor as { cm?: unknown }).cm;
        if (!(cm instanceof EditorView)) return false;
        if (!checking) mergeWithLineBelow(cm);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-new-scene",
      name: "Screenplay: New scene",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (!checking) openNewScene(this, editor);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-character",
      name: "Screenplay: Character",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (!checking) openCharacterPicker(this, editor);
        return true;
      },
    });
    this.addCommand({
      id: "character-open-local-graph",
      name: "Character: Open local graph",
      checkCallback: (checking) => {
        const file = this.activeFile();
        if (!this.isCharacterFile(file) || file === null) return false;
        if (!checking) void openCharacterGraph(this, file);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-check-characters",
      name: "Screenplay: Check characters",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view?.file === null ||
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) checkCharacters(this, view.editor, view.file);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-character-page",
      name: "Screenplay: Open or create character page",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file) || context.file === null) {
          return false;
        }
        if (!checking) openCharacterDossier(this, editor, context.file);
        return true;
      },
    });
    this.addCommand({
      id: "character-add-template",
      name: "Note type: Add template",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file === null || file.extension !== "md") return false;
        if (!checking) void this.addTemplateToNote(file);
        return true;
      },
    });
    this.addCommand({
      id: "note-type-set",
      name: "Note type: Set type",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file === null || file.extension !== "md") return false;
        if (!checking) this.pickNoteType(file);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-character-extension",
      name: "Screenplay: Character extension",
      editorCheckCallback: (checking, editor, context) => {
        if (
          !this.isScreenplayFile(context.file) ||
          !isLikelyCharacterCue(editor.getLine(editor.getCursor().line))
        ) {
          return false;
        }
        if (!checking) openCharacterExtension(this, editor);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-parenthetical",
      name: "Screenplay: Wryly",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (!checking) openParenthetical(this, editor);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-transition",
      name: "Screenplay: Transition",
      editorCheckCallback: (checking, editor, context) => {
        if (!this.isScreenplayFile(context.file)) return false;
        if (!checking) openTransition(this, editor);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-show-statistics",
      name: "Screenplay: Show statistics",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void this.showStatistics(view);
        return true;
      },
    });
    this.addExtraCommand({
      id: "screenplay-preview",
      name: "Screenplay: Preview",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void previewScreenplay(this, view);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-pdf",
      name: "Screenplay: Export PDF",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportPdf(this, view);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-clean-pdf",
      name: "Screenplay: Export clean PDF",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportPdf(this, view, true);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-fountain",
      name: "Screenplay: Export to Fountain",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportFountain(this, view);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-clean-fountain",
      name: "Screenplay: Export to clean Fountain",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportFountain(this, view, true);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-final-draft-fdx",
      name: "Screenplay: Export to Final Draft FDX",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportFdx(this, view);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-export-clean-final-draft-fdx",
      name: "Screenplay: Export to clean Final Draft FDX",
      checkCallback: (checking) => {
        const view = this.activeMarkdownView();
        if (
          view === null ||
          (!this.isScreenplayFile(view.file) && !this.isProjectFile(view.file))
        )
          return false;
        if (!checking) void exportFdx(this, view, true);
        return true;
      },
    });

    this.addCommand({
      id: "screenplay-project-previous-part",
      name: "Screenplay project: Previous part",
      checkCallback: (checking) => {
        const file = this.activeFile();
        if (file === null || projectForPart(this.app, file) === null)
          return false;
        if (!checking) void openAdjacentProjectPart(this.app, file, -1);
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-project-next-part",
      name: "Screenplay project: Next part",
      checkCallback: (checking) => {
        const file = this.activeFile();
        if (file === null || projectForPart(this.app, file) === null)
          return false;
        if (!checking) void openAdjacentProjectPart(this.app, file, 1);
        return true;
      },
    });
    this.addCommand({
      id: "convert-scribidian-properties",
      name: "Convert Scribidian properties in this folder",
      checkCallback: (checking) => {
        const file = this.activeFile();
        if (file === null) return false;
        const folder = this.settings.characterFolder;
        if (notesWithOldKey(this.app, file, folder).length === 0) return false;
        if (!checking) {
          void convertOldKeys(this.app, file, folder).then((count) => {
            new Notice(
              `Renamed the scribidian property to brass in ${count} notes.`,
            );
          });
        }
        return true;
      },
    });
    this.addCommand({
      id: "screenplay-project-open-project-note",
      name: "Screenplay project: Open project note",
      checkCallback: (checking) => {
        const file = this.activeFile();
        const project = file ? projectForPart(this.app, file) : null;
        if (project === null) return false;
        if (!checking)
          void this.app.workspace.getLeaf(false).openFile(project.file);
        return true;
      },
    });

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.activeMarkdownView();
        this.leftOffJump.check();
        this.scheduleRefresh();
        this.scheduleProjectNotes();
        this.obsidianOutline.refresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        this.noteContext.opened(file);
        if (file !== null) {
          const cache = this.app.metadataCache.getFileCache(file);
          this.noteChanges.remember(file.path, cache);
          if (file.extension === "md")
            this.noteTypeWatch.opened(
              file.path,
              cache?.frontmatter,
              cache !== null,
              file.stat.size === 0,
            );
        }
        this.tabIcons.refresh();
        this.modeButtons.refresh();
        this.activeMarkdownView();
        this.leftOffJump.check();
        this.scheduleRefresh();
        this.scheduleProjectNotes();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.scheduleRefresh();
        this.tabIcons.refresh();
        this.modeButtons.refresh();
        this.obsidianOutline.refresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", () => {
        this.obsidianOutline.edited();
        this.pageCounts.edited();
        this.scheduleRefresh();
      }),
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file, _data, cache) => {
        // This comes after every save. Only a save that changes what a
        // note is, or which notes go with it, needs a new look (#376).
        const changed = this.noteChanges.changed(file.path, cache);
        // A note open here just got a type (#424, #425).
        const became = this.noteTypeWatch.changed(file.path, cache.frontmatter);
        if (became !== null && this.isOpenInTab(file))
          void noteBecameType(this, file, became);
        if (changed.project) {
          this.forgetProjects();
          this.tabIcons.refresh();
          this.modeButtons.refresh();
        }
        if (changed.tags) this.tabIcons.refresh();
        if (changed.project || changed.tags) this.scheduleProjectNotes(true);
        this.obsidianOutline.refresh();
        if (file === this.activeFile()) this.scheduleRefresh();
      }),
    );
    const onVaultChange = () => {
      if (this.panelShows("threads") || this.panelShows("placeholders"))
        this.scheduleRefresh();
    };
    // Notes coming, going or moving change which script a note belongs with.
    const onFolderChange = () => {
      this.noteChanges.clear();
      this.forgetProjects();
      this.tabIcons.refresh();
      this.scheduleProjectNotes(true);
      onVaultChange();
    };
    // Answers from before Obsidian had read the whole vault may be wrong.
    let indexed = false;
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => {
        if (indexed) return;
        indexed = true;
        this.forgetProjects();
        this.tabIcons.refresh();
        this.scheduleProjectNotes(true);
      }),
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        onVaultChange();
        // Obsidian doesn't read .fountain files: no "changed" event comes.
        if (file instanceof TFile && file.extension === "fountain")
          this.obsidianOutline.refresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.noteTypeWatch.renamed(oldPath, file.path);
        if (file instanceof TFolder) {
          this.currentProject.renamed(oldPath, file.path);
          const folders = renameCharacterFolders(
            this.settings.characterFolders,
            oldPath,
            file.path,
          );
          if (folders !== null) void this.setCharacterFolders(folders);
        }
        onFolderChange();
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.noteTypeWatch.deleted(file.path);
        onFolderChange();
      }),
    );
    this.registerEvent(this.app.vault.on("create", onFolderChange));
    this.registerDomEvent(activeDocument, "selectionchange", () => {
      const activeElement = activeDocument.activeElement;
      if (
        activeElement?.instanceOf(HTMLElement) &&
        activeElement.closest(".cm-editor")
      ) {
        this.scheduleRefresh();
      }
    });

    this.app.workspace.onLayoutReady(() => {
      this.scheduleRefresh();
      this.scheduleProjectNotes();
      this.obsidianOutline.refresh();
    });
  }

  /**
   * Two overlapping reloads (Hot Reload plus a manual one) can make
   * Obsidian build two instances of the plugin: it checks for a loaded one,
   * waits for the script, then keeps whichever it made last. The other
   * stayed loaded but untracked, so its views were never unregistered and
   * the next load stopped at "Attempting to register an existing view
   * type" (#220). Only the instance Obsidian keeps registers anything, and
   * it first unloads any earlier instance still loaded.
   */
  private claimLiveInstance(): boolean {
    const plugins = (
      this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }
    ).plugins?.plugins;
    if (plugins !== undefined && plugins[this.manifest.id] !== this) {
      return false;
    }
    const holder = window as unknown as Record<symbol, unknown>;
    const previous = holder[LIVE_INSTANCE];
    if (previous instanceof Plugin && previous !== this) previous.unload();
    holder[LIVE_INSTANCE] = this;
    this.live = true;
    return true;
  }

  onunload(): void {
    // An instance that never claimed (see claimLiveInstance) set nothing up.
    if (!this.live) return;
    this.live = false;
    const holder = window as unknown as Record<symbol, unknown>;
    if (holder[LIVE_INSTANCE] === this) delete holder[LIVE_INSTANCE];
    applyScreenplayFont(null);
    this.tabIcons.clear();
    this.modeButtons.clear();
    this.obsidianOutline.detachAll();
    this.pageCounts.stop();
    this.statisticsWorker.dispose();
    applyLineCommentColor("");
    applyElementWidths(null);
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    if (this.projectNotesTimer !== null)
      window.clearTimeout(this.projectNotesTimer);
    this.clearProjectViewClasses();
  }

  /**
   * Every command goes through here, so the Command palette setting can
   * show or hide each one (#296). A hidden command isn't registered with
   * Obsidian, so it can't be run from a hotkey either.
   */
  addCommand(command: Command): Command {
    return this.trackCommand(command, false);
  }

  /** A command hidden by default: it has its own key or menu (Tab, ...). */
  private addExtraCommand(command: Command): void {
    this.trackCommand(command, true);
  }

  private trackCommand(command: Command, extra: boolean): Command {
    // Obsidian prefixes the id and name in place: keep a clean copy.
    const clean = { ...command };
    this.knownCommands.set(clean.id, {
      command: clean,
      extra: extra || HIDDEN_BY_DEFAULT.has(clean.id),
    });
    if (!this.commandShown(clean.id)) return clean;
    this.shownCommands.add(clean.id);
    return super.addCommand({ ...clean });
  }

  /** Whether a command is in the palette: the writer's choice or default. */
  commandShown(id: string): boolean {
    const choice = this.settings.commandVisibility[id];
    if (typeof choice === "boolean") return choice;
    const known = this.knownCommands.get(id);
    return known === undefined || !known.extra || this.settings.showAllCommands;
  }

  /** Every Brass command, in the order registered, for the setting. */
  listCommands(): { id: string; name: string; shown: boolean }[] {
    return [...this.knownCommands.values()].map(({ command }) => ({
      id: command.id,
      name: command.name.replace(/\u200b/gu, ""),
      shown: this.commandShown(command.id),
    }));
  }

  /** Add or remove commands to match the Command palette setting. */
  applyCommandVisibility(): void {
    for (const [id, { command }] of this.knownCommands) {
      const shown = this.commandShown(id);
      if (shown && !this.shownCommands.has(id)) {
        super.addCommand({ ...command });
        this.shownCommands.add(id);
      } else if (!shown && this.shownCommands.has(id)) {
        this.removeCommand(id);
        this.shownCommands.delete(id);
      }
    }
  }

  /** Goes up when the phone toolbar settings change (see phoneBar). */
  phoneToolbarVersion = 0;

  /** Redraw phone toolbars after their settings changed. */
  phoneToolbarChanged(): void {
    this.phoneToolbarVersion += 1;
    this.app.workspace.updateOptions();
  }

  /** The phone toolbar's buttons, from settings, in order. */
  private phoneButtons(): PhoneButton[] {
    const emoji = this.settings.phoneButtonLabels === "emoji";
    return normalizePhoneButtons(this.settings.phoneButtonItems)
      .filter((item) => item.shown)
      .flatMap(({ action }) => {
        const info = phoneActionInfo(action);
        if (!info) return [];
        return [
          {
            label: emoji ? info.emoji : info.words,
            name: info.name,
            run: (cm: EditorView, editor: Editor) =>
              this.runPhoneAction(action, cm, editor),
          },
        ];
      });
  }

  /** Sentence case for character lines in capitals (#390); null: off. */
  private sentenceCaseOptions(): SentenceCaseOptions | null {
    const { settings } = this;
    return settings.sentenceCaseCharacters
      ? {
          lines: settings.sentenceCaseLines,
          keepNames: settings.sentenceCaseKeepNames,
          variablePrefix: settings.variablePrefix,
        }
      : null;
  }

  /** What a phone toolbar button does. */
  private runPhoneAction(
    action: PhoneAction,
    cm: EditorView,
    editor: Editor,
  ): void {
    switch (action) {
      case "cycle":
        cycleElement(cm, this.sentenceCaseOptions());
        return;
      case "tab-back":
        pressTab(cm, true);
        return;
      case "tab":
        pressTab(cm, false);
        return;
      case "slug":
        newSceneLine(cm);
        return;
      case "mini-slug":
        openMiniSlug(this, editor);
        return;
      case "action":
        return forceElement(
          cm,
          "action",
          undefined,
          this.sentenceCaseOptions(),
        );
      case "character":
        // A new line with the character list open, as Enter then Smart Tab.
        newCharacterLine(cm);
        return;
      case "extension":
        if (isLikelyCharacterCue(editor.getLine(editor.getCursor().line)))
          openCharacterExtension(this, editor);
        else new Notice("Put the cursor on a character name first.");
        return;
      case "wryly":
        openParenthetical(this, editor);
        return;
      case "transition":
        openTransition(this, editor);
        return;
      case "centered":
        return forceElement(cm, "centered");
      case "dual-dialogue":
        return toggleDualDialogueInEditor(editor);
    }
  }

  async loadSettings(): Promise<void> {
    let stored = (await this.loadData()) as Record<string, unknown> | null;
    if (stored === null) {
      // First start after the rename: take Scribidian's settings along.
      const old = await readOldSettings(this.app);
      if (old !== null) {
        stored = old;
        this.cameFromScribidian = true;
      }
    }
    this.settings = migrateSettings(stored);
    if (this.cameFromScribidian) await this.saveData(this.settings);
  }

  /** Apply the "Screenplay font" setting to the app window. */
  applyScreenplayFont(): void {
    applyScreenplayFont(
      screenplayFontCss(
        this.settings.screenplayFont,
        this.settings.screenplayFontCustom,
      ),
    );
    applyLineCommentColor(this.settings.lineCommentColor);
    applyThreadColor(this.settings.threadColor);
    applyElementWidths(this.elementWidths());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.settingsGeneration += 1;
    // What counts as a script is a setting.
    this.forgetProjects();
    this.pageCounts.settingsChanged();
  }

  /**
   * Open .fountain files as notes. Another plugin (or Custom File
   * Extensions) may have claimed .fountain already; Obsidian then refuses a
   * second claim, which would otherwise stop Brass from loading.
   */
  /**
   * Register the editor extensions, first dropping any left by an earlier
   * load. Two reloads at once (Hot Reload and a manual reload) could leave
   * a second copy; Obsidian's next reconfigure then failed ("Config merge
   * conflict") before it could note how to remove the new copy, so every
   * reload leaked another one and settings stopped redrawing editors until
   * a restart. Our own clean-up runs on unload whatever Obsidian managed.
   */
  private registerOwnEditorExtensions(extensions: Extension[]): void {
    const workspace = this.app.workspace as unknown as {
      editorExtensions?: unknown[];
    };
    const list = workspace.editorExtensions;
    const ours = (item: unknown): boolean =>
      Array.isArray(item) &&
      (item as unknown as Record<symbol, unknown>)[EXTENSIONS_TAG] === true;
    Object.defineProperty(extensions, EXTENSIONS_TAG, { value: true });
    if (Array.isArray(list)) {
      for (let index = list.length - 1; index >= 0; index -= 1) {
        if (ours(list[index])) list.splice(index, 1);
      }
      this.register(() => {
        const at = list.indexOf(extensions);
        if (at === -1) return;
        list.splice(at, 1);
        this.app.workspace.updateOptions();
      });
    }
    this.registerEditorExtension(extensions);
  }

  /**
   * registerView, first clearing a registration of the same type left by an
   * earlier copy of Brass that was never unloaded (#220). Otherwise
   * registerView throws and the rest of onload never runs.
   */
  private registerOwnView(
    type: string,
    creator: Parameters<Plugin["registerView"]>[1],
  ): void {
    const registry = this.viewRegistry();
    if (registry?.viewByType?.[type] !== undefined) {
      registry.unregisterView?.(type);
    }
    this.registerView(type, creator);
  }

  private viewRegistry():
    | {
        viewByType?: Record<string, unknown>;
        typeByExtension?: Record<string, string>;
        unregisterView?: (type: string) => void;
        unregisterExtensions?: (extensions: string[]) => void;
      }
    | undefined {
    return (this.app as unknown as { viewRegistry?: never }).viewRegistry;
  }

  private registerFountainExtension(): void {
    // Already opened as notes: most likely left by an earlier copy of
    // Brass that was never unloaded (#220). Take it over, so ours is
    // the registration that goes when Brass unloads.
    const registry = this.viewRegistry();
    if (registry?.typeByExtension?.fountain === "markdown") {
      registry.unregisterExtensions?.(["fountain"]);
    }
    try {
      this.registerExtensions(["fountain"], "markdown");
    } catch {
      new Notice(
        "Brass: another plugin already opens .fountain files. Brass " +
          "still works in them if that plugin opens them as notes. Otherwise, " +
          "turn off that plugin's .fountain support and restart Obsidian.",
        15000,
      );
    }
  }

  /**
   * The two editor modes (Settings > Editor layout):
   *
   * - Script mode ("Screenplay layout"): the page is laid out like a
   *   screenplay and Brass may shape typing, e.g. Smart Enter.
   * - Plain mode ("Plain Fountain text"): plain text with free typing.
   *   Suggestions and Smart Tab still work; Enter is always Obsidian's own.
   *
   * Behavior that changes typing beyond suggestions and Tab belongs to
   * script mode only. See docs/EDITOR_MODES.md for the full list.
   */
  isScriptMode(): boolean {
    return this.settings.editorLayout === "screenplay";
  }

  /** Whether a per-mode typing setting is on in the current mode. */
  typingChangeEnabled(
    change:
      | "capitalizeLineStarts"
      | "capitalizeSentences"
      | "uppercaseSluglines"
      | "uppercaseTransitions"
      | "uppercaseCharacters"
      | "highlightVariables"
      | "lockBlankLines",
  ): boolean {
    const mode = this.isScriptMode() ? "Script" : "Plain";
    return this.settings[`${change}${mode}`];
  }

  /** Switch between script and plain mode, and say which one is on. */
  async toggleEditorMode(): Promise<void> {
    await this.setEditorMode(!this.isScriptMode());
    new Notice(
      this.isScriptMode()
        ? "Brass: script mode (screenplay layout)"
        : "Brass: plain mode (Fountain text)",
    );
  }

  /** Kinds shown again after the writer went to them (#407), until hidden. */
  private readonly revealed = new Set<HideKind>();

  /** How a kind of text shows in the editor now (#407). */
  shownWay(kind: HideKind): ShowWay {
    if (this.revealed.has(kind)) return "show";
    return this.settings.shownText[kind][
      this.isScriptMode() ? "script" : "fountain"
    ];
  }

  /**
   * The writer went to hidden text on purpose (the outline, a link to a
   * heading, a search): show that kind again, and say so in a banner at
   * the side of the note, with a button to hide it again (#407).
   */
  revealHidden(kind: HideKind, view: EditorView): void {
    if (this.revealed.has(kind)) return;
    this.revealed.add(kind);
    // After this update: changing the editors inside it isn't allowed.
    window.setTimeout(() => this.app.workspace.updateOptions(), 0);
    const host = view.dom.closest<HTMLElement>(".workspace-leaf-content");
    if (!host) return;
    host.querySelector(".brass-reveal-banner")?.remove();
    const plural: Record<HideKind, string> = {
      heading: "Headings",
      synopsis: "Synopses",
      comment: "Comments",
      thread: "Threads",
      task: "Tasks",
    };
    const banner = host.createDiv({ cls: "brass-reveal-banner" });
    banner.setAttribute("role", "status");
    banner.createDiv({
      cls: "brass-reveal-text",
      text: `${plural[kind]} are showing: you went to a hidden ${KIND_NAMES[kind]}.`,
    });
    const buttons = banner.createDiv({ cls: "brass-reveal-buttons" });
    const hide = buttons.createEl("button", { text: "Hide again" });
    const close = buttons.createEl("button", {
      text: "Keep showing",
      cls: "brass-reveal-keep",
    });
    hide.addEventListener("click", () => {
      this.revealed.delete(kind);
      this.app.workspace.updateOptions();
      banner.remove();
    });
    close.addEventListener("click", () => banner.remove());
  }

  /** Reading-view renderers by their sizer element (#428). */
  private readingRenderers = new WeakMap<HTMLElement, PreviewRenderer>();
  /** Whether a drawing is of a script, once per note text (#428). */
  private readingScript = new WeakMap<
    PreviewRenderer,
    { path: string; text: string; settings: number; script: boolean }
  >();
  /** Goes up with every settings save, so cached answers are redone. */
  private settingsGeneration = 0;

  /**
   * The reading-view renderer drawing into `container`, from the open tabs
   * (a handful, once per drawing). Null for anything else, such as an
   * embed or a hover preview.
   */
  private readingRenderer(
    container: HTMLElement | undefined,
  ): PreviewRenderer | null {
    if (!container) return null;
    const known = this.readingRenderers.get(container);
    if (known) return known;
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const renderer = (
        leaf.view as unknown as { previewMode?: { renderer?: PreviewRenderer } }
      ).previewMode?.renderer;
      if (renderer?.sizerEl === container) {
        this.readingRenderers.set(container, renderer);
        return renderer;
      }
    }
    return null;
  }

  /**
   * Whether the note being drawn is a script. Reading view asks once per
   * section; a long script has thousands, so the answer is kept for the
   * drawing (the same note text and settings, #428).
   */
  private readingIsScript(
    path: string,
    renderer: PreviewRenderer | null,
  ): boolean {
    const text = renderer?.lastText;
    const known = renderer ? this.readingScript.get(renderer) : undefined;
    if (
      known?.path === path &&
      known.text === text &&
      known.settings === this.settingsGeneration
    ) {
      return known.script;
    }
    const file = this.app.vault.getFileByPath(path);
    const script = file !== null && this.isScreenplayFile(file);
    if (renderer && typeof text === "string") {
      this.readingScript.set(renderer, {
        path,
        text,
        settings: this.settingsGeneration,
        script,
      });
    }
    return script;
  }

  /** Draw open reading views again, after "What shows" changes (#407). */
  refreshReadingViews(): void {
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView) || view.getMode() !== "preview") {
        return;
      }
      view.previewMode.rerender(true);
    });
  }

  /** Turn script mode on or off (the view button, #406, and the toggle). */
  async setEditorMode(script: boolean): Promise<void> {
    this.settings.editorLayout = script ? "screenplay" : "plain";
    await this.saveSettings();
    this.app.workspace.updateOptions();
    this.modeButtons.refresh();
  }

  /** Turn strict cursor placement on or off for the current mode. */
  async toggleStrictCursor(): Promise<void> {
    const key = this.isScriptMode()
      ? "lockBlankLinesScript"
      : "lockBlankLinesPlain";
    this.settings[key] = !this.settings[key];
    await this.saveSettings();
    this.app.workspace.updateOptions();
    const mode = this.isScriptMode() ? "script" : "Fountain";
    new Notice(
      `Brass: strict cursor placement ${this.settings[key] ? "on" : "off"} (${mode} mode)`,
    );
  }

  /**
   * Which script a non-screenplay note belongs with (#290, #321): the
   * script naming it as its outline, or the script or project in its
   * folder. Kept per note until a note's properties change or notes are
   * added, removed or moved, so editor code can ask on every keystroke.
   */
  private readonly scriptForNoteCache = new Map<string, TFile | null>();
  /** The project folder of each note asked about. */
  private readonly projectFolderCache = new Map<string, TFolder | null>();
  private readonly noteChanges = new NoteChanges();
  private readonly noteTypeWatch = new NoteTypeWatch((frontmatter) =>
    noteTypeOf(frontmatter, this.settings.noteTypes),
  );

  /** Look for scripts and projects again when next asked (#376). */
  private forgetProjects(): void {
    this.scriptForNoteCache.clear();
    this.projectFolderCache.clear();
    forgetLinkedNotes(this.app);
  }

  scriptForNote(file: TFile): TFile | null {
    if (this.scriptForNoteCache.has(file.path)) {
      return this.scriptForNoteCache.get(file.path) ?? null;
    }
    const script = this.isProjectFile(file)
      ? null
      : scriptForRelatedNote(
          this.app,
          file,
          (candidate) => this.isProjectFile(candidate),
          // A boneyard or outline in screenplay format isn't the script.
          (candidate) => this.isScript(candidate),
        );
    this.scriptForNoteCache.set(file.path, script);
    return script;
  }

  /**
   * A screenplay or a note of its project (#321): where the writing
   * helpers that aren't about the page work ("&&" threads, "$" colors).
   */
  isProjectNote(file: TFile | null): boolean {
    if (file === null) return false;
    return this.isScreenplayFile(file) || this.scriptForNote(file) !== null;
  }

  isScreenplayFile(file: TFile | null): boolean {
    const properties = this.notePropertiesForFile(file);
    return isScreenplayMode(
      file,
      properties.state === "ready" ? properties.frontmatter : undefined,
      this.settings,
    );
  }

  notePropertiesForFile(file: TFile | null): NoteProperties {
    if (file === null) return { state: "loading" };
    const cache = this.app.metadataCache.getFileCache(file);
    const view = this.activeMarkdownView();
    // Only the frontmatter matters here; copying the whole note on every
    // keystroke was a large part of typing lag in long scripts.
    const editorSource = view?.file === file ? frontmatterSource(view) : null;
    // Reading views can have an empty editor; do not mistake that for removed properties.
    const source =
      editorSource === "" && (view?.getMode() !== "source" || cache == null)
        ? null
        : editorSource;
    return resolveNoteProperties(
      source,
      cache != null,
      cache?.frontmatter,
      (text) => {
        const info = getFrontMatterInfo(text);
        if (!info.exists) {
          if (/^\uFEFF?---(?:\r?\n|$)/u.test(text))
            throw new Error("Properties are still loading or incomplete.");
          return undefined;
        }
        const properties: unknown = parseYaml(info.frontmatter);
        if (properties === null || properties === undefined) return undefined;
        if (typeof properties !== "object" || Array.isArray(properties))
          throw new Error("Properties must be a mapping.");
        return properties as Record<string, unknown>;
      },
    );
  }

  isCharacterFile(file: TFile | null): boolean {
    if (file === null || file.extension !== "md") return false;
    const properties = this.notePropertiesForFile(file);
    return (
      properties.state === "ready" &&
      isCharacterFrontmatter(properties.frontmatter)
    );
  }

  isProjectFile(file: TFile | null): boolean {
    if (file === null || file.extension !== "md") return false;
    const properties = this.notePropertiesForFile(file);
    return (
      properties.state === "ready" &&
      isScreenplayProjectFrontmatter(properties.frontmatter)
    );
  }

  refreshStatus(): void {
    this.refreshProjectViewClasses();
    this.refreshThreads();
    this.refreshPlaceholders();
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }

    if (!this.settings.statusBarEnabled) {
      this.statusBarItem?.hide();
      return;
    }

    const view = this.activeMarkdownView();
    const file = view?.file ?? null;
    if (
      view === null ||
      (!this.isScreenplayFile(file) && !this.isProjectFile(file))
    ) {
      this.statusBarItem?.hide();
      return;
    }

    void this.refreshStatusFor(view);
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    // Counting a long script takes a while: wait until typing pauses, then
    // until the browser is idle, so it never delays the next keystroke.
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(() => this.refreshStatus(), {
          timeout: 1000,
        });
      else this.refreshStatus();
    }, this.settings.updateDelayMs);
  }

  /** The statistics of the view's script, and the notes it's made of. */
  private async statisticsFor(
    view: MarkdownView,
  ): Promise<{ statistics: ScreenplayStatistics; parts: ScriptPart[] } | null> {
    const file = view.file;
    if (file === null) return null;
    // A single screenplay note whose text hasn't changed (a cursor move):
    // reuse the last count without reading or parsing the note again.
    const doc = editorDoc(view);
    const settingsKey = JSON.stringify([
      this.settings.pageSize,
      this.settings.minutesPerPage,
      this.settings.cleanExportPdf,
      this.settings.markCapitalsAsAction,
    ]);
    const single =
      doc !== null &&
      this.isScreenplayFile(file) &&
      projectForFile(this.app, file) === null;
    const cached = this.statisticsCache;
    if (
      single &&
      cached !== null &&
      cached.doc === doc &&
      cached.settingsKey === settingsKey
    ) {
      return cached;
    }
    const counts = {
      cleanExport: this.settings.cleanExportPdf,
      markCapitalsAsAction: this.settings.markCapitalsAsAction,
      pageSize: this.settings.pageSize,
      minutesPerPage: this.settings.minutesPerPage,
    };
    let key = "";
    let parts: ScriptPart[];
    let statistics: ScreenplayStatistics;
    if (single) {
      // A single note: everything but the frontmatter title is counted in
      // the background worker, so the main thread only copies the text.
      const text = view.editor.getValue();
      parts = [{ path: file.path, source: text }];
      statistics = await this.statisticsWorker.compute({
        source: stripObsidianFrontmatter(text),
        titlePage: frontmatterTitlePage(text),
        ...counts,
      });
    } else {
      const context = await loadScreenplayContext(
        this.app,
        file,
        this.settings.characterFolder,
        this.isScreenplayFile(file) ? view.editor.getValue() : undefined,
      );
      // Cursor moves refresh the status too; recount only when the text
      // or a setting it depends on changed.
      key = JSON.stringify([
        context.source,
        context.document.titlePage ?? null,
        settingsKey,
      ]);
      if (this.statisticsCache?.key === key) {
        return this.statisticsCache;
      }
      parts = context.parts.map(({ path }, at) => ({
        path,
        source: context.partSources[at] ?? "",
      }));
      statistics = await this.statisticsWorker.compute({
        source: context.source,
        titlePage: context.document.titlePage,
        ...counts,
      });
    }
    const counted = {
      key,
      statistics,
      parts,
      doc: single ? doc : null,
      settingsKey,
    };
    this.statisticsCache = counted;
    return counted;
  }

  /** Background thread for statistics, the current page and the suggestion index. */
  readonly statisticsWorker = new StatisticsWorker();
  readonly obsidianOutline = new ObsidianOutline(this);

  /** The PDF's pages, for the status bar and both outlines (#385). */
  readonly pageCounts = new PageCounts({
    compute: (sources) =>
      this.statisticsWorker.pageMap({ sources, ...this.pageSettings() }),
    settings: () => JSON.stringify(this.pageSettings()),
    changed: () => {
      const view = this.activeMarkdownView();
      if (view !== null) this.renderStatus(view);
      this.obsidianOutline.pagesChanged();
    },
  });

  /** What decides where pages break, as in a clean PDF. */
  private pageSettings() {
    return {
      cleanExport: this.settings.cleanExportPdf,
      markCapitalsAsAction: this.settings.markCapitalsAsAction,
      pageSize: this.settings.pageSize,
      continued: this.settings.pdfContinued,
      indentAction: this.settings.indentActionWithSpaces,
      widths: this.elementWidths(),
    };
  }

  /** The widths of dialogue and wrylies, in characters (#433). */
  elementWidths(): ElementWidths {
    return {
      dialogue: clampWidth(this.settings.dialogueWidth, DIALOGUE_WIDTH),
      parenthetical: clampWidth(this.settings.wrylyWidth, WRYLY_WIDTH),
    };
  }

  private statisticsCache: {
    key: string;
    statistics: ScreenplayStatistics;
    parts: ScriptPart[];
    /** The editor's text this count is for (single notes only). */
    doc: unknown;
    settingsKey: string;
  } | null = null;

  private async showStatistics(view: MarkdownView): Promise<void> {
    const counted = await this.statisticsFor(view);
    if (counted === null) return;
    const { map } = await this.pageCounts.count(counted.parts);
    new StatisticsModal(
      this.app,
      withPages(counted.statistics, map, this.settings.minutesPerPage),
    ).open();
  }

  private async refreshStatusFor(view: MarkdownView): Promise<void> {
    const file = view.file;
    const counted = await this.statisticsFor(view);
    // Only when something shows them. The first count is waited for, so the
    // numbers don't change right after they appear.
    const showsPages =
      this.settings.showEstimatedPages ||
      this.settings.showCurrentPage ||
      this.settings.showEstimatedRuntime;
    if (counted !== null && showsPages)
      await this.pageCounts.count(counted.parts);
    if (
      counted === null ||
      file === null ||
      file !== this.activeFile() ||
      (projectForFile(this.app, file) === null && !this.isScreenplayFile(file))
    )
      return;
    this.lastStatus = { file, ...counted };
    this.renderStatus(view);
  }

  /** Statistics from the last full refresh, reused when only the cursor moves. */
  private lastStatus: {
    file: TFile;
    statistics: ScreenplayStatistics;
    parts: ScriptPart[];
  } | null = null;
  private cursorTimer: number | null = null;

  /** The cursor moved: update the current page without recounting. */
  onCursorMoved(): void {
    if (
      !this.settings.statusBarEnabled ||
      (!this.settings.showCurrentPage && !this.settings.showCurrentElement)
    ) {
      return;
    }
    if (this.cursorTimer !== null) window.clearTimeout(this.cursorTimer);
    this.cursorTimer = window.setTimeout(() => {
      this.cursorTimer = null;
      const render = (): void => {
        const view = this.activeMarkdownView();
        if (view !== null && view.file === this.lastStatus?.file) {
          this.renderStatus(view);
        }
      };
      // Finding the page reads the script up to the cursor: do it when the
      // browser is idle, so it doesn't delay a keystroke.
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(render, { timeout: 1000 });
      else render();
    }, 150);
  }

  /**
   * The page the cursor is on, looked up in the script's pages. Only when
   * it can't be laid out is it estimated from the text up to the cursor, in
   * the background worker; that returns the last known page (or null)
   * while a new count runs, and the status redraws when it arrives.
   */
  private currentPage(view: MarkdownView): number | null {
    const counted = view.file && this.pageCounts.latest(view.file.path);
    if (counted?.map)
      return pageAt(counted.map, counted.part, view.editor.getCursor().line);
    // Same text, same line: the same page (the status refreshing after a
    // count, or the cursor moving within a line).
    const doc = editorDoc(view);
    const line = view.editor.getCursor().line;
    const cached = this.currentPageCache;
    if (cached !== null && cached.doc === doc && cached.line === line)
      return cached.page;
    const pending = this.pendingPage;
    if (pending === null || pending.doc !== doc || pending.line !== line) {
      this.pendingPage = { doc, line };
      // Only the text up to the end of the cursor's line is needed.
      const upToLine = view.editor.getRange(
        { line: 0, ch: 0 },
        { line, ch: view.editor.getLine(line).length },
      );
      this.statisticsWorker
        .currentPage({
          upToLine,
          cleanExport: this.settings.cleanExportPdf,
          markCapitalsAsAction: this.settings.markCapitalsAsAction,
          pageSize: this.settings.pageSize,
        })
        .then((page) => {
          const waiting = this.pendingPage;
          if (waiting !== null && waiting.doc === doc && waiting.line === line)
            this.pendingPage = null;
          this.currentPageCache = { doc, line, page };
          const current = this.activeMarkdownView();
          if (current !== null && editorDoc(current) === doc)
            this.renderStatus(current);
        })
        .catch(() => {
          this.pendingPage = null;
        });
    }
    return cached?.page ?? null;
  }

  private pendingPage: { doc: unknown; line: number } | null = null;

  private currentPageCache: {
    doc: unknown;
    line: number;
    page: number;
  } | null = null;

  private renderStatus(view: MarkdownView): void {
    const last = this.lastStatus;
    if (last === null || view.file !== last.file) return;
    const currentPage =
      this.settings.showCurrentPage && this.isScreenplayFile(last.file)
        ? this.currentPage(view)
        : null;
    const path = last.parts[0]?.path;
    const pages =
      path === undefined ? null : (this.pageCounts.latest(path)?.map ?? null);
    const statistics = withPages(
      last.statistics,
      pages,
      this.settings.minutesPerPage,
    );
    const counts = formatScreenplayStatus(statistics, {
      estimatedPages: this.settings.showEstimatedPages,
      currentPage,
      estimatedRuntime: this.settings.showEstimatedRuntime,
      words: this.settings.showWordCount,
      scenes: this.settings.showSceneCount,
    });
    const element =
      this.settings.showCurrentElement && this.isScreenplayFile(last.file)
        ? this.currentElementLabel(view)
        : null;
    const status = [element, counts].filter(Boolean).join(" · ");
    this.statusBarItem?.setText(status);
    this.statusBarItem?.setAttribute(
      "aria-label",
      `Brass screenplay statistics: ${status}`,
    );
    this.statusBarItem?.show();
  }

  /**
   * The element the cursor is on, as the status bar shows it ("Dialogue"),
   * or null on a blank line or a line that isn't part of the script. A line
   * set to an element (Shift+Tab, Set line to…) counts as that element.
   */
  private currentElementLabel(view: MarkdownView): string | null {
    const cm = (view.editor as { cm?: unknown }).cm;
    const lines = view.editor.getValue().split("\n");
    const cursorLine = view.editor.getCursor("head").line;
    let forced: { line: number; kind: LineKind } | null = null;
    if (cm instanceof EditorView) {
      const set = cm.state.field(lineKindField, false) ?? null;
      if (set !== null) {
        forced = {
          line: cm.state.doc.lineAt(set.from).number - 1,
          kind: set.kind,
        };
      }
    }
    const kind = classifyLines(lines, { cursorLine, forced })[cursorLine];
    return kind ? (ELEMENT_LABELS[kind] ?? null) : null;
  }

  /**
   * Obsidian's "Follow link" (Alt+Enter by default, or the writer's own
   * hotkey) with the cursor on, in or right next to a thread goes to the
   * next place in it, as a click on the 🧵 does. Anywhere else the command
   * works as before. Undone when Brass is turned off.
   */
  private followLinkOnThreads(): void {
    const registry = (
      this.app as unknown as {
        commands?: { commands?: Record<string, Command | undefined> };
      }
    ).commands?.commands;
    const command = registry?.["editor:follow-link"];
    if (!command) return;
    const original = {
      checkCallback: command.checkCallback,
      editorCheckCallback: command.editorCheckCallback,
      editorCallback: command.editorCallback,
    };
    const onThread = (checking: boolean): boolean => {
      if (!this.settings.threadsEnabled) return false;
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      const cm = (view?.editor as { cm?: unknown } | undefined)?.cm;
      if (!(cm instanceof EditorView)) return false;
      const mark = this.threads.markAtCursor(cm);
      if (mark === null) return false;
      if (!checking) void this.threads.open(cm, mark, 1, false, false);
      return true;
    };
    if (original.checkCallback) {
      const call = original.checkCallback;
      command.checkCallback = (checking) =>
        onThread(checking) || call(checking);
    }
    if (original.editorCheckCallback) {
      const call = original.editorCheckCallback;
      command.editorCheckCallback = (checking, editor, context) =>
        onThread(checking) || call(checking, editor, context);
    }
    if (original.editorCallback) {
      const call = original.editorCallback;
      command.editorCallback = (editor, context) => {
        if (!onThread(false)) void call(editor, context);
      };
    }
    this.register(() => Object.assign(command, original));
  }

  /** Puts Completr's popup back as it was (see quietCompletr). */
  private restoreCompletr: () => void = () => {};

  /**
   * Keep Completr's popup out of screenplay notes (setting, #271). Called
   * again when the editor changes, in case Completr was turned on later.
   */
  quietCompletrIfOn(): void {
    if (!this.settings.quietCompletrInScripts) return;
    const restore = quietCompletr(
      this.app,
      (file) =>
        this.settings.quietCompletrInScripts &&
        file !== null &&
        (this.isScreenplayFile(file) || this.isProjectFile(file)),
    );
    const previous = this.restoreCompletr;
    this.restoreCompletr = () => {
      previous();
      restore();
    };
  }

  /**
   * Whether the boneyard commands work in `file`: a screenplay, or the note
   * a screenplay names in its `outline` property (#300).
   */
  boneyardSource(file: TFile | null): BoneyardSource | null {
    if (file === null) return null;
    if (this.isScreenplayFile(file)) return "script";
    if (file.extension !== "md") return null;
    return scriptByOutline(this.app, file, (other) =>
      this.isScreenplayFile(other),
    ) === null
      ? null
      : "outline";
  }

  /** What the note says it is in its `brass` property (#374). */
  private typeOf(file: TFile): NoteType | null {
    return noteType(this.app.metadataCache.getFileCache(file)?.frontmatter);
  }

  /** A screenplay that isn't a boneyard or outline in that format. */
  isScript(file: TFile): boolean {
    return this.isScreenplayFile(file) && this.typeOf(file) === null;
  }

  /**
   * A note that says it's an outline, that a script names as one, or
   * that's named after a script beside it.
   */
  private isOutline(file: TFile): boolean {
    if (file.extension !== "md" || this.isScript(file)) return false;
    const type = this.typeOf(file);
    if (type !== null) return type === "outline";
    return (
      scriptsNamedLike(this, file).length > 0 ||
      this.boneyardSource(file) === "outline"
    );
  }

  /**
   * Redraw threads after the Threads settings change (#298). With threads
   * off, the Threads panel closes too.
   */
  applyThreadSettings(): void {
    this.app.workspace.updateOptions();
    // Rendered Markdown draws threads once (#323): draw it again.
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView) {
        leaf.view.previewMode.rerender(true);
      }
    }
    // The Threads tab shows only while threads are on.
    for (const panel of this.panels()) panel.drawBar();
  }

  /** The Brass panels open now (#414). */
  private panels(): BrassPanelView[] {
    return this.app.workspace
      .getLeavesOfType(BRASS_PANEL_VIEW_TYPE)
      .map((leaf) => leaf.view)
      .filter((view) => view instanceof BrassPanelView);
  }

  private makePanelTab(name: PanelTabName, panel: BrassPanelView): PanelTab {
    switch (name) {
      case "project":
        return new ProjectNotesTab(panel, this);
      case "threads":
        return new ThreadsTab(panel, this);
      case "placeholders":
        return new PlaceholdersTab(panel, this);
      case "shown":
        return new ShownTab(panel, this);
    }
  }

  /**
   * Open the Brass panel in the right sidebar, at tab `tab` (or the one it
   * showed last), and return that tab.
   */
  async openPanel(
    tab: PanelTabName | null,
    reveal = true,
  ): Promise<PanelTab | null> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null =
      workspace.getLeavesOfType(BRASS_PANEL_VIEW_TYPE)[0] ?? null;
    if (leaf === null) {
      leaf = workspace.getRightLeaf(false);
      if (leaf === null) return null;
      await leaf.setViewState({
        type: BRASS_PANEL_VIEW_TYPE,
        active: false,
        ...(tab === null ? {} : { state: { tab } }),
      });
    }
    if (reveal) await workspace.revealLeaf(leaf);
    const view = leaf.view;
    if (!(view instanceof BrassPanelView)) return null;
    return view.pick(tab ?? view.current);
  }

  /** Open the Threads tab, showing thread `key` (or all of them). */
  async openThreads(key: string | null): Promise<void> {
    const tab = await this.openPanel("threads");
    if (tab instanceof ThreadsTab) tab.select(key);
  }

  /** Is a Brass panel showing tab `name`? */
  private panelShows(name: PanelTabName): boolean {
    return this.panels().some((panel) => panel.current === name);
  }

  private refreshThreads(): void {
    for (const panel of this.panels()) panel.refresh("threads");
  }

  /** Open the Placeholders tab (#341). */
  async openPlaceholders(): Promise<void> {
    await this.openPanel("placeholders");
  }

  private refreshPlaceholders(): void {
    for (const panel of this.panels()) panel.refresh("placeholders");
  }

  /** Tell projects and scripts apart, for the project functions. */
  readonly projectTests: ProjectTests = {
    isProject: (file) => this.isProjectFile(file),
    isScript: (file) => this.isScreenplayFile(file),
  };

  readonly currentProject = new CurrentProject(this.app);
  private projectNotesTimer: number | null = null;
  private projectListChanged = false;

  /** The folder of the open note's project, or null. */
  openProjectFolder(): TFolder | null {
    const file = this.activeFile();
    if (file === null) return null;
    const known = this.projectFolderCache.get(file.path);
    if (known !== undefined) return known;
    const folder = projectFolderOf(this.app, file, this.projectTests);
    this.projectFolderCache.set(file.path, folder);
    return folder;
  }

  openNotePath(): string | null {
    return this.activeFile()?.path ?? null;
  }

  /** Set the project the panels stay on; null follows the open note. */
  setCurrentProject(folder: TFolder | null): void {
    this.currentProject.set(folder);
    new Notice(
      folder === null
        ? "Brass: no current project. The panels follow the open note."
        : `Brass: current project set to ${folder.name}`,
    );
    this.refreshProjectNotes();
  }

  private async setCharacterFolders(folders: CharacterFolders): Promise<void> {
    this.settings.characterFolders = folders;
    await this.saveSettings();
    this.tabIcons.refresh();
    this.refreshProjectNotes();
  }

  /** Pick the character folder (#392) of the project in `project`. */
  pickCharacterFolder(project: TFolder): void {
    const { [project.path]: current, ...others } =
      this.settings.characterFolders;
    const folders = foldersInside(project);
    if (folders.length === 0 && current === undefined) {
      new Notice(`Brass: ${project.name} has no folders in it yet.`);
      return;
    }
    const items: (TFolder | null)[] = [
      ...(current === undefined ? [] : [null]),
      ...folders,
    ];
    new PickerModal(this.app, {
      title: `Character folder for ${project.name}`,
      placeholder: "Pick the folder with its character notes",
      items,
      itemText: (folder) =>
        folder === null
          ? "No character folder"
          : folder.path.slice(project.path.length + 1),
      onChoose: (folder) => {
        void this.setCharacterFolders(
          folder === null ? others : { ...others, [project.path]: folder.path },
        );
        new Notice(
          folder === null
            ? `Brass: ${project.name} has no character folder now.`
            : `Brass: character folder for ${project.name} set to ${folder.name}`,
        );
      },
    }).open();
  }

  /** Pick the project from a few folders, not the whole vault. */
  pickCurrentProject(): void {
    const others: TFile[] = [];
    this.app.workspace.iterateRootLeaves((leaf) => {
      const path = leaf.getViewState().state?.file;
      const file =
        typeof path === "string"
          ? this.app.vault.getAbstractFileByPath(path)
          : null;
      if (file instanceof TFile) others.push(file);
    });
    const items = projectChoices(
      this.app,
      this.activeFile(),
      others,
      this.currentProject.recent,
      this.projectTests,
    );
    if (items.length === 0) {
      new Notice(
        "Brass: open a note in the project's folder first, then set the current project. A project needs its own folder.",
      );
      return;
    }
    new PickerModal(this.app, {
      title: "Set current project",
      placeholder: "Pick the project's folder",
      items,
      itemText: (folder) => folder.path,
      onChoose: (folder) => this.setCurrentProject(folder),
    }).open();
  }

  /**
   * Open `file`: in the tab it's already in, or else in the current tab.
   * `newTab` always opens a new one.
   */
  async openNote(file: TFile, newTab: boolean): Promise<WorkspaceLeaf> {
    const { workspace } = this.app;
    const isOpenIn = (leaf: WorkspaceLeaf): boolean =>
      // A tab not shown since Obsidian started knows its file only here.
      leaf.getViewState().state?.file === file.path;
    let found: WorkspaceLeaf | null = null;
    if (!newTab) {
      const recent = workspace.getMostRecentLeaf();
      if (recent !== null && isOpenIn(recent)) found = recent;
      else
        workspace.iterateRootLeaves((leaf) => {
          if (found === null && isOpenIn(leaf)) found = leaf;
        });
    }
    const leaf = found ?? workspace.getLeaf(newTab ? "tab" : false);
    if (found === null) await leaf.openFile(file);
    else await workspace.revealLeaf(leaf);
    workspace.setActiveLeaf(leaf, { focus: true });
    return leaf;
  }

  /** Open the Project notes tab (#371). */
  async openProjectNotes(): Promise<void> {
    const tab = await this.openPanel("project");
    tab?.refresh(true);
  }

  /** `listChanged` false: only another note may be open. */
  refreshProjectNotes(listChanged = true): void {
    for (const panel of this.panels()) panel.refresh("project", listChanged);
  }

  /** Refresh Project notes once, a moment from now. Never while typing. */
  private scheduleProjectNotes(listChanged = false): void {
    this.projectListChanged ||= listChanged;
    if (this.projectNotesTimer !== null) return;
    this.projectNotesTimer = window.setTimeout(() => {
      this.projectNotesTimer = null;
      const changed = this.projectListChanged;
      this.projectListChanged = false;
      this.refreshProjectNotes(changed);
    }, 100);
  }

  openContinuityInspector(target?: TFile): void {
    new ContinuityInspectorModal(this, target).open();
  }

  /** Note type: Add template, for the note's own type (#425). */
  private async addTemplateToNote(file: TFile): Promise<void> {
    const role = this.tabIcons.role(file);
    const type = this.settings.noteTypes.find((item) => item.id === role);
    if (!type) {
      new Notice(
        "This note has no type yet. Pick one with the set type command.",
      );
      return;
    }
    if (!(await addNoteTemplate(this.app, file, type)))
      new Notice(
        `${type.name} has no template. Pick one in Settings → Note types.`,
      );
  }

  /** Note type: Set type: brass: <type>, then its template as set (#425). */
  private pickNoteType(file: TFile): void {
    new PickerModal(this.app, {
      title: "Set note type",
      placeholder: "Pick a type",
      items: this.settings.noteTypes,
      itemText: (type) => `${type.emoji ? `${type.emoji} ` : ""}${type.name}`,
      onChoose: (type) => {
        void this.app.fileManager.processFrontMatter(
          file,
          (frontmatter: Record<string, unknown>) => {
            frontmatter.brass = type.id;
          },
        );
      },
    }).open();
  }

  /** Whether a tab shows this note (only open tabs are looked at). */
  private isOpenInTab(file: TFile): boolean {
    return this.app.workspace
      .getLeavesOfType("markdown")
      .some(
        (leaf) => leaf.view instanceof MarkdownView && leaf.view.file === file,
      );
  }

  activeMarkdownView(): MarkdownView | null {
    const direct = this.app.workspace.getActiveViewOfType(MarkdownView);
    const views = this.app.workspace
      .getLeavesOfType("markdown")
      .map((leaf) => leaf.view)
      .filter((view): view is MarkdownView => view instanceof MarkdownView);
    return this.noteContext.resolve(
      direct,
      this.app.workspace.getActiveFile(),
      views,
      this.app.workspace.getActiveViewOfType(BrassPanelView) !== null,
    );
  }

  private activeFile(): TFile | null {
    return (
      this.activeMarkdownView()?.file ?? this.app.workspace.getActiveFile()
    );
  }

  private refreshProjectViewClasses(): void {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView) {
        leaf.view.containerEl.classList.toggle(
          "brass-project-note",
          this.isProjectFile(leaf.view.file),
        );
        // Reading view laid out like the page (#416).
        const file = leaf.view.file;
        leaf.view.containerEl.classList.toggle(
          "brass-reading-layout",
          this.settings.readingLayout &&
            file !== null &&
            this.isScreenplayFile(file),
        );
      }
    }
  }

  private clearProjectViewClasses(): void {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView) {
        leaf.view.containerEl.classList.remove(
          "brass-project-note",
          "brass-reading-layout",
        );
      }
    }
  }
}

/** The editor's CodeMirror document, whose identity changes with every edit. */
function editorDoc(view: MarkdownView): unknown {
  return (
    (view.editor as unknown as { cm?: { state?: { doc?: unknown } } }).cm?.state
      ?.doc ?? null
  );
}

/**
 * The start of the note up to the end of its frontmatter (the whole note
 * when it has none and is short), read line by line: enough to read the
 * properties without copying a long script.
 */
function frontmatterSource(view: MarkdownView): string {
  const editor = view.editor;
  const count = editor.lineCount();
  const first = editor.getLine(0) ?? "";
  if (count === 0 || (count === 1 && first === "")) return "";
  if (!/^\uFEFF?---\s*$/u.test(first)) return first;
  const lines = [first];
  for (let index = 1; index < Math.min(count, 2000); index += 1) {
    const line = editor.getLine(index);
    lines.push(line);
    if (/^(?:---|\.\.\.)\s*$/u.test(line)) break;
  }
  return `${lines.join("\n")}\n`;
}
