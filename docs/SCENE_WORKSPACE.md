# Scene outline and Project notes

## Scenes in Obsidian's outline

For scripts, Obsidian's own **Outline** also shows sluglines under their
headings, with approximate page numbers and synopses. Click one to go to it. It
updates when the script is saved and you pause for a second. Its search finds
sluglines and headings, but not synopses. Headings inside a boneyard or note are
left out. Other notes don't change, including boneyards and outlines.

Drag a row to move a scene, or a heading with everything under it. A heading
dropped between scenes goes after them, so it doesn't take over the scenes below
it. Undo reverses the move if the script is open for editing. If the script's
headings or sluglines have changed since the outline was updated, nothing moves:
wait a moment and try again. Scenes can be dropped only in the outline, not in a
note.

Turn it off in Settings → Outline → **Show scenes in Obsidian's outline**. It uses
parts of Obsidian that other plugins aren't promised. If an Obsidian update
changes them, Brass tells you and brings back the normal Outline. Use the Scene
outline below to edit synopses, move scenes between files, see a script in several files as one
outline, or stay on a set project.

## Scene outline

Open a screenplay or its project note, then click the clapperboard icon in the
ribbon, or use Cmd/Ctrl+P and search **Show scene outline**. The panel opens in the
right sidebar.

The panel is an outline of your headings (`# Act 1`, `## Sequence`) and
sluglines. A heading holds the headings below its level and its scenes; a
slugline is always one level under the heading it follows. Each row shows its
title, the approximate page it starts on, and its synopsis:

```
Act 1  ~p. 1
Act 1 synopsis
  The First Sequence  ~p. 1.1
  First sequence synopsis
    INT. HOUSE - DAY  ~p. 1.1
    Scene synopsis
    Subheading in first sequence  ~p. 2.7
      EXT. FIELD - DAY  ~p. 2.7
```

- Click a row to go to its line. Click the arrow beside a heading to open or
  close it. From the keyboard, use Enter, and the left and right arrow keys.
- The **…** button on a row, or a right-click, opens its options.
- The **search** icon shows a search field, as in Obsidian's outline. It looks in
  sluglines, headings and synopses, and keeps the headings above what it finds.
  Click the icon again, or press Escape in the field, to end the search.
- The **collapse** icon goes through three steps: only the main headings (`#`),
  then `#` and `##` headings with no sluglines, then everything. Steps that
  would look the same are skipped. If you've opened or closed rows yourself, it
  starts with the main headings. Scenes before the first heading always show.
- The last icon shows or hides the filters
  (part, character, location, time) and the buttons below. The filter icon
  changes color while a filter is on.
- The icons and the search field stay in view while the outline scrolls.
- The row the cursor is in is highlighted, or the closed heading it's inside.

The outline shows the open script, or the script of the open note (its outline,
say). With a current project set, it stays on that project; when the open note
isn't part of the script, the title is the name of the script or project note.

Page positions come from the PDF's own layout (a clean PDF with your settings,
without the title page). They're updated after 3 seconds without typing. A script in several files
has a row for each file; their order comes from `parts`. The plugin does not
scan your vault or create new chapter files.

## Create and describe

**New scene** (behind the icon at the top) lets you choose a part, destination and before/after position, or
the end of the part. Suggestions reuse preferred scene types/times and existing
locations; the full heading remains editable. Saving inserts only your heading
and optional synopsis, then places the cursor below them for writing.

**Edit synopsis** or **Add synopsis** (in a row's **…** menu) edits the Fountain
synopsis lines under a slugline or heading. Blank lines may come before them:

```fountain
INT. STATION - DAY
= Two strangers meet before the last train.

A clock ticks.
```

Synopses stay in Fountain source/export but are omitted from statistics and preview. Other source text is preserved.

## Rearrange safely

**Move up** and **Move down**, in a scene's **…** menu, move a complete scene within
its part. Clear filters first; otherwise use **Move to…** with an explicit destination. Destination choices include scene
numbers to distinguish repeated headings. A scene includes all text up to the
next heading or end of file; frontmatter, title metadata and pre-scene text stay
in place. Single-file changes use an editor transaction and normal undo.

Across parts, **Confirm move** requires both notes to be saved, unique resolved
project membership and an unchanged source/destination. A recovery copy is saved
before writing the destination and then removing the source block. A failed write
attempts rollback only where content still matches this operation; outside edits
are never overwritten. Cross-file writes are not atomic and are not a single
editor-undo action.

**Restore last move** (behind the icon at the top) previews the affected pre-move files and asks for
confirmation. It stops if either file has later edits, is missing or was renamed.
For a conflict, manually reconcile using the retained recovery copy; do not
discard later writing to force a restore. Each confirmed cross-file move replaces
the previous copy. It contains full before/after text in the plugin configuration
folder; see [Privacy](../PRIVACY.md) for retention and sync implications.

Navigation is available for unsupported boundary syntax, but mutations are
disabled with an explanation for sections, dual dialogue, boneyards, multiline
notes and code fences. Cross-file recovery rejects hidden or traversal paths.
Refresh a stale workspace before retrying.

## Project notes

**Show project notes** opens a panel with the notes of a project: its project
note, scripts, outlines and boneyards first, then your groups, then Other notes.
Click a note to open it, or to go to its tab if it's open; Ctrl+click (Cmd+click
on a Mac) opens a new tab. Right-click for Obsidian's file menu. Groups start
closed: click one to open it, or the collapse icon to open or close them all.
The people icon picks the project's character folder: every file in it shows 🧑,
unless its properties say it's something else.

