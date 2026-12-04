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

/*
 * Search in the Brass panel's lists (#417): Project notes, Threads and
 * Placeholders are all trees of the same rows (an item: its own row, then
 * its children; or a single row). Typing narrows the tree already drawn:
 * a row shows if its name holds the text (any case), the name of a
 * thread, placeholder, note or group, not a line where one is used; an
 * item whose name matches shows whole; an item with a matching row inside shows, opened,
 * with only those rows. Nothing is looked up again.
 */

const HIDDEN = "brass-search-hidden";
const OPEN = "brass-search-open";
const ITEM = "brass-threads-item";

/** The text a row is found by: its name, not its counts or buttons. */
function rowText(row: Element): string {
  const name = row.querySelector(
    ".brass-threads-name, .brass-threads-note-name",
  );
  return (name ?? row).textContent?.toLocaleLowerCase() ?? "";
}

/** Take a search out of `el` and everything in it. */
function clear(el: Element): void {
  el.classList.remove(HIDDEN, OPEN);
  for (const each of Array.from(el.querySelectorAll(`.${HIDDEN}, .${OPEN}`)))
    each.classList.remove(HIDDEN, OPEN);
}

/** Show or hide `el` for `query`; whether it shows. */
function filter(el: Element, query: string): boolean {
  if (!el.classList.contains(ITEM)) {
    // A line where a thread or placeholder is used isn't a name to find.
    const shows =
      !el.classList.contains("brass-threads-place") &&
      rowText(el).includes(query);
    el.classList.toggle(HIDDEN, !shows);
    el.classList.remove(OPEN);
    return shows;
  }
  const self = el.querySelector(":scope > .brass-threads-self");
  if (self !== null && rowText(self).includes(query)) {
    clear(el);
    return true;
  }
  const children = el.querySelector(":scope > .brass-threads-children");
  let any = false;
  for (const child of Array.from(children?.children ?? []))
    if (filter(child, query)) any = true;
  el.classList.toggle(HIDDEN, !any);
  el.classList.toggle(OPEN, any);
  return any;
}

/**
 * Narrow the lists in `root` to `query` (empty: show everything). Returns
 * how many rows or items at the top of the lists still show, or null when
 * there's nothing to search.
 */
export function filterPanel(root: HTMLElement, query: string): number | null {
  const lists = Array.from(
    root.querySelectorAll(".brass-threads-list, .brass-outline"),
  );
  if (lists.length === 0) return null;
  const wanted = query.trim().toLocaleLowerCase();
  let shown = 0;
  for (const list of lists) {
    for (const child of Array.from(list.children)) {
      if (wanted === "") {
        clear(child);
        shown += 1;
      } else if (filter(child, wanted)) shown += 1;
    }
  }
  return shown;
}
