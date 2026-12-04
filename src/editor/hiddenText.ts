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

import {
  ChangeSet,
  EditorSelection,
  EditorState,
  MapMode,
  Prec,
  RangeSetBuilder,
  StateField,
  Transaction,
  type ChangeSpec,
  type Extension,
  type Text,
  type TransactionSpec,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import { editorInfoField, type TFile } from "obsidian";
import {
  HIDE_KINDS,
  fenceMarker,
  frontmatterEnd,
  scanLine,
  scanText,
  type HideKind,
  type ShowWay,
  type Span,
} from "../screenplay/hiddenText";

/*
 * What shows in each mode, in the editor (#407; was synopses only, #352).
 * Headings, synopses and comments can each be shown, folded (the line
 * folds away and comes back while the cursor is on it; the line above gets
 * a mark to click) or hidden completely (the cursor skips it, a deletion
 * keeps it, and going there on purpose, from the outline or a link, shows
 * that kind again with a banner at the side).
 *
 * Speed: the whole note is read when the field starts, when the settings
 * or the file change, and after an edit that adds or removes a boneyard
 * mark ("/*", "*\/"), a code fence or touches the frontmatter. Any other
 * keystroke re-reads only the lines it touched, and a cursor move only
 * its old and new lines. Line numbers kept between edits are those of
 * hidden lines and of lines inside a boneyard or code fence.
 */

/** The mark on the line above folded text, per kind. */
export const FOLD_MARKS: Record<HideKind, string> = {
  heading: "🔖",
  synopsis: "📝",
  comment: "💬",
  thread: "🧵",
  task: "☑️",
};

const KIND_NAMES: Record<HideKind, string> = {
  heading: "heading",
  synopsis: "synopsis",
  comment: "comment",
  thread: "thread",
  task: "task",
};

export interface HiddenTextHost {
  /** How a kind shows in this editor now ("show" when the feature's off). */
  way: (kind: HideKind) => ShowWay;
  /** Links look like plain text in this editor's mode. */
  plainLinks: () => boolean;
  isScreenplayFile: (file: TFile) => boolean;
  /** The writer went to hidden text on purpose: show its kind again. */
  reveal: (kind: HideKind, view: EditorView) => void;
}

class MarkWidget extends WidgetType {
  constructor(
    readonly marks: string,
    readonly targets: readonly number[],
  ) {
    super();
  }

  eq(other: MarkWidget): boolean {
    return (
      other.marks === this.marks &&
      other.targets.length === this.targets.length &&
      other.targets.every((target, index) => target === this.targets[index])
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const span = createSpan({ cls: "brass-synopsis-mark brass-fold-mark" });
    span.textContent = ` ${this.marks}`;
    span.setAttribute("aria-label", "Show the hidden text");
    span.title = "Show the hidden text";
    span.addEventListener("mousedown", (event) => {
      event.preventDefault();
      const target = this.targets[0] ?? 0;
      const line = view.state.doc.lineAt(
        Math.min(target, view.state.doc.length),
      );
      view.dispatch({ selection: { anchor: line.to }, scrollIntoView: true });
      view.focus();
    });
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

/** Text shown in place of a hidden part (a thread's own text, #415). */
class TextWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }

  eq(other: TextWidget): boolean {
    return other.text === this.text;
  }

  toDOM(): HTMLElement {
    return createSpan({ text: this.text });
  }
}

/** Where something is open at the end of a line (boneyard, code fence). */
interface Open {
  boneyard: boolean;
  fence: string | null;
}

interface Wanted {
  on: boolean;
  path: string | null;
  ways: Record<HideKind, ShowWay>;
  plainLinks: boolean;
  /** Settings and file, as text, to see when to start again. */
  key: string;
}

interface HideState {
  wanted: Wanted;
  /** Last frontmatter line (1-based), 0 for none. */
  top: number;
  /** Whole lines of a kind, by 1-based number. */
  lines: Map<number, HideKind>;
  /** Comment parts of other lines, by line number. */
  comments: Map<number, Span[]>;
  /** Thread parts of other lines (#415), by line number. */
  threads: Map<number, Span[]>;
  /** Lines that end inside a boneyard or a code fence. */
  open: Map<number, Open>;
  decorations: DecorationSet;
  /** Text hidden completely, in document offsets (lines and parts). */
  locked: { from: number; to: number; kind: HideKind; line: boolean }[];
  /**
   * Where the writer is typing, until the cursor moves away: what they type
   * always shows, even a kind that's hidden (a new boneyard, `# Act`).
   */
  editing: number | null;
}

const COMPLEX = /\/\*|\*\/|```|~~~/u;

function cursorLines(state: EditorState): Set<number> {
  const lines = new Set<number>();
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number;
    const last = state.doc.lineAt(range.to).number;
    for (let at = first; at <= last && at - first < 1000; at += 1) {
      lines.add(at);
    }
  }
  return lines;
}

/** Read the whole note (see the speed note at the top). */
function fullScan(
  doc: Text,
): Pick<HideState, "top" | "lines" | "comments" | "threads" | "open"> {
  const lines: string[] = [];
  for (const text of doc.iterLines()) lines.push(text);
  const scan = scanText(lines);
  const byLine = (parts: [number, Span][]): Map<number, Span[]> => {
    const map = new Map<number, Span[]>();
    for (const [number, span] of parts) {
      const list = map.get(number) ?? [];
      list.push(span);
      map.set(number, list);
    }
    return map;
  };
  const comments = byLine(scan.comments);
  const threads = byLine(scan.threads);
  // Which lines end inside a boneyard or a fence, for later edits.
  const open = new Map<number, Open>();
  const top = frontmatterEnd(lines);
  let fence: string | null = null;
  let boneyard = false;
  for (let index = top; index < lines.length; index += 1) {
    const text = lines[index] ?? "";
    const marker = fenceMarker(text);
    if (fence !== null) {
      if (marker !== null && marker[0] === fence[0] && text.trim() === marker)
        fence = null;
    } else if (marker !== null && !boneyard) {
      fence = marker;
    } else {
      boneyard = scanLine(text, boneyard).inBoneyard;
    }
    if (boneyard || fence !== null) open.set(index + 1, { boneyard, fence });
  }
  return { top, lines: scan.lines, comments, threads, open };
}

/** The nearest line with text above `number` that isn't hidden. */
function lineAbove(
  doc: Text,
  number: number,
  hidden: (line: number) => boolean,
): number | null {
  for (let at = number - 1; at >= 1; at -= 1) {
    if (hidden(at)) continue;
    if (doc.line(at).text.trim() !== "") return at;
  }
  return null;
}

function decorate(
  state: EditorState,
  value: Pick<
    HideState,
    "lines" | "comments" | "threads" | "wanted" | "editing"
  >,
): Pick<HideState, "decorations" | "locked"> {
  const { doc } = state;
  const { ways } = value.wanted;
  const shown = cursorLines(state);
  const { editing } = value;
  const typingLine =
    editing === null || editing > doc.length
      ? null
      : doc.lineAt(editing).number;
  const hiddenLine = (number: number): boolean => {
    const kind = value.lines.get(number);
    if (kind === undefined || number === typingLine) return false;
    const way = ways[kind];
    return way === "hide" || (way === "fold" && !shown.has(number));
  };
  const points: {
    from: number;
    to: number;
    deco: Decoration;
    order: number;
  }[] = [];
  const locked: HideState["locked"] = [];
  const marks = new Map<number, { kinds: Set<HideKind>; targets: number[] }>();
  for (const [number, kind] of value.lines) {
    if (number > doc.lines || !hiddenLine(number)) continue;
    const line = doc.line(number);
    points.push({
      from: line.from,
      to: line.to,
      order: 1,
      deco: Decoration.replace({ block: true }),
    });
    if (ways[kind] === "hide") {
      locked.push({ from: line.from, to: line.to, kind, line: true });
      continue;
    }
    const above = lineAbove(doc, number, hiddenLine);
    if (above === null) continue;
    const mark = marks.get(above) ?? { kinds: new Set(), targets: [] };
    mark.kinds.add(kind);
    mark.targets.push(line.from);
    marks.set(above, mark);
  }
  // Parts of lines: comments, and threads (#415).
  const parts: [HideKind, Map<number, Span[]>][] = [
    ["comment", value.comments],
    ["thread", value.threads],
  ];
  for (const [partKind, partLines] of parts) {
    const partWay = ways[partKind];
    if (partWay === "show") continue;
    for (const [number, spans] of partLines) {
      if (number > doc.lines) continue;
      if (partWay === "fold" && shown.has(number)) continue;
      if (value.lines.has(number) && hiddenLine(number)) continue;
      const line = doc.line(number);
      for (const span of spans) {
        const from = line.from + span.from;
        const to = Math.min(line.to, line.from + span.to);
        if (to <= from) continue;
        if (editing !== null && editing >= from && editing <= to) continue;
        const deco =
          span.text === undefined
            ? Decoration.replace({})
            : Decoration.replace({ widget: new TextWidget(span.text) });
        points.push({ from, to, order: 2, deco });
        if (partWay === "hide") {
          locked.push({ from, to, kind: partKind, line: false });
        }
      }
    }
  }
  for (const [above, mark] of marks) {
    const at = doc.line(above).to;
    const text = [...mark.kinds].map((kind) => FOLD_MARKS[kind]).join("");
    points.push({
      from: at,
      to: at,
      order: 0,
      deco: Decoration.widget({
        widget: new MarkWidget(text, mark.targets),
        side: 1,
      }),
    });
  }
  points.sort((a, b) => a.from - b.from || a.order - b.order || a.to - b.to);
  const builder = new RangeSetBuilder<Decoration>();
  let last = -1;
  for (const point of points) {
    // Never overlap: a part inside a hidden line is already gone.
    if (point.from < last) continue;
    builder.add(point.from, point.to, point.deco);
    if (point.to > point.from) last = point.to;
  }
  locked.sort((a, b) => a.from - b.from);
  return { decorations: builder.finish(), locked };
}

/** Whether an edit could change lines beyond the ones it touched. */
function reachesFurther(tr: Transaction, top: number): boolean {
  let far = false;
  const before = tr.startState.doc;
  const after = tr.state.doc;
  tr.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
    if (far) return;
    const oldFrom = before.lineAt(fromA);
    if (oldFrom.number <= top + 1) far = true;
    if (
      COMPLEX.test(before.sliceString(oldFrom.from, before.lineAt(toA).to)) ||
      COMPLEX.test(
        after.sliceString(after.lineAt(fromB).from, after.lineAt(toB).to),
      )
    ) {
      far = true;
    }
  });
  return far;
}

/** Renumber line-keyed facts through an edit, dropping touched lines. */
function mapLines<T>(
  map: Map<number, T>,
  tr: Transaction,
  touched: Set<number>,
): Map<number, T> {
  const result = new Map<number, T>();
  const old = tr.startState.doc;
  const doc = tr.state.doc;
  for (const [number, fact] of map) {
    if (number > old.lines) continue;
    const from = tr.changes.mapPos(old.line(number).from, 1, MapMode.TrackDel);
    if (from === null) continue;
    const now = doc.lineAt(from).number;
    if (!touched.has(now)) result.set(now, fact);
  }
  return result;
}

export function createHiddenTextExtension(host: HiddenTextHost): Extension {
  const wanted = (state: EditorState): Wanted => {
    const file = state.field(editorInfoField, false)?.file ?? null;
    const path = file?.path ?? null;
    const screenplay = file !== null && host.isScreenplayFile(file);
    const ways = Object.fromEntries(
      HIDE_KINDS.map((kind) => [kind, screenplay ? host.way(kind) : "show"]),
    ) as Record<HideKind, ShowWay>;
    const on = Object.values(ways).some((way) => way !== "show");
    const plainLinks = screenplay && host.plainLinks();
    return {
      on,
      path,
      ways,
      plainLinks,
      key: JSON.stringify([path, ways, plainLinks]),
    };
  };

  const start = (state: EditorState): HideState => {
    const want = wanted(state);
    if (!want.on) {
      return {
        wanted: want,
        top: 0,
        lines: new Map(),
        comments: new Map(),
        threads: new Map(),
        open: new Map(),
        decorations: Decoration.none,
        locked: [],
        editing: null,
      };
    }
    const scan = fullScan(state.doc);
    return {
      wanted: want,
      ...scan,
      editing: null,
      ...decorate(state, { ...scan, wanted: want, editing: null }),
    };
  };

  const field = StateField.define<HideState>({
    create: (state) => start(state),
    update(value, tr) {
      const want = wanted(tr.state);
      if (want.key !== value.wanted.key) return start(tr.state);
      if (!want.on) return value;
      if (!tr.docChanged && tr.selection === undefined) return value;
      if (!tr.docChanged) {
        const head = tr.state.selection.main.head;
        const editing = value.editing === head ? head : null;
        // Only folding, and what's being typed, depend on the cursor.
        const folds = Object.values(want.ways).includes("fold");
        if (!folds && editing === value.editing) return value;
        const next = { ...value, editing };
        return { ...next, ...decorate(tr.state, next) };
      }
      const typed = tr.isUserEvent("input") || tr.isUserEvent("delete");
      const editing = typed ? tr.state.selection.main.head : null;
      if (reachesFurther(tr, value.top)) {
        const fresh = start(tr.state);
        if (editing === null || !fresh.wanted.on) return fresh;
        const next = { ...fresh, editing };
        return { ...next, ...decorate(tr.state, next) };
      }
      const { doc } = tr.state;
      const touched = new Set<number>();
      const ranges: [number, number][] = [];
      tr.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
        const first = doc.lineAt(fromB).number;
        const last = doc.lineAt(toB).number;
        ranges.push([first, last]);
        for (let at = first; at <= last; at += 1) touched.add(at);
      });
      const lines = mapLines(value.lines, tr, touched);
      const comments = mapLines(value.comments, tr, touched);
      const threads = mapLines(value.threads, tr, touched);
      const open = mapLines(value.open, tr, touched);
      for (const [first, last] of ranges) {
        let state: Open = open.get(first - 1) ?? {
          boneyard: false,
          fence: null,
        };
        for (let at = first; at <= last; at += 1) {
          const text = doc.line(at).text;
          if (state.fence === null) {
            const scan = scanLine(text, state.boneyard);
            if (scan.kind !== null) lines.set(at, scan.kind);
            if (scan.comments.length > 0) comments.set(at, scan.comments);
            if (scan.threads.length > 0) threads.set(at, scan.threads);
            state = { boneyard: scan.inBoneyard, fence: null };
          }
          if (state.boneyard || state.fence !== null) open.set(at, state);
        }
      }
      const next = { ...value, lines, comments, threads, open, editing };
      return { ...next, ...decorate(tr.state, next) };
    },
    provide: (f) => [
      // Above the thread spools (Prec.high): hidden text wins (#415).
      Prec.highest(
        EditorView.decorations.from(f, (value) => value.decorations),
      ),
      EditorView.atomicRanges.of((view) => {
        const { locked } = view.state.field(f);
        const builder = new RangeSetBuilder<Decoration>();
        for (const span of locked) {
          builder.add(span.from, span.to, Decoration.mark({}));
        }
        return builder.finish();
      }),
      EditorView.editorAttributes.from(f, (value): Record<string, string> =>
        value.wanted.plainLinks ? { class: "brass-plain-links" } : {},
      ),
    ],
  });

  /** The text hidden completely that holds `pos`, if any. */
  const lockedAt = (state: EditorState, pos: number) =>
    state
      .field(field)
      .locked.find((span) => span.line && pos >= span.from && pos <= span.to);

  // The cursor never rests in a line hidden completely: arrow keys and
  // clicks go on past it, the way they were going.
  const skip = EditorState.transactionFilter.of((tr) => {
    if (tr.selection === undefined || tr.docChanged) return tr;
    if (!tr.isUserEvent("select") || tr.isUserEvent("select.search")) return tr;
    const { state } = tr;
    const locked = tr.startState.field(field).locked;
    if (locked.length === 0) return tr;
    let moved = false;
    const ranges = tr.selection.ranges.map((range) => {
      const span = lockedAt(tr.startState, range.head);
      if (span === undefined) return range;
      moved = true;
      const old = tr.startState.selection.main.head;
      const down = range.head >= old;
      let line = state.doc.lineAt(range.head);
      // Blank lines next to it go too: strict placement would send the
      // cursor from a blank separator line back into the hidden one.
      while (lockedAt(tr.startState, line.from) || line.text.trim() === "") {
        if (down ? line.number >= state.doc.lines : line.number <= 1) break;
        line = state.doc.line(line.number + (down ? 1 : -1));
      }
      const target = down ? line.from : line.to;
      return range.empty
        ? EditorSelection.cursor(target)
        : EditorSelection.range(range.anchor, target);
    });
    if (!moved) return tr;
    return [
      tr,
      { selection: EditorSelection.create(ranges), sequential: true },
    ];
  });

  // Typing and deleting never touch text hidden completely: a deletion
  // across it keeps it, and the line breaks around it, and removes the rest.
  const guard = EditorState.transactionFilter.of((tr) => {
    if (!tr.docChanged) return tr;
    if (
      !tr.isUserEvent("input") &&
      !tr.isUserEvent("delete") &&
      !tr.isUserEvent("move")
    ) {
      return tr;
    }
    const locked = tr.startState.field(field).locked;
    if (locked.length === 0) return tr;
    const length = tr.startState.doc.length;
    const keep = locked.map((span) =>
      span.line
        ? {
            from: Math.max(0, span.from - 1),
            to: Math.min(length, span.to + 1),
          }
        : { from: span.from, to: span.to },
    );
    const specs: ChangeSpec[] = [];
    let touched = false;
    let cursorAt: number | null = null;
    tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
      const text = inserted.toString();
      if (fromA === toA) {
        const inside = locked.some(
          (span) => span.line && fromA > span.from && fromA < span.to,
        );
        if (inside) {
          touched = true;
          return;
        }
        specs.push({ from: fromA, insert: text });
        return;
      }
      const pieces = outside(keep, fromA, toA);
      const whole =
        pieces.length === 1 &&
        pieces[0]?.from === fromA &&
        pieces[0]?.to === toA;
      if (whole) {
        specs.push({ from: fromA, to: toA, insert: text });
        return;
      }
      touched = true;
      pieces.forEach((piece, index) => {
        specs.push({
          from: piece.from,
          to: piece.to,
          insert: index === 0 ? text : "",
        });
        if (index === 0 && cursorAt === null) cursorAt = piece.from;
      });
    });
    if (!touched) return tr;
    const changes = ChangeSet.of(specs, length);
    const spec: TransactionSpec = {
      changes,
      userEvent: tr.annotation(Transaction.userEvent) ?? "input",
      scrollIntoView: true,
    };
    if (cursorAt !== null) {
      spec.selection = { anchor: changes.mapPos(cursorAt, 1) };
    }
    return spec;
  });

  // Going to hidden text on purpose (the outline, a link to a heading, a
  // search result) shows that kind again.
  const reveal = EditorView.updateListener.of((update) => {
    for (const tr of update.transactions) {
      if (tr.selection === undefined) continue;
      if (
        (tr.isUserEvent("select") && !tr.isUserEvent("select.search")) ||
        tr.isUserEvent("input") ||
        tr.isUserEvent("delete") ||
        tr.isUserEvent("undo") ||
        tr.isUserEvent("redo")
      ) {
        continue;
      }
      const span = lockedAt(tr.startState, tr.selection.main.head);
      if (
        span !== undefined &&
        tr.selection.main.head <= update.startState.doc.length
      ) {
        host.reveal(span.kind, update.view);
        return;
      }
    }
  });

  // Highest precedence runs last: after strict placement's own filter,
  // which can move the cursor from a blank line onto a hidden one.
  return [field, Prec.highest(skip), guard, reveal];
}

/** Parts of [from, to) outside the `keep` spans (sorted). */
function outside(
  keep: readonly { from: number; to: number }[],
  from: number,
  to: number,
): { from: number; to: number }[] {
  const pieces: { from: number; to: number }[] = [];
  let at = from;
  for (const span of keep) {
    if (span.to <= at) continue;
    if (span.from >= to) break;
    if (span.from > at) pieces.push({ from: at, to: span.from });
    at = Math.max(at, span.to);
  }
  if (at < to) pieces.push({ from: at, to });
  return pieces;
}

export { KIND_NAMES };