A note is a boneyard (🦴) or an outline (📄) when its own properties say so:

```yaml
brass: boneyard
```

Use `brass: outline` for an outline. Only this property counts, not the notes
that link to it. Keep the script's `boneyard` and `outline` links too: they say
which script a note belongs to, and where Brass moves text. `screenplay: true`
only sets the format, so a boneyard in screenplay format has both properties.

Groups look like folders but never move a note. They are in Settings → Project
notes, one per line: a name, a colon, then tags, folders or both:

```
Character: #Character
Research: #Research
Scenes: #Scene, #Fragments
Places: #Location, Sets
Maps: /World/Maps
```

Folders start from the project's folder, or from the top of the vault with a `/`
first. A note needs only one of a group's tags or folders, and can be in several
groups.

**Exclude files with tags** (`#Archive, #Exclude` to start) leaves notes with any
of those tags out of every group, and out of Other notes. The notes at the top
(project note, scripts, outlines and boneyards) always show.

### The current project

With no project set, both panels follow the note you have open. **Set current
project**, or the pin in Project notes, keeps them on one project wherever you
go, until you run **Clear current project** or click the pin again. Each device
keeps its own choice.

A project is a folder: the one with the project note or, without one, the one
with the script. A script at the top of your vault has no project folder, so move
it into a folder of its own to use Project notes. To set a project, open one of
its notes first, unless you have set it before.

## Move text between the script and the outline

Select text in a script and run **Move selection to the outline**, or in an
outline and run **Move selection to the pages**. It moves as it is, under the same
heading in the other note. Both commands can have hotkeys.

- Brass goes by the links from **Link scene headings** first, then by the
  heading's name, at any level. A slugline can match too.
- The text goes at the end of that heading's own text, before its subheadings.
  In a script, that's after the scenes under that heading.
- A missing heading is added beside the same neighbors.
- If there's more than one place it could go, such as the same heading under
  another act, Brass asks. Close the dialog to move nothing.
- If you select headings, the text under each goes under its own heading.

A notice says where the text went. Each note has its own Undo: to reverse a move,
undo it in both. The other note has one only if it was open for editing. If
either note changes before the text is added, nothing moves. If your note changes
after that, the text stays in both, and a notice says so.

## Desktop acceptance checklist

Use only the isolated **Brass Test Vault**. Reload the plugin after installing
a new build. Open `Scene Workspace Demo/Project`, then open the Scenes panel.

1. Confirm four scenes in part order, under a row for each part. Click each
   slugline; check its original
   source, including the repeated station heading and Japanese heading.
2. Search `train` with the search icon. Open the filters with their icon, then
   try each filter and Clear filters. Narrow the sidebar;
   confirm headings, buttons and controls remain readable and keyboard-accessible.
3. Edit a synopsis. Check `= ...` source lines; confirm synopsis text is absent
   from preview and statistics.
4. Create a scene before an existing scene and at the end of the other part.
   Immediately type action: it should not replace the heading. Undo in the editor.
5. Move a scene with Move up and Move down, then undo. Check complete dialogue and comments travel
   with it; metadata and `FADE IN:` stay in place.
6. Save both parts. Use Move to… to place a scene in the other part, then Restore
   last move. Check both original contents are restored.
7. Move again, edit either affected file, and attempt restore: it must stop and
   preserve your edit. The recovery preview must remain available for reconciliation.
8. Open a move dialog, edit its source in another editor, then confirm: stale
   data must stop the move. Reload the plugin and confirm navigation/recovery
   still work. Add a section (`# Act`) in a disposable part: editing must disable
   with an explanation while navigation remains available.

Automated model, failure-recovery and Obsidian-adapter tests cover the source
safety paths. Live desktop acceptance is still required; this is not proof of
physical phone layout, undo, memory use or performance. Mobile testing remains
deferred until a device is available.
