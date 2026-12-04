# Scenes in the outline, and Project notes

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
changes them, Brass tells you and brings back the normal Outline.

## Project notes

**Show project notes** opens the Project notes tab of the Brass panel (#414; the search box above it finds a note by name, #417), with the notes of a project: its project
note, scripts, outlines and boneyards first, then your groups, then Other notes.
Click a note to open it, or to go to its tab if it's open; Ctrl+click (Cmd+click
on a Mac) opens a new tab. Right-click for Obsidian's file menu. Groups start
closed: click one to open it, or the collapse icon to open or close them all.
The people icon picks the project's character folder: every file in it shows 🧍,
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

With no project set, Project notes follows the note you have open. **Set current
project**, or the pin in Project notes, keeps it on one project wherever you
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

In the Dev vault, with a script open:

1. Obsidian's Outline lists the sluglines under their headings, with page
   numbers and synopses. Click one: the script goes there.
2. Drag a scene to another place, then a heading with scenes under it. The text
   moves; Undo in the script puts it back.
3. Project notes lists the project's notes; the pin keeps it on that project
   when another note opens.
