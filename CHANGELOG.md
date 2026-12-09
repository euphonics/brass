# Changelog

All notable changes to Brass (formerly Scribidian) are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Page numbers and scene lengths in the outline.** With sluglines in Obsidian's Outline, each shows the page it prints on and the scene's length: `p. 10 (2.5 pages)` (#440).
- **Go to note.** The banner after moving text to the boneyard or the outline has a **Go to note** link that opens that note in a new tab (#441).
- **Copy fountain code blocks.** A Copy button shows when you hover over a fountain code block (#443).
- **Click into a fountain code block** in live preview to edit it, at the line you clicked (#444).

- **Dialogue and wryly widths.** Settings → Look of the page → **Dialogue width** and **Wryly width** set the longest line, in characters (35 and 25 by default, as in Final Draft and Fade In). Script mode, reading view, the page preview, the PDF and page counts follow.
- **Space picks a character.** In the + list, Space picks the highlighted name and adds a space, so you can keep typing, like a text expander. Type names with spaces without them (+maryann for Mary Ann) or use the arrow keys. Settings → Suggestions → **Space picks a character**, on by default (#431).
- **Note types.** Settings → Note types: Character, Outline, Boneyard, Research, Beat sheet and One pager, plus any you add. Each has a tab emoji, a tag and a template. A note is a type when its `brass` property says so (`brass: research`) or it has the type's tag. When a note gets a type, Brass can add that type's template: automatically, after asking, or not at all, set apart for empty notes and notes with text. Commands: **Note type: Set type** and **Note type: Add template**.
- **New action line.** The command **Screenplay: New action line** starts a new paragraph of action under the speech or paragraph you're in, at the left margin, even if you type a name in capitals.
- **Search in the Brass panel.** A search box under the tab icons narrows Project notes and Placeholders as you type: notes, groups and placeholders whose name holds the text, any case. Groups with a match open. Each tab keeps its own search; Escape clears it (#417).
- **Sluglines on or off in the outline.** In a script, Obsidian's outline has a Brass button at the top: click it to hide the sluglines and see only your headings, again to bring them back. The logo is in color while sluglines show, gray while they're hidden, and the choice is remembered (#418).
- **Reading view looks like the page.** A script in reading view uses the screenplay font and the 60-character column, with characters, dialogue and wrylies indented and transitions on the right, like script mode. Settings → Look of the page → Screenplay layout in reading view, on by default (#416).
- **One Brass panel.** The Brass logo in the ribbon (or **Show panel**) opens one sidebar panel with a tab for each of Brass's panels: Project notes, Placeholders, and Show and hide. **Show project notes** and **Show placeholders** open their tab. A panel you had open becomes the Brass panel (#414).
- **Choose what shows in each mode.** The Show and hide tab of the Brass panel (the eye; or the command **Show and hide headings, synopses and comments**) lets you show, fold or hide headings, synopses and comments in Fountain mode, Script mode and reading view. Off means the whole line goes, not only its `#` or `=`. By default everything shows while you write, and reading view hides all three, so reading a script looks like the page. Folded lines come back while the cursor is on them. Hidden lines can't be reached: the arrow keys skip them, a deletion across them keeps them, and going to one from the outline or a link shows that kind again with a banner at the side to hide it again (#407).
- **Threads and tasks in Show and hide.** Threads (`[&gun]`) and tasks (`- [ ] call Sam`) can be shown, folded or hidden like headings, synopses and comments. A hidden `[&gun|the pistol]` leaves "the pistol". Hidden in reading view by default (#415).
- **Links as plain text.** In the same tab: links show as their text, without link color. On in reading view by default (#407).
- **Close boneyards as you type.** Typing `/*` adds the closing `*/` after the cursor, so a boneyard you start never hides the rest of the script. On by default; Settings → Typing helpers (#407).
- **Script mode in the view button.** In a script, the button at the top right that switches between editing and reading now goes round three ways and shows where you are: the pencil for Fountain text, a clapperboard for screenplay layout, and the book for reading. Each click goes to the next, and the Toggle script/Fountain mode command changes it too. Turn it off in Settings → Look of the page for Obsidian's own button (#406).

### Changed

- **Shift+Enter twice keeps the speech going.** In dialogue, a second Shift+Enter no longer opens the character list: the empty line gets Fountain's two spaces, which keep the speech together, and you keep typing dialogue.
- **Character notes show 🧍** on their tabs and in Project notes, instead of 🧑.
- **Pick the tab emoji.** Settings → Look of the page has a box for each kind of note: script, outline, boneyard and character. Leave one empty for the default.
- **A note's own tab emoji.** Add the property `brass_emoji` to any note, for example `brass_emoji: 👻`, and its tab and its row in Project notes show that instead (#404).
- **The wryly list doesn't start with the speaker.** Under BLAKE, `(to Blake)` goes to the bottom of the list instead of the top (#408).
- **Show synopses is now part of Show and hide, in the Brass panel.** Your choice carries over to the Script column (#407).
- **The archive note in the boneyard is a synopsis.** `= Archived on … from …`, so it doesn't print (#409).
- **The $ list finds a name by any part.** `$safe` lists `$amy's-safe-word` too, after names that start with `safe` (#412).
- **Link scene headings leaves a blank line under a heading.** The `= [[Outline#…]]` link goes one blank line below a `##` heading, and a blank line follows it when text comes right after. Under a slugline it still goes right below (#413).

### Fixed

- **Callouts are left alone.** The `>` lines inside a callout no longer show as transitions or open the transition list; Enter continues the callout (#438).
- **Set line to action holds after Shift+Enter.** A line set to action (or character, slugline, transition, centered) under the two-space line Shift+Enter leaves no longer goes back to dialogue when the cursor leaves (#437).
- **A name after Shift+Enter becomes a character on Enter.** Type a name in capitals on the line after Shift+Enter in a speech and press Enter: it starts a new speech, with dual dialogue for `^` (#439).

- **A `.` under a wryly stays dialogue.** Typing `.` at the start of a line right under a character, wryly or dialogue no longer turns it into a slugline: it isn't put in capitals and the slug list doesn't open (#435).
- **No jump from Reading back to editing.** In a long script, clicking the view button from Reading to Fountain landed a few lines lower than where you were reading; the line at the top now stays at the top (#432).
- **Faster switch to reading view.** A long script switches from Script to Reading much faster, and Obsidian stays responsive while it draws: at 500 pages, Brass's blocking work dropped from up to 10 seconds to under half a second (#428).
- **`---` after dialogue goes to the action margin.** Enter after dialogue starts a character line; a line that can't be a name there (symbols with no letter, like `---`, or Fountain's own marks such as `!` or `~`) now moves to the action margin as you type. `@` still forces a character (#427).
- **`&&` and `$` work in a script's Characters folder.** A script now covers the notes in the folders right under its own folder (Characters, Boneyard…), and a note whose `screenplays` property links to a script belongs with it (#426).
- **The outline catches up.** Obsidian's outline sometimes showed a script without its scenes, when it had been hidden behind another sidebar tab or opened with the script: it now redraws when it comes into view or a note opens (#418).

### Removed

- **Where you left off moved to Arvnfig.** The Anchor commands, going to the marker when a script opens and their settings are now in the companion plugin [Arvnfig](https://github.com/euphonics/arvnfig), in every note; it picks up your settings the first time it loads (#442).

- **Threads moved to Arvnfig.** Threads (`[&name]`) are now drawn by the companion plugin [Arvnfig](https://github.com/euphonics/arvnfig), so they are kept in one place: install it for the 🧵, the `[&` and `&&` list, going from place to place and the Threads panel. Brass's thread drawing, list, commands, Threads tab and thread settings are gone; Arvnfig picks up your thread settings the first time it loads. Brass still leaves threads out of the preview, page count and every export, and Show and hide can still fold or hide them, also where Arvnfig draws them (#434).

- **The Scene outline panel.** Obsidian's own Outline now shows a script's sluglines, page numbers and synopses, and you drag rows there to move scenes, so the Brass panel and its clapperboard icon are gone. For a synopsis, type a `= ` line under the slugline (#411).

## [0.4.0] - 2026-12-03

### Added

- **Mark where you left off.** **Screenplay: Mark where you left off** adds a marker, `= ⚓ left off here on 2026-11-30 1:45 am`, under the speech or paragraph you're in, or moves the one already there. The next time you open the script, it goes there, unless a link, search result or outline row takes you somewhere else. **Screenplay: Go to where you left off** goes there any time. You can change the marker's text, date and time, or turn the jump off, in Settings → Where you left off (#391).
- **Character notes show 🧑** on their tabs and in Project notes. A note is a character when its properties have `brass: character` or the tag `Character`. You can also pick a project's character folder with **Set character folder**, or the people icon in Project notes: every file in it shows 🧑, unless its properties say it's something else (#392).
- **Move selection to the outline** and **Move selection to the pages.** In a script or its outline, select text and run the command to move it, as it is, under the same heading in the other note. Links from **Link scene headings** come first, then heading names at any level; a slugline can match too. The text goes at the end of that heading's own text, before its subheadings. A missing heading is added beside the same neighbors. If there's more than one place it could go, Brass asks. If you select headings, the text under each goes under its own. A notice says where it went. The first time, you pick or create the outline. If a note changes before the text is added, nothing moves; if yours changes after that, the text stays in both notes (#381).
- **Exclude files with tags** (Settings → Project notes): notes with any of these tags (`#Archive, #Exclude` to start) are left out of every group in Project notes, and out of Other notes. The project note, scripts, outlines and boneyards always show. A group can also have several tags, and a note needs only one: `Scenes: #Scene, #Fragments` (#380).
- **Cycle element command.** **Screenplay: Cycle element** does what the phone toolbar's 🔄 button does. Assign it a hotkey to use it on desktop (#378).
- **Scenes in Obsidian's own Outline.** For scripts only, it also shows sluglines under their headings, with approximate page numbers and synopses, and highlights the scene you're in. Click a slugline to go to it, or drag a scene or heading to move it (#384). Search finds sluglines and headings, but not synopses. It updates when the script is saved and you pause. Headings inside a boneyard or note are left out. Other notes, including boneyards and outlines, don't change. Turn it off with **Show scenes in Obsidian's outline** (Settings → Outline). If an Obsidian update stops it from working, the normal Outline comes back. The Scene outline is still there (#377).
- **A note can say it's a boneyard or an outline.** Add `brass: boneyard` or `brass: outline` to its properties, and its tab and Project notes show 🦴 or 📄, even if nothing links to it or it's in screenplay format. **Move boneyard to the boneyard note** and **Link scene headings across documents** add it when you pick or create the note, and never replace a `brass` type it already has. The script's `boneyard` and `outline` links still say which script a note belongs to, but not what it is (#374, #376).
- **Project notes panel.** **Show project notes** lists a project's script, outline and boneyard, then its other notes in groups. Groups look like folders but are made from tags, real folders or both, and never move a note. **Character** (#Character) and **Research** (#Research) are there to start; add your own in Settings → Project notes. Click a note to open it, or go to its tab if it's already open (#371).
- **Set current project** and **Clear current project** commands. With a project set, Project notes and the Scene outline stay on it wherever you go; with none set, they follow the open note. The pin in Project notes does the same. Each device keeps its own choice (#371).
- **Set line to dialogue** command: puts a line under a character or wryly in the dialogue column, for a line shown in the wrong column. Assign it a hotkey in Obsidian's Hotkeys.
- **Icons on tabs.** A script's tab shows 🎞️, an outline's 📄 and a boneyard's 🦴, so you can find them when tab names are cut off. Icons go only by a note's own properties: `brass: outline` or `brass: boneyard`, or else `screenplay: true` (or a .fountain file) for a script. They no longer look for the notes that link to each open note, which slowed Obsidian down in large vaults (#376). Setting: **Show icons on tabs** (Look of the page, on by default).

### Changed

- **Capitals change to sentence case when a character line becomes action or a wryly.** `HELIOS FLASHES A GRIN` becomes `Helios flashes a grin` in one press. A name with dialogue under it doesn't change. Settings, under Typing helpers: turn it off, choose which lines change, and keep the capitals on character names (#390).
- **The Scene outline's collapse button has three steps:** only the main headings, then also the headings one level down but no sluglines, then everything. It used to collapse or expand everything (#387).
- **Groups in Project notes start closed,** and a new button opens or closes them all (#388).
- **Fountain code blocks look like other code blocks.** Shown as a script, they have the theme's code background and say `fountain` in the corner (#389).
- **Page counts match the PDF.** The status bar, the statistics, the Scene outline and Obsidian's Outline now use the PDF's own layout, as a clean PDF prints with your settings and without its title page, instead of an estimate that came out low (about 96 pages for a 100-page script). No PDF is made: Brass only works out where the lines and pages break, in the background, when you open a script and after 3 seconds without typing. Until then, the last count stays. The total is a whole number, like `p. 53 of 100`; a `~` before it means it's still an estimate, because the script can't be laid out. The runtime uses the new count too. In a project with several files, the current page and the Outline's pages now count from the start of the script, not of the file (#385).
- **Tab on an empty line after a heading starts a character.** With a blank line under the heading, Tab now moves to the character column and opens the character list, instead of the scene types. Enter or Tab at the end of the heading still starts a slugline (#379).
- **The Scene outline has its own icon:** Obsidian's Outline icon in brass yellow, so you can tell the two tabs apart. The ribbon button keeps the Brass logo (#375).
- **The Scenes panel is now called Scene outline.** It also shows the script's scenes while you're in the script's outline or another note of its project, and going to a scene switches to the script's tab if it's open (#371).
- **Open scenes is now Show scene outline** in the command palette, to match the new panel. The button on the left ribbon has the same name. Hotkeys keep working (#370).
- **The Scenes panel is now an outline.** Headings, with their scenes and subheadings inside them, open and close like Obsidian's outline. Each heading and slugline shows its approximate page and its synopsis, and a **…** button for its options: edit the synopsis, move the scene, or expand or collapse everything inside a heading. Right-click works too. A search icon shows a search field, as in Obsidian's outline (#373). Filters, **New scene** and the other buttons are behind another icon, which changes color while a filter is on. The icons and the search field stay in view while the outline scrolls. Headings can have synopses, and the cursor's row is highlighted (#369).
- **Set line to action takes two presses on capitals.** The first press moves a line like `// MERGE` or `BLAKE` to the action margin without changing the text; the second adds the `!` that forces action. Lines that change to sentence case take one press (#390).
- **Threads reach the whole project folder.** Typing `[&` lists threads from every note in the project folder and its subfolders, not only the note, its parts and linked notes. The Threads panel and Alt+click reach the same notes.
- **On phones, Enter at the start of a line adds a line above.** With the cursor at the start of a slugline, character or any element after a blank line (the first element under the frontmatter included), Enter moves it down and leaves an empty line above to type in, as in Fade In. Before, Enter did nothing there, so nothing could go above the first element. Setting: **On phones, Enter at the start of a line adds a line above** (Typing helpers, on by default).
- **🔄 on the phone toolbar now cycles the element.** Each tap changes the line to the next element: slugline, action, character, transition, and round. On an empty line it changes what the line is about to become; on a line with text it converts the text, and going all the way round gives the text back as it was. In a speech it toggles wryly and dialogue. It takes the place of ⬅️ Smart Tab back, which is now hidden by default (show it again under **Phone toolbar**). It replaces the Convert button and its placement setting.

### Fixed

- **Dual dialogue shows side by side as soon as a script opens.** It used to show as written, one speech under the other, until something redrew the editor (#395).
- **A line made into a `#` heading goes to the action margin.** It stayed in the character column while the cursor was on it, if the line was set to character (#382).
- **Less work after each save in large vaults.** Finding the script or project a note belongs to goes through every link in the vault. Brass now remembers the answer until something that could change it does, such as a link, a type or a note's place, instead of looking again after each save (#376).
- **Synopses after a blank line.** The Scenes panel now shows a synopsis with a blank line between it and its slugline, and editing it changes that line; before, it added a second synopsis (#369).
- **Page numbers in the Scenes panel count all the text,** including what comes before the first slugline or between a heading and its first slugline. Rounding no longer adds up over many short scenes (#369).
- **No fold arrow on script lines.** A dialogue or action line followed by indented lines (say ` - [ ] task`) no longer shows Obsidian's fold arrow, as if it were a heading. Headings and list items keep theirs (#368).
- **Shift+Enter splits a name from its dialogue.** `BLAKE|So what do you think?` then Shift+Enter gives BLAKE over `So what do you think?` as dialogue; before, the dialogue became a second name in capitals.
- **Delete no longer glues list lines together.** Delete at the end of a task or bullet line with a blank line below removes only the blank line; before, the next item joined onto the same line.

## [0.3.0] - 2026-11-27

### Changed

- **Suggestion lists close when they're no use**, like Fade In: once the only item is what you've typed (`FIONA`, `(beat)`), the list goes away and Enter does its usual job.

### Added

- **Boneyard keeps your headings.** Text moved to the boneyard lands under the same headings it had in the script (`# Act 1`, `## The heist`). A heading the boneyard note doesn't have yet is added in the script's order, so `# Act 1` goes before `# Act 2`.
- **`+` names in every element.** The `+` character list now works in dialogue, wrylies, sluglines and cues too; sluglines and cues get the name in capitals.
- **Placeholders panel.** The command **Show placeholders** lists every `$placeholder` in the note and its project folder, with where each is used; click a line to go there.
- **Hide synopses.** Turn off **Show synopses** (Look of the page) and synopsis lines (`= ...`) are hidden until the cursor is on one; the slugline or heading above shows 📝, and clicking it shows the synopsis.
- **Convert button on the phone toolbar.** Tap 🔄 and it stays lit; the next element button (Slug, Character, Wryly, Transition…) changes the current line into that element instead of starting a new one, then Convert releases. It sits above the other buttons at the right (the **Convert button** setting can put it in the row). It replaces the "Convert the current line" setting.
- **`&&` closes the thread too.** Typing `&&` now gives `[&]` with the cursor inside, and typing `]` at the end steps over the bracket instead of adding another.
- **Threads panel hint.** The "only place" thread notice says Ctrl+click (Cmd+click on a Mac) shows the Threads panel.
- **Delete a thread everywhere.** Each thread in the Threads panel has a trash button. It says how many places in how many notes will change and that it can't be undone, and Delete only works after you type YES. The new setting **Deleting a thread leaves** decides what's left: its text (`[&gun|the pistol]` becomes `the pistol`, the default) or nothing.

### Fixed

- **Text after a boneyard is no longer italic.** After `/* ... */` (in a wryly or inside a line), the rest of the paragraph showed in italics; it now shows as typed.
- **Enter in a code block adds one line.** Typing a ``` block in a screenplay note no longer adds an empty line with each Enter before the closing fence is typed.
- **Clearer first boneyard picker.** The first time a note's text goes to a boneyard, a notice says why the picker opened, and its hint reads "Pick or create a note to use as boneyard".
- **Backspace before a thread line.** Backspace at the start of a line holding only a thread (`[&black widow Fiona]`) joins it to the action above, as with any action line.
- **Enter picks a name on a bullet line.** On `- text +z`, Enter now writes Zorana instead of starting a new bullet.
- **Introducing a character in action.** Typing `TYLER (` in action no longer turns the line into a character with the extension list open, so `TYLER (30) walks in.` stays action. `TYLER (30s)` then Enter still makes a cue.
- **Phone toolbar looks plainer and stays put.** Just the emoji, with no bar or round button shapes, and the buttons no longer slide up and down when nudged.
- **Phone Slug button.** It opens the scene type list in the editor, as the Character button does, instead of a run of full-screen pickers.
- **Phone toolbar.** The Action button on an empty cue line with the character list open now closes the list and moves the cursor to the left margin. The buttons are taller and spread evenly across the bar, and the Character button shows 🧑, which is easier to see than 🗣️ on a dark theme. With word labels, buttons use full words (Action, Character, Transition…).
- **Link scene headings asks nothing per scene.** It links every scene that has an outline heading of the same name, both ways, and names the scenes it couldn't match in a notice. With no outline set yet, it uses "<script> Outline" from the script's folder and asks only when there is none.
- **Emphasis in thread text.** `[&poison|*Savvy viewers suspect her.*]` shows its text in italics with the stars hidden; `**bold**` and `_underline_` work too.

## [0.2.0] - 2026-11-25

### Fixed

- **Time and modifier suggestions in their usual order.** The built-in times came out backwards (MOMENTS LATER above DAY) in a script that uses few of them; DAY, NIGHT, MORNING… now come first, unless the script uses another time more.
- **Scene buttons work in scripts with a boneyard.** A boneyard (`/* */`) or multi-line note used to turn off Synopsis, Up, Down and Move for the whole script; now only one that never closes turns off moving scenes, Synopsis always works, and a boneyard moves with its scene. A grayed-out scene button now says why when tapped, so the reason shows on a phone too.

### Changed

- **Scribidian is now Brass**, named after the brass brads that bind a script. New plugin ID (`brass`), repo (`euphonics/brass`), logo (a brass brad) and note property (`brass:` instead of `scribidian:`). The first start copies your Scribidian settings and custom hotkeys and turns Scribidian off. The new command **Convert Scribidian properties in this folder** renames the property in a script's notes and the character folder; old notes keep working without it.
- **The brad logo is Brass's icon** on the Scenes side panel tab and the ribbon button that opens it.

### Added

- **Mini slugs and character extensions from the pickers.** New scene offers **Mini slug (.)** after the scene types (`.KITCHEN`). Character offers **With extension (V.O.)…**, which adds the extension to the name you pick.

- **Element buttons on phones.** On phones and tablets, a script gets a row of buttons above the keyboard toolbar: <--Tab, Slug, Actn, Char and Tab-->. Only in screenplay notes, never on a computer. Its own settings section, **Phone toolbar**, turns it off, picks and orders the buttons (Transition, Wryly, Mini slug, Extension, Centered and Dual dialogue are there too), labels them with emoji (🎬 🗣️ ➡️, the default) or short words and can make a button convert the line you are on instead of starting a new one. Char starts a new character line and opens the usual character suggestions, like Enter and then Tab.

- **Courier Prime on every device.** Brass brings its own Courier Prime, so scripts use it on phones and tablets too, without installing the font.

- **Project notes get `&&`, `$` colors and name suggestions**: typing
  `&&` to start a thread, the color on `$variables`, and character names
  suggested for capitals (JE for Jen) now work in a screenplay's outline
  and the notes in its folder, not only in the script.
- **Settings in folding sections**, ordered from what every writer needs
  to the niche: Getting started, Look of the page, Typing helpers,
  Suggestions, Character names in action, Status bar, Export, then
  Outline, Threads, Variables, Character pages, Other plugins and
  Advanced. Each header shows how many settings you've changed, "Off"
  when that feature is off, and a button to reset just that section.
  Big tables and lists sit in their own folding sub-sections. Search
  opens whatever matches; Expand all and Collapse all are next to it.
  The command palette list is its own section at the bottom, in
  alphabetical order, under its buttons.
- **Fuzzy group matching** (Settings → Character names in action, on by
  default): turn it off so `+` groups are offered only when they start
  with exactly what you typed. The `+` and "Suggest character names in
  action" settings now have their own section.
- **Commands in the command palette** (Settings → Getting started): check
  or uncheck each Scribidian command to show or hide it in the palette.
  Replaces **Show all commands**. Hidden at first: the commands with
  their own key or menu, plus Create example screenplay, Open local graph,
  Select element, Toggle strict cursor placement, the plain PDF and Final
  Draft exports, and the cheat sheet.
- **Threads** settings section: **Use threads** turns threads on or off
  (off: `[&name]` is plain text, and the thread list, commands and panel
  go away), and **Thread text** shows the text after the spool, before
  it, or not at all.
- **Type && to start a thread** (on by default): in a screenplay, `&&`
  becomes `[&` and opens the thread list.
- **Thread text** now defaults to text then 🧵, and can be **Text only**.
  **Thread color** sets the color of thread text.
- **Boneyard for outlines**: the boneyard commands work in a screenplay's
  outline note too, sending text to the outline's own boneyard note under
  the heading it came from.
- Boneyard sections are titled by the scene or heading alone, with
  `Archived on <date> from [[link]]` on the line below.
- `+` names: the letters can be the start of each name in turn, so `+zg`
  finds Zorana and George, from anywhere in the script.

### Fixed

- **Threads in callouts**: a thread inside a callout showed as raw
  `[&name]` text while the cursor was outside the callout. Callouts and
  the reading view now show the 🧵 and the thread's text too, and clicking
  goes along the thread.
- A line starting with a thread and a colon (`[&reveal]: ...`) no longer
  shows in small text.

## [0.1.3] - 2026-11-24

### Added (writer wish list, 2026-11-23)

- **Wrap selection in boneyard** and **Move selection to the boneyard
  note** (commands, hotkeys possible): wrap or unwrap `/* */`, or send the
  selected text straight to the boneyard note.
- `[&ropehead|]` shows the thread's spool only.

- **Outline links go under** (Suggestions): Link scene headings puts one
  link under each scene's heading (default) or under each slugline.
- A thread shows its name next to the spool in the thread color
  (`[&black widow Fiona]` → 🧵black widow Fiona).

- **Link scene headings across documents** (command): links each scene to
  its outline heading both ways. Sluglines get `= [[Outline#Heading]]`,
  and the outline heading gets a link back to the scene's heading in the
  script. Scenes are matched by heading name; others ask which heading.
  The outline is set in an `outline` property.

- Clean export's **Embeds** can be **Include text** (per format): the
  embedded note, heading section or block goes into the export and
  preview in place of `![[...]]`, cleaned like the script; embeds inside
  it up to three levels. Images are left out for now.

- Outlines and other notes that belong with a script (in its project
  folder, its own folder, or named in its `outline` property) get `+`
  character names and the script's `$` variables, without the screenplay
  layout.

- `$` variables are shared across a project: the list offers the
  variables used in every note in the screenplay's project folder (or the
  script's folder), not only this note's.

- **Move boneyard to the boneyard note** (command): every `/* ... */`
  block leaves the script and lands in the screenplay's boneyard note,
  under a dated heading for each scene. The first time, pick a note or
  create `<script> Boneyard`; it's remembered in a `boneyard` property.

- **Turn off Completr in screenplays** (Suggestions, on by default): the
  Completr plugin's word list stays closed in screenplay notes, so it
  doesn't compete with Scribidian's lists; other notes keep it.

- Shift+Tab inside a slugline or character selects the part before and
  opens its list (`INT. BARN - DAY|` → DAY, then BARN), the way Tab's Next
  part goes forward. A setting under Tab and Enter keys (on in script
  mode).
- Threads can carry text, like a wikilink's alias: `[&gun|the pistol]`
  shows 🧵 and `the pistol`, belongs to the same thread as `[&gun]`, and
  exports keep `the pistol` in the sentence.
- `+` groups match more loosely: `+Jenandb` finds `Jen and Blake`, and
  `+j,b` finds `Jen, Blake, and George`.

## [0.1.2] - 2026-11-23

### Added (writer wish list, 2026-11-22)

- Mini sluglines: after `.HA`, the location list also offers a bare `HALL`
  that fills in just the location, with no time. It comes first when the
  location was last used without a time.
- Clean export works for every format: **Export clean PDF** and **Export
  to clean Final Draft FDX** join **Export to clean Fountain**, and the
  Clean export settings are a table with a column per format (Fountain,
  PDF, Final Draft), so each can keep or remove different markup. Your
  earlier choices carry over to all three.
- **Export PDF** and **Export to Final Draft FDX** now keep Obsidian
  markup (tasks, callouts, tags…) as text, like **Export Fountain**; use
  the clean versions to leave it out. The preview and the status bar's
  page count follow the PDF column.
- Clean export defaults suit each format: the clean Fountain file keeps
  Fountain's own hidden elements (sections, synopses, boneyard) and turns
  `// line comments` into Fountain notes (`[[note]]`); the clean PDF and
  Final Draft files leave them out. New **Remove synopses** and **Remove
  boneyard** rows; **Line comments** can become a Fountain note or
  boneyard. "Links to other notes" is now **Wikilinks**.
- New command **Screenplay: Toggle dual dialogue**: adds or removes the
  `^` on the cue of the speech the cursor is in, when there's a speech
  right above to pair with.
- A Fountain note or section between two speeches now stops them pairing
  as dual dialogue in the PDF, preview and Final Draft export, as
  Fountain's rules say.
- Picking a location in the slugline list fills in the whole slug it
  shows, time and modifier included (`STUDIO, BARN - NIGHT (FLASHBACK)`).
  **Picking a location fills in** (Suggestions) has Time and Modifier
  checkboxes; turn both off for the old location-then-times behavior.
- Fixed: the `[&` thread list closed as soon as you typed a letter when a
  word-completion plugin (Completr) was on; it now filters as you type. It
  also no longer lists the thread you're typing.
- `+` groups use everyone named in the scene so far, not only those who
  speak; a list you type is completed name by name (`+Jen, Blake, and H` →
  `Jen, Blake, and Helios`); and a group already offered as a name isn't
  listed twice.
- `%% comments %%` can also become Fountain notes or boneyard in the
  clean Fountain file (Note is the default there).
- Wikilinks: keep the alias (falling back to the file name), the file
  name, the whole link, or nothing. Web links: keep the name, the address,
  the whole link, or nothing.
- Fixed: the PDF printed inline boneyard text (`/* ... */`) as script.
- The Threads panel is now a tree like Obsidian's search results: click a
  thread to open or close its notes and lines, close a note's group, or use
  Expand all and Collapse all.
- `+` names in action also offer groups after the names: groups the script
  already writes (`Jen and Blake`), then pairs and the Oxford-comma list of
  the scene's speakers (`Jen, Blake, and George`). Typing a comma keeps
  narrowing the list.

### Changed (performance, 2026-11-22)

- Typing in long scripts is much faster. In a 500-page script, a keystroke
  in script mode went from about 112 ms to 48 ms (19 ms with no other
  plugins): the layout reclassifies only the paragraphs around an edit, the
  frontmatter check no longer copies the whole note, dual dialogue no longer
  rescans the script, and the status bar counts only when the editor is
  idle. See docs/PERFORMANCE.md.
- Typing performance, round 2: Scribidian on its own now types about as
  fast as a plain Obsidian note, even at 500 pages. Line comments and
  boneyard markers scan only edited lines, and the status bar's statistics
  and current page are counted in a background worker.
- Enter and Tab in long scripts are about two to three times faster: the
  layout updates only the paragraphs around the cursor when a suggestion
  list opens or a line is set to an element, and the suggestion index is
  built in the background worker.

### Added (PDF, 2026-11-22)

- Setting **Add (CONT'D) to continued dialogue** (on by default): the PDF
  and preview print `(CONT'D)` for a character who speaks again after action
  in the same scene, and on the next page of a split speech. Your Fountain
  text never changes.
- Scene numbers (`#1A#`) print in both margins; `===` starts a new page;
  lyrics print in italics; Source is centered on the title page.

### Fixed (PDF, 2026-11-22)

- A page could start with a transition, or keep a single line of a split
  action paragraph.

### Added (wish list, 2026-11-22)

- Character extension suggestions include the extensions the script already
  uses, after the standard ones. Setting **Your extensions first** (off by
  default) puts them first.
- Setting **Line comment color** (color picker). Line comments are now the
  theme's muted text color instead of 45% opacity, so they're easier to read.
- `npm run install-notes` installs a tested build into the Notes vault.

### Changed

- PDF and preview layout now match Fade In: Final Draft margins (action at
  1.5", dialogue 2.5", wrylies 2.9", character names 3.5", 1" bottom),
  page numbers `2.` at the top right from the second script page, and a
  title page placed like Fade In's. PDF metadata takes the title and author
  from the title page.

- PDF and preview print emphasis: `*italic*`, `**bold**`, `***bold
italic***` and `_underline_`, without the marks. Courier Prime italic and
  bold italic are now built in (main.js about 2.2 MB).

- PDF and preview: dual dialogue (`^`) prints side by side; action lines
  with no blank line between them stay one paragraph; a long speech splits
  at a sentence end with `(MORE)`, as in Fade In. On a 61-page test script
  every page now breaks where Fade In's does.

### Fixed

- A scene heading could be left alone at the bottom of a PDF page.

### Added

- **Settings → PDF export**: a bold toggle for each part of the printed
  page (sluglines, action, character names, dialogue, wrylies, transitions,
  centered text, lyrics, title, title page details, page numbers). Only
  sluglines are bold by default; character names and the title page title,
  bold before, now aren't. The preview follows the same settings.

## [0.1.1] - 2026-11-22

Scribidian changes since 0.1.0.

### Added

- Setting **Capitalize the first letter of each sentence** (on in script
  mode, off in plain): the first letter after `.`, `!` or `?` and a space
  goes into capitals as you type. Not after an ellipsis, an abbreviation
  (`Mr.`, `Dr.`) or a single initial.
- Slugline suggestions remember each location's last time of day: the
  location list shows `KITCHEN - NIGHT`, and the times list puts NIGHT
  first.
- Suggestions settings **Offer full slugs** (off by default) and **Order of
  slug suggestions** (drag to reorder): with full slugs on, each location
  also offers its last whole slug (`KITCHEN - NIGHT (FLASHBACK)`), filled
  in at once.
- Setting **Enter at the end of a character moves to the dialogue** (on by
  default): strict, with the speech already below, Enter moves the cursor
  down. Off: Enter adds an empty dialogue line under the character, as in
  Fade In.
- PDF export is back: **Screenplay: Export PDF**, or **Export PDF** in the
  preview. It uses Courier Prime, built into the plugin, and prints what
  clean Fountain export holds, so notes, tasks, callouts and other Obsidian
  markup stay out (the preview now shows the same). Latin-alphabet languages
  only. A speech split across pages repeats its cue as written. The plugin
  grows to about 1.9 MB.

- Settings **Variable character** and **Character name character** change
  the `$` and `+` that start variables and character names in action.
- A `characters` property in a screenplay note's frontmatter adds
  characters to the suggestion lists before they have any dialogue.
- Typing `+` in an action line lists the characters; the pick is written
  as a name in action (`Jen`, `McAllister`), in capitals only if you typed
  capitals.
- Typing `$` lists the note's other `$` variables, most used first.
- `$` variables keep apostrophes inside the name (`$jen's_car`), so the
  color no longer stops at the `'`.
- Setting **Suggest character names in action** (on by default): a name
  typed in capitals inside an action line (`She sees JE`) lists the
  characters, like Final Draft's SmartType.
- Strict: Enter at the end of a wryly with dialogue below moves the cursor
  to the start of that dialogue, as in Final Draft and Fade In.
- `cut to:` typed on its own block goes into capitals when the `:` is
  typed (setting: Uppercase transitions as you type).
- Transitions typed without `>` get the transition list: `CUT T`, `SMASH`
  or `FADE O` in capitals at the start of a block, after any matching
  characters. `CUT TO:` is written as it is; others get their `>`.
- A forced cue lists the characters: `@` or `@j`, in any case.
- Typing `)` right before the `)` that closes a wryly or extension steps
  over it, as in Fade In (no more `(beat))`).

- **Threads**, a Scribidian addition: `[&name]` ties lines together by name
  (setups and payoffs, red herrings). Shown as 🧵. Click: next place in the
  note; Shift+click: previous; Alt+click: next place across the project and
  notes linked to it. Typing `[&` lists the names already used. Commands
  **Next in thread**, **Previous in thread**, **Next in thread, across
  notes**. Preview, counts and exports leave threads out.
- **Threads panel** (command **Show threads**, or Ctrl/Cmd+click a 🧵):
  every thread with counts, and every place of one thread grouped by
  note, with the line's text. Threads used once are marked.
- Obsidian's **Follow link** hotkey with the cursor on or next to a thread
  goes to the next place in it, like a click.
- **Tab inside a line** has a new choice, **As at the end of the line**:
  Tab does what it does at the end of the line, so Tab in the middle of
  action starts a new character with its list (as in Arc Studio Pro).
- Settings **Tab at the start of dialogue adds a wryly** and **Backspace on
  an empty character line makes it action** (both on). Turn them off for
  Fade In's behavior.
- Setting **Current element** (status bar, off by default): the element the
  cursor is on.
- Escape (or Shift+Tab) on the empty next-cue line is remembered: arrowing
  away and back keeps the line action, with no character list.
- Tab in an empty `()` with no cue above clears it to an empty action line.
- Command **Screenplay: Select element**: selects the whole element at the
  cursor, a speech (cue, wrylies and dialogue) or a run of action lines with
  no blank line between them. Give it a hotkey under Settings → Hotkeys.
- Command **Copy configuration to clipboard**: settings, mode and the
  cursor's context, ready to paste into a bug report.
- Setting **Tab with a list open** (script mode): Tab can pick the
  highlighted suggestion, as before, or move to the next element, as if the
  list weren't open (an empty line after a transition then goes to the
  character column instead of picking INT.).
- Command **Screenplay: Toggle strict cursor placement**, for the current
  mode (bind it to a key in Settings > Hotkeys).
- Shift+Delete at the end of a line joins the next line with text onto it,
  the mirror of Shift+Backspace (it used to cut the line). Both work with
  strict cursor placement on or off. Both joins cross blank lines and
  take the upper line's element (in capitals onto a slugline, cue or
  transition). New command: Delete and merge with line below.
- **Highlight $ variables** (Typing in each mode, script and Fountain):
  `$my_variable` or `$ABC123` shows in the theme's accent color; dollar
  amounts like `$123.12` or `$1,123.12` don't.
- **Indent action with spaces** setting (on by default): spaces at the start
  of an action line indent it in the preview and FDX export too, as
  Fountain allows. Tabs don't indent action.
- Line comments, a Scribidian addition to Fountain: `// note` at the end
  of a line (or on its own line) is shown faded, is left out of preview and
  export, and is removed by Clean Fountain export ("Remove line comments").
- Lyrics (`~` lines) are their own element: italic in preview, italic
  action in FDX export.
- **Enter inside a line** setting: what Enter does with the cursor in the
  middle of each element (Nothing, Line break, Obsidian's Enter, Next
  element), set separately for script and Fountain mode. Script mode
  defaults to Nothing in sluglines, cues, wrylies and transitions, and a
  line break in action and dialogue; Fountain mode defaults to a line
  break everywhere. The Tab and Enter keys settings now have three
  headings: At the end of a line, Tab inside a line, Enter inside a line.
- **Tab inside a line** settings table: per element, what Tab does with the
  cursor in the middle of a line. Nothing, Obsidian's own Tab, Next part
  (sluglines: location, time, modifier; characters: the extension, with its
  list open and the current one picked) or Next element (the start of the
  next element). Dialogue can also add a wryly there, as before.
- docs/EDITOR_BEHAVIOR_DECISIONS.md: how the script editor should behave
  (Enter, Tab, Backspace, menus, capitals) and the cases to test.
- Strict cursor placement: Backspace or Delete anywhere on an empty wryly,
  `()`, or one that would leave only `(` or `)` (as in `(b|`), deletes the
  wryly line and puts the cursor at the end of the dialogue above. A lone
  bracket is never left on a wryly line.
  A wryly on its own block (blank line above) is cleared instead, leaving
  an empty action line, so the blank line between blocks stays.
- Tab at the start of dialogue right under a wryly does nothing, as in
  Fade In, instead of adding another wryly.
- Typing on a line in the character column (after Tab, or **Set line to
  character**) is uppercased, even for a name the script doesn't have yet.
  Setting: "Uppercase character names as you type" (on in script mode).
- **Screenplay: Transition** command, so the transition picker no longer
  needs the sidebar.
- Strict cursor placement: the cursor never rests on the single blank line
  that separates two elements, so typing can't join them. Arrow keys and
  clicks skip it, and Backspace on an extra empty line lands at the end of
  the line above. Backspace and Delete never join two different elements,
  like a cue and its dialogue; Shift+Backspace (or the command "Delete and
  merge with line above") joins them anyway. On in script mode, off in plain mode (Settings > Typing in each
  mode, which was "Text changes while typing").
- Settings > Tab and Enter keys: choose what Tab and what Enter start at the
  end of each element (action, dialogue, transition; slugline, character
  and wryly under Show more). The defaults keep the old behavior. "New line
  (no change)" is a plain line break. Tab completes a slugline first; its
  choice applies after that.
- Setting **Character suggestions match capitals** (Suggestions > Show
  more). On by default: typing `JE` opens the character list, `Je` doesn't.
  Off: `Je` opens it too, and the line moves to the character column while
  the list is open.
- Tab at the start of an action line with text turns it into a character
  (in capitals), like **Set line to character**. The lines under it become its dialogue.
- Setting **Mark capitals that are action** (Settings > Fountain export, on
  by default): Fountain exports put `!` in front of capitals Scribidian reads
  as action (`!BANG!`), so Final Draft, Fade In and other apps read them as
  action too.
- Uppercase sluglines as you type ("int. kitchen - day" becomes "INT.
  KITCHEN - DAY"), with a setting for each mode: on in script mode, off in
  plain mode by default.
- **Smart Tab** and **Smart Tab back** commands, so Smart Tab can go on the
  mobile toolbar (phone keyboards have no Tab key).
- README tips on themes, other plugins and Fountain rules; a rewritten mobile
  testing guide; a roadmap with possible issues and a human test checklist.

### Changed

- Clean Fountain export removes tags by default, so it takes out all
  Obsidian markup unless you turn a part of it off.
- The status bar's page count, runtime, words and scenes count only what
  clean export keeps: notes, tasks, callouts and embeds add no pages.
- The README opening is rewritten for screenwriters.
- Script mode: Enter in an empty `()` with the wryly list open picks the
  highlighted wryly and goes on to the dialogue, instead of removing the
  `()`. With the list closed, Enter still removes it.
- A thread's text (`[&name]`, while the cursor is on it) shows in its own
  color (orange) instead of a faded link color. A snippet can change it
  with `--scribidian-thread-color`.

- Strict cursor placement: Backspace or Delete between two action blocks
  joins them into one paragraph (with a space), as in Fade In. Other
  elements still stay apart.
- Tidier command palette: commands with their own key or menu (Smart Tab,
  Smart Tab back, Delete and merge with line above, New scene, Character,
  Wryly, Transition, Preview) are hidden unless **Show all commands in the
  command palette** is on. The Set line commands are listed together, in
  order: slugline, action, character, wryly, transition, centered text.
- Tab inside a line is set separately for script and Fountain mode. Fountain
  mode starts with Obsidian's Tab for every element; your earlier choices
  carry over to script mode. The Tab and Enter keys settings have
  sub-headings: At the end of a line, and Inside a line.
- Smart Tab and Smart Enter are separate settings. Turning off Smart Tab no
  longer changes Enter; Smart Enter starts from your old Smart Tab choice.
- Moving the cursor no longer recounts the script: the status bar and the
  Scenes panel reuse their numbers until the text changes, and the Scenes
  panel moves its highlight instead of rebuilding. On a 3,000-line script a
  refresh after a cursor move drops from about 35 ms to about 9 ms.
- Faster start: the editor features are added in one step instead of six.

- The sidebar palette is gone. Its buttons (Preview, Export PDF, character
  pages, project parts and so on) were already commands, and the Recent lists
  are dropped. The scene list stays as the **Scenes** panel: click the
  clapperboard icon or run **Open scenes**. A sidebar saved with the palette
  opens as the Scenes panel.
- Settings: "Text changes while typing" is now one table with a Plain and a Script column. A checkbox at the top of each column turns all of that mode's changes on or off.

- The editor layouts are now called script mode and plain mode. New command
  **Screenplay: Toggle script/Fountain mode**.
- The settings page is reorganized for writers: Getting started, Writing,
  Typing in each mode, Tab and Enter keys, Suggestions, Page count and status bar,
  Character pages, Clean Fountain export, and a collapsed Advanced section.
  Suggestion order and scene type matching sit under Show more in
  Suggestions. Names and descriptions use plain words. Your saved settings
  are unchanged.
- The README is rewritten for writers: install with BRAT, a first five
  minutes walkthrough and a plain feature list. Developer setup and testing
  moved to `docs/DEVELOPING.md`; privacy details moved to `PRIVACY.md`.
- The Set line commands are named "Set line to action", "Set line to
  character" and so on, without numbers. Assigned hotkeys keep working.
- The plugin says "slugline" and "wryly" everywhere it used to say "scene
  heading" and "parenthetical" (commands, menus, settings, cheat sheet,
  docs). FDX export still uses Final Draft's own element names.
- Line-start capitalization and transition uppercasing have a setting for each
  mode: on in script mode, off in plain mode by default. An existing
  capitalization setting carries over to script mode.

- Plain mode no longer changes Enter: no Smart Enter, no
  Shift+Enter override, and Enter closes an open suggestion list instead of
  accepting it. Suggestions and Smart Tab still work.

### Fixed

- Enter with the cursor before the `)` of a character extension
  (`BOB (V.O.|)`) did nothing; it now goes on to the dialogue line.
- Strict: Enter at the start of an action paragraph with a blank line
  above did nothing; the paragraph now moves down, as in Fade In.
- Tab or Shift+Tab in an empty `()` under a character turns it into the
  dialogue line, as in Fade In.
- Two reloads of Scribidian at once (Hot Reload plus a manual reload) no
  longer leave a hidden second copy loaded, which made every later reload
  stop partway with missing commands and panels until Obsidian restarted.

- Enter right before the `)` of a wryly (`(beat|)`) no longer splits it
  onto two lines; it goes on as from the end of the wryly.

- One Ctrl+Z undoes Enter on an empty `()`, Enter or Tab under an empty
  `()`, and Enter on a lower-case `cut to:` (each took two).
- Two reloads of Scribidian at once (Hot Reload and a manual reload) no
  longer leave a second copy of its editor setup, which stopped settings
  from redrawing editors until Obsidian restarted.
- Enter and Tab are faster in long scripts: they share the layout's reading
  of the note instead of each reading it again. Enter after dialogue and
  Tab after action now open their list in the same edit as the new line,
  instead of two or three edits in a row (about 3 times faster in a long
  script).

- Enter splitting a dialogue line no longer leaves a space at the end of
  the line above (`Hi |there.` gives `Hi`, not `Hi `).

- Strict: Enter at the start of the first dialogue line, right under the
  cue, no longer adds a blank line there (the cursor showed indented, and
  Backspace then broke the speech into action). It does nothing, as under
  a wryly.
- Strict: Backspace or Delete on the blank line Enter adds inside a speech
  removes the whole line, instead of leaving an empty line that ends the
  speech or `  Never.` indented.
- A line set to action (Escape, Shift+Tab) gets the slugline list again
  when a scene type is typed (`IN`).
- A line set to dialogue that starts with `(` is laid out as a wryly.
- A picked character whose name has lower case (`McCLANE`) keeps its `@`.
- Faster typing in long scripts: line comments are found without copying
  every character, arrow keys no longer re-read the note for threads, and
  `$` highlights don't rebuild on cursor moves (an 11,000-line script went
  from 30–49 ms to 24–28 ms a key).

- Typing at the end of a cue already in the script (`HELIOS` with its
  dialogue below) is in capitals, so the cue stays a cue.
- Strict: Backspace or Delete on an empty `()` in the middle of a speech
  joins the dialogue back into one line, exactly as before the Tab that
  split it (Tab now keeps the space at the split, at the end of the line
  above).
- Strict: Delete on the blank line under a name in capitals (or Backspace
  at the start of the line below) makes the name a cue with that line as
  its dialogue, instead of joining them as action (`GEORGE Mm.`).
- Tab and Enter no longer produce improper formatting (from a survey of
  Tab/Enter chains): Enter doesn't stack blank lines or leave unfinished
  sluglines (strict); an empty "()" is never left behind; no empty line
  between a wryly and its dialogue; Tab after "INT." opens the location
  list instead of adding " - "; in Fountain mode, Tab never inserts tab
  characters, Enter keeps "()" and speeches whole, and no wryly goes under
  a wryly.

- With strict on, deleting a selection that cuts into a slugline, cue,
  wryly or transition deletes those elements whole (no lone ")").
- "$" variables with hyphens ("$dead-teacher-name") are highlighted whole.

- With strict on, Enter in the middle of action starts a new paragraph
  (blank line between) instead of a plain line break.

- Tab under an empty "()" (or under a wryly) no longer adds a second wryly:
  under an empty "()" Tab and Enter drop it and go to a new character.

- Shift+Enter in the middle of a character name line keeps the moved text a
  character line, in capitals.
- Suggestion lists near the right edge of the editor (transitions) move
  left instead of being cut off.
- Pressing Tab very fast after a slugline's " - " no longer indents the line.
- Spaces typed at the start of an empty line are no longer removed by the
  first letter (that only applies to a blank dialogue line in a speech).
- Notes over several lines (`[[ ... ]]`) are read as notes, not action.
- Boneyards (`/* ... */`) show every `*` as typed. Obsidian used to hide
  them as Markdown emphasis unless the cursor was next to them.
- Script mode: text in a fenced code block keeps Obsidian's own look and
  line height; script layout applies only inside a ```fountain block.
- Script mode: a character cue whose text is deleted stays a cue line (list
  open, capitals); an empty line after a speech with text right below no
  longer shows as the next cue or turns that text into dialogue; a pasted
  name in the character column is put in capitals.
- Strict: Ctrl+Backspace that clears a line's words no longer moves the
  cursor to the line above (typing used to join the character's name).
- Deleting back into an empty part reopens its list: wrylies in "()",
  locations after "INT. ", times after " - ", extensions after "(".
- A forced character cue with no letters (`@123`, `@???`) is a cue, as
  Fountain allows; it used to be read as action.
- Script mode: an empty line shown in the character column always opens the
  character list and types in capitals, however the cursor got there
  (before, deleting back to it showed the column with no list, and typing
  made action).
- Script mode: Shift+Enter starts a new line of the same element as the
  line the cursor was on (after dialogue, the cursor stays in the dialogue
  column).
- Script mode, strict: deleting a whole selected character cue right after
  another speech removes the cue and the blank line, so its dialogue carries
  on the speech above (as in Fade In), instead of leaving an empty cue line. After action, only the cue line goes and its dialogue stays as a
  separate action line.
- Script mode: fenced code blocks keep Obsidian's inner margin (the text no
  longer touches the block's left edge), with the same margin on the right.
- Script mode, strict: Enter at the start of a dialogue line inside a speech
  adds an empty dialogue line (two spaces, Fountain's blank line in
  dialogue) instead of ending the speech, as in Fade In.
- Scenes panel: Synopsis, Up, Down, Move and New scene work in scripts with
  Markdown headings (Fountain sections), fenced code blocks or dual
  dialogue. A scene ends before the next section heading. A grayed-out
  button says why on hover.
- Script mode, strict: Enter at the end of a line in the middle of a speech
  (with a wryly or more dialogue below) no longer cuts the speech in two; it
  does nothing.
- Enter in the middle of a slugline: with strict cursor placement on it does
  nothing; with it off it is a plain line break that keeps the text as typed
  (it used to drop the space and jump the cursor past "- ").
- Screenplay notes: Tab no longer puts tab characters into the script when
  Smart Tab has nothing to do (two cursors, a selection over several lines,
  Smart Tab off). Lists, tables and code blocks keep Obsidian's Tab.
- Strict cursor placement: Backspace at the start of a block or Delete at the
  end of one no longer removes the blank line between blocks, which merged
  them (a cue after a speech became its dialogue).
- Fountain mode: Enter after a `> transition` or `> THE END <` line no
  longer starts another `>` line.
- Script mode: Enter after a lowercase `cut to:` on its own block makes it
  the transition `CUT TO:` and starts a slugline, as in Fade In.
- Enter on the empty dialogue line under a character or wryly does nothing,
  instead of turning the character into action.
- A character whose dialogue was deleted keeps the character column while
  the cursor stays on it.
- A forced slugline's `.` is styled for `.(FLASHBACK)` too.
- Wrylies, as in Fade In: Enter in an empty `()` keeps it and starts the
  dialogue instead of picking `(beat)`; one Tab or Enter on a typed wryly
  picks it and goes on to the dialogue.
- Tab after a slugline's time starts the action, as in Fade In (it used to
  open the modifier list, so a second Tab added FLASHBACK). Type ` (` for
  a modifier.
- Tab at the end of `INT. HOUSE - KITCHEN` adds `-` and the times.
- Tab at the start of an action line turns it into a character only when
  it can be a name; a sentence no longer becomes `@She runs to the door.`
- Tab inside a line: one Tab per part walks a slugline (location, time,
  modifier) without adding a second time (`NIGHTDAY`); Tab with a part
  selected after Escape carries on instead of indenting the line;
  `INT. HOUSE - KITCHEN` is read as all location; Next element skips
  headings, comments and notes.
- **Set line to action** on a wryly removes its brackets: `(text)` becomes
  `text`. Every **Set line to …** command now moves the line to the new
  element's column at once, even when it had text.
- A forced slugline may start with any character after the `.` except
  another `.` or a space, so `.(FLASHBACK)` reads as a slugline.
- Tab at the end of a wryly with dialogue right under it moves to the start
  of that dialogue instead of adding a new line.
- Tab on an empty line moved out of the character column (Backspace or
  Shift+Tab) moves it back and opens the character list again.
- Deleting the `)` of a character extension (`JEN (V.O.`) no longer drops
  the cue to the action margin; it stays a character while the extension
  is edited.
- After Tab opens the character list on an empty line, typing a name in
  lower case ("Jen") keeps the line in the cue's column instead of jumping
  back to the action margin.
- Tab at the end of an action line puts the next line in the cue's column
  even in a script with no characters yet (the character list is empty).
  Shift+Tab or Escape makes it action.
- Strict cursor placement: Backspace never leaves the cursor on the blank
  line right under a block at the end of the script; it goes to the end of
  the text above. A line set to action that merges into the line above no
  longer lays that line out as action (text at the action margin right
  under dialogue).
- Strict cursor placement: Backspace on an empty line in the cue's column
  moves to the action margin on the same line (like Shift+Tab) instead of
  deleting the line. A second Backspace deletes it.
- Script mode: a line in capitals stays at the action margin while you type
  it (`INTENSE MUSIC`, a new name like `BOB`) and moves to the character
  column only once it is clearly a cue: the character list shows it, the
  (V.O.) list is open, it starts with `@`, or Enter puts a line under it.
- A line in capitals ending in punctuation (`BANG!`, `SILENCE.`) is action,
  even with text right below it, so Enter after it starts more action. An
  extension is fine (`JEN (V.O.)`); `@` forces a cue (`@JOHN JR.`).
- A line Tab put in the character column only offers characters, never the
  slugline list. Escape or Shift+Tab with the slugline list open keeps the
  line at the action margin.
- Typing the start of a slugline in capitals (`IN`) keeps the line at the
  left margin while the slugline list is open, instead of jumping to the
  cue's column.
- Enter after a wryly puts the new line in the dialogue column instead of
  the action margin.
- Typing `(` after a new character name in capitals (`JOHN (`) opens the
  extension list ((V.O.), (O.S.) and so on), not only after a name that
  already has dialogue.
- The editor, suggestions, statistics, Smart Tab and export now read every
  line the same way, using one set of rules:
  - A cue with a lowercase extension (`JANE (v.o.)`) counts as a character.
  - `CUT TO:` is always a transition, never a character, even with no blank
    line after it.
  - Centered text (`> THE END <`) is centered in PDF and FDX export, without
    the markers.
  - Page breaks (`===`), sections (`# ACT ONE`), notes (`[[...]]`) and
    callouts are no longer counted or printed as action.
  - An unclosed wryly (`(whispering`) is a wryly, and a Markdown heading ends
    a speech.
  - `FADE OUT.` and `FADE IN:` are never read as character names.
- Keep the theme's side margins on phones.
- Don't change text while a phone keyboard is composing a word.
- Lock the screenplay layout in screenplay notes so themes can't move it
  (first-line indents, their own fonts, padded or narrowed content, inline
  text styles). Colors, dark mode and text size still follow the theme.
- Read every trailing extension on a cue, e.g. `ALEX (V.O.) (CONT'D)`.
- Treat `!` lines as action, keep a speech going over a two-space line, and
  ignore `%%` comments (including ones that open with text) and boneyard.
- Count `O'BRIEN` and `O’BRIEN` as one character.
- Don't capitalize the first letter of a line inside a code block.
- Pick another name instead of failing when a file differs only in case.
- Load even when another plugin already opens `.fountain` files.
- "1 scene" and "1 word" in the status bar.

[Unreleased]: https://github.com/euphonics/brass/compare/0.4.0...HEAD
[0.4.0]: https://github.com/euphonics/brass/releases/tag/0.4.0
[0.3.0]: https://github.com/euphonics/brass/releases/tag/0.3.0
[0.2.0]: https://github.com/euphonics/brass/releases/tag/0.2.0
[0.1.3]: https://github.com/euphonics/brass/releases/tag/0.1.3
[0.1.2]: https://github.com/euphonics/brass/releases/tag/0.1.2
[0.1.1]: https://github.com/euphonics/brass/releases/tag/0.1.1
