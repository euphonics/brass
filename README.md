<p align="center"><img src="assets/logo/brass-logo.png" alt="Brass logo: a brass brad" width="160"></p>

# Brass

Write your screenplay while benefiting from Fountain's flexibility and
Obsidian's linked thinking. Connect your outlines, research, character notes,
and other meta documents with tags and wikilinks while exporting clean scripts
to Fountain, FDX, or PDF.

## What makes Brass unique

**Character names finish themselves, even in action.**

All screenwriting software autocompletes names in character elements; Brass
offers the same function for action lines.

Type `+` to autocomplete the name of a character—or multiple characters at
once.

![Typing +lam in an action line offers Liam, Allegra, and Mahesh; Enter writes all three names at once](docs/images/names.gif)

**Notes stay in the script and off the page.**

Put a comment with a link to your research, a to-do, or a highlight anywhere.
The preview, the PDF, and the clean exports leave all of it out.

![A highlight and a comment with a research link under a scene, a to-do typed in, then the preview without any of them](docs/images/notes.gif)

**Write now, name it later.**

Don't know a detail yet? Don't disrupt your flow with research or
brainstorming. Type a placeholder with `$` and keep writing. Your placeholders
stay highlighted. Brass suggests it each time you type `$`, and
**Show placeholders** lists every one that needs to be filled in.

![A number replaced by a placeholder, highlighted in the line, then listed in the Placeholders panel](docs/images/placeholders.gif)

**Script layout or plain text, one command apart.**

Script mode lays the page out like screenwriting software. Plain mode shows
the Fountain text exactly as written, for precise text control. Both edit the
same file. Reading view shows the script laid out like the page.

![A dialogue scene laid out in script mode, then as Fountain text in plain mode, then back](docs/images/modes.gif)

**Follow your setups to their payoffs with Threads 🧵.**

Give setups and payoffs, recurring themes, and other linked moments a "thread"
tag, like `[&photo]`, and jump between them anywhere in the script—or your
other project documents. Threads now come from the companion plugin
[Arvnfig](https://github.com/euphonics/arvnfig), which draws them in every
note; Brass keeps them out of the printed page and every export, and can
hide them in each mode.

![A thread: typing && to tag a prop, going from one place it appears to the next, and the Threads panel](docs/images/threads.gif)

**Your outline and your script, side by side.**

Keep the outline in its own note next to the script. Link scene headings
between your pages and outline to keep your documents consistent.

![The script and its outline side by side: the link command adds links in both, then a thread goes from the script to the outline](docs/images/outline-script.gif)

**A page for every character.**

Select a name in the script and apply Obsidian links to connect it to the
character's note without disrupting your formatting with weird symbols.

A note tagged `Character`, or kept in the project's character folder, shows 🧍
on its tab. Pick other emoji in settings, or give one note its own with the
property `brass_emoji`, for example `brass_emoji: 👻`.

![Selecting HAROLD KELTON in an action line and typing two square brackets to link it, then Ctrl+clicking into his character note, tagged Character with 🧍 on its tab, typing a line about him, then adding the property brass_emoji: 👻 so his tab shows 👻](docs/images/character.gif)

**See the whole script at a glance.**

For screenplay notes, Brass tweaks Obsidian's Outline to list your scenes with
their page numbers.

![Obsidian's Outline with sluglines and page numbers](docs/images/outline.gif)

**Cut scenes go to the boneyard, not the trash.**

Move a selection, or everything wrapped in `/* */`, to the script's boneyard
note. The first time, Brass asks which note to use as a boneyard—or creates
one. Recover your trashed ideas easily: each piece of writing you archive
retains its original scene heading, the date, and a link back to where it came
from.

![Moving a paragraph to the boneyard: the first time, Brass creates the boneyard note; then a second paragraph wrapped in /* */ moves straight there](docs/images/boneyard.gif)

**Deep customization.**

Stick with Final Draft/Fade In defaults—or tweak every hotkey and behavior to
suit your instincts. You can choose what Tab and Enter start after each part
of the script, what Tab does inside a line, which suggestions appear, how much
typing help you want, and more.

![Brass's settings: what Tab and Enter start after each element, and what Tab does inside a line](docs/images/settings.gif)

**This is a beta.** Brass 0.4.0 has so far been tested by about one writer.
Keep backups of your scripts, and please
[report problems](https://github.com/euphonics/brass/issues).

## Install

Brass isn't in Obsidian's community plugin directory yet. Until it is, install
it with BRAT, a helper plugin that installs plugins from GitHub. This works on
computers, iPhone, iPad and Android.

1. In Obsidian, open **Settings → Community plugins**, turn off Restricted mode
   if asked, then choose **Browse** and install **BRAT**. Enable it.
2. Open **Settings → BRAT → Add beta plugin**.
3. Enter `euphonics/brass` and choose the latest release.
4. Enable **Brass** under **Settings → Community plugins**.

To install by hand instead, download `main.js`, `manifest.json` and
`styles.css` from the
[latest release](https://github.com/euphonics/brass/releases/latest) and put
them in a folder called `brass` inside your vault's `.obsidian/plugins`
folder. Then enable Brass under **Settings → Community plugins**.

## Your first five minutes

1. **Try the example.** Open the command palette (**Ctrl+P**, or **Cmd+P** on
   Mac), run **Brass: Create example screenplay**, and follow the `Start Here`
   note it opens. It goes in a new folder and never changes anything else.
2. **Start your own script.** Create a file ending in `.fountain`, or open any
   note and choose **Use this note as a screenplay** from the command palette
   or the clapperboard icon in the left ribbon.
3. **Type a slugline.** Type `int. kitchen - night`. It becomes
   `INT. KITCHEN - NIGHT`, and suggestions offer scene types, places you have
   used before, and times of day.
4. **Press Tab and Enter.** At the end of a line, Tab moves on to the most
   likely next thing: a wryly `()` under a character, the time of day after a
   slugline, a character after action. Enter starts the next element, for
   example a new speaker after a line of dialogue.
5. **See it as pages.** Run **Screenplay: Preview** to see the script as
   printed pages, then **Export PDF** to share it, or **Export to Fountain** to
   take it into Final Draft, Fade In or another screenplay app.

Open **Brass: Open screenplay cheat sheet** any time for screenplay terms and
examples of the Fountain format.

## What it does

**While you write**

- Lays your script out like a printed page: centered character names, narrow
  dialogue, transitions on the right. Prefer plain text? Switch to plain mode.
- Suggests character names, places, times of day, wrylies and transitions as
  you type.
- Smart Tab and Enter move you from element to element without reaching for the
  mouse, each with its own setting. You choose what they start after each
  element. With strict cursor placement on, they never leave broken formatting
  behind, such as an empty `()` or a stack of blank lines.
- Shows estimated page count, the page you're on, runtime, words and scenes in
  the status bar.
- Dual dialogue, character extensions like `(V.O.)`, and slug modifiers like
  `(FLASHBACK)`.
- Placeholders like `$dead-teacher-name` show in your theme's accent color, so
  blanks to fill in later stand out. Dollar amounts don't.

![Writing a scene: the slugline and its location list, then action, character names and dialogue](docs/images/writing.gif)

**Organizing a script**

- **Scenes in Obsidian's own Outline**, for scripts: sluglines, page numbers
  and synopses. Click one to go there; drag one to move the scene. The Brass
  button at the top hides or shows the sluglines.
- The **Brass panel** (the Brass logo in the ribbon) has a tab each for
  Project notes, Placeholders, and Show and hide (headings, synopses,
  comments, threads and tasks, per mode).
- **Project notes** lists the project's script, outline, boneyard and
  other notes, grouped by tag or folder. Run **Show project notes**.
  **Set current project** keeps it on one project wherever you go.
- **Move selection to the outline** and **Move selection to the pages** move
  text between a script and its outline, under the same heading.
- **Longer scripts** can be split across several files and treated as one
  screenplay (see [Screenplay projects](#screenplay-projects)).
- **Character pages**: ordinary notes about each character, linked to the
  scripts they appear in, with checks for missing pages and misspelled names.
- A **continuity inspector** that points out possible problems, such as a scene
  with no time of day, and links to the exact line.

**Sharing your script**

- **PDF** in Courier Prime, US Letter or A4, with a title page. Your notes,
  tasks and other Obsidian markup stay out of it.
- Clean **Fountain** and **Final Draft** (`.fdx`) files, for finishing in Final
  Draft, Fade In, Highland or another screenplay app (for production needs the
  PDF doesn't cover yet, like scene numbers).
- Exports always create a new file. Your script is never changed.

![The page preview, from the title page through the first pages](docs/images/preview.gif)

Single pages, each in script mode, as Fountain text in plain mode, and in the
page preview: dual dialogue on a phone call, `(PHONE)` extensions, quick time
jumps, the transitions `MATCH TO:` and `PULL BACK:`, short scene headings, a
flashback, and a voice-over that runs onto the next page, where the preview
adds `(MORE)` and `(CONT'D)`.

![A page with dual dialogue and transitions in script mode, as Fountain text, and in the page preview](docs/images/page-dual-dialogue.gif)

![A page with a flashback and a voice-over across a page break in script mode, as Fountain text, and in the page preview](docs/images/page-flashback.gif)

See the [feature tour](docs/FEATURE_TOUR.md) for more on each part.

## Guides

- [Feature tour](docs/FEATURE_TOUR.md): every feature, with screenshots.
- [Editor modes](docs/EDITOR_MODES.md): what script mode and plain mode each
  do.
- [Using Brass on a phone](docs/MOBILE_TESTING.md): installing, and putting
  Smart Tab on the toolbar.
- [Scenes in the outline, and Project notes](docs/SCENE_WORKSPACE.md) and
  [continuity inspector](docs/CONTINUITY_INSPECTOR.md).
- [PDF export](docs/PDF_COMPATIBILITY.md) and
  [Final Draft export](docs/FDX_COMPATIBILITY.md): what each can and can't do.

## Tips and known limits

**Two editor modes.** **Script mode** lays the page out like a script and
helps as you type, for example with capitals and Smart Enter. **Plain mode**
keeps Obsidian's normal look and free typing: suggestions and Smart Tab still
work, but Enter and your text are left alone. Switch with
**Screenplay: Toggle script/Fountain mode**. Each kind of typing help can be
turned on or off for each mode in settings. See
[Editor modes](docs/EDITOR_MODES.md).

**Strict cursor placement** keeps the cursor off the blank line between
elements and stops Tab and Enter from making broken formatting. It's on in
script mode and off in plain mode by default; switch it for the current mode
with **Screenplay: Toggle strict cursor placement**.

**Reporting a problem.** Run **Copy configuration to clipboard** with the
cursor where the problem happens, and paste the result into your report. It
holds your Brass settings, mode and the few lines around the cursor, and
nothing else from your vault.

**Themes.** Brass supports Obsidian's Default theme and Minimal, on computers
and phones. Other themes should work but aren't tested. In scripts, Brass
keeps control of the layout (font, the 60-character line, indents, spacing) so
a theme can't knock it out of line; colors, dark mode and text size still
follow your theme.

- To change the script font, use **Settings → Brass → Screenplay font**. This
  also works for fonts that help with reading. CSS snippets can't change it.
- Settings that make notes wider don't widen a script: it stays 60 characters
  wide, like the printed page.

**Languages.** Brass supports languages written in the Latin alphabet.
Right-to-left languages (Hebrew, Arabic) and languages without capital letters
(Chinese, Japanese, Korean) aren't supported for writing yet. If you write
screenplays in one of them and would like to help, see
[CONTRIBUTING](CONTRIBUTING.md).

**Phones.** Phone keyboards have no Tab key. The
[phone guide](docs/MOBILE_TESTING.md) shows how to put **Smart Tab** on the
toolbar above the keyboard.

**Other plugins.**

- **Linter** changes scripts if it runs on them. Add your screenplay folders to
  Linter's **Folders to ignore**, or turn off lint on save.
- **Natural Language Dates** opens a date list when you type `@`, which
  Fountain uses to mark a character name. Keep typing to close it, or change
  that plugin's trigger.
- **Another Fountain plugin**: turn it off. Both open `.fountain` files.

**Fountain rules.**

- A line in capitals with text right below it reads as a character and
  dialogue, unless it ends in punctuation: `BANG!` or `SILENCE.` stays action
  in Brass. Other apps follow plain Fountain and may read `BANG!` as a
  character; put `!` in front (`!BANG!`) to make it action everywhere. For a
  name that does end in punctuation (`JOHN JR.`), put `@` in front.
- Sluglines must start with INT, EXT, EST or I/E. For anything else, start the
  line with a full stop: `.INNEN. HAUS - TAG`.
- Transitions must end in `TO:`. For others, start with `>`: `> FADE OUT.`
- A line with just two spaces keeps a speech going across a gap.
- `%% comments %%`, `[[notes]]`, `/* boneyard */` and `// line comments` are
  left out of the preview. Line comments are a Brass addition; other apps show
  them as text, so use a clean export (**Export to clean Fountain**,
  **Export clean PDF**, **Export to clean Final Draft FDX**) to remove them.
- Lines starting with `~` are lyrics.
- `[&name]` is a **thread**: lines with the same name are tied together (a
  setup and its payoff, a red herring). The Arvnfig plugin draws them as 🧵,
  goes from place to place and lists them in its Threads panel. Brass leaves
  threads out of the preview, page count and every export (`[&gun|the
pistol]` keeps "the pistol"), and Show and hide can hide them.
- While Brass is turned off, `.fountain` files disappear from Obsidian's file
  list unless **Settings → Files and links → Detect all file extensions** is
  on.

## Title pages

To show a title page in the preview, give the screenplay (or project) note a
`title` property. You can also add `credit`, `author`, `source`, `draft-date`
(in quotes) and `contact`. In a `.fountain` file, put them at the top instead:

```fountain
Title: The Long Night
Credit: Written by
Author: Alex Example
Draft date: 1 October 2026
Contact:
    Example office
    Example City

INT. OFFICE - NIGHT
```

## Screenplay projects

A long script can be split into several files, for example one per act, and
treated as one screenplay for page counts, suggestions, character checks and
export. Create a project note and list the parts in reading order. The parts
can live in any folder:

```yaml
---
brass: screenplay-project
title: The Long Night
parts:
  - "[[Parts/01 - Opening]]"
  - "[[Elsewhere/02 - The Ward]]"
character-folder: Characters
---
```

`character-folder` is where character pages go, starting from the project
note's folder; start it with `/` to start from the top of your vault instead.

Parts in the project note's folder, or folders inside it, are found
automatically. For a part that lives somewhere else, add a link back to the
project in that part's properties:

```yaml
---
screenplay: true
screenplay-project: "[[Long Night/Screenplay Project]]"
---
```

## Privacy

Brass works entirely on your device. It never goes online, sends nothing
anywhere, has no account and collects no data. Every change it makes to your
notes is ordinary text you can undo. Details, including exactly what it reads
and writes: [Privacy and security](PRIVACY.md).

## Help and contributing

- Found a problem or have an idea?
  [Open an issue](https://github.com/euphonics/brass/issues).
- Security problems: please report them privately, as described in
  [SECURITY.md](SECURITY.md).
- Want to help? See [CONTRIBUTING](CONTRIBUTING.md) and the
  [developer guide](docs/DEVELOPING.md). By taking part you agree to the
  [Code of Conduct](CODE_OF_CONDUCT.md).
- What changed in each version: [changelog](CHANGELOG.md).

## Credits

Brass is derived from [First Draft](https://github.com/grobmeier/firstdraft)
by Christian Grobmeier, used under the Apache License 2.0. The screenplay
parser, exports, palette, character and project features, and much else come
from First Draft. Brass adds the screenplay layout in the editor, Smart Tab
and Enter, element hotkeys, dual dialogue, slug modifiers, typing help, font
and margin settings and more. "First Draft" is Christian Grobmeier's project
name; this project is not affiliated with or endorsed by him.

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and
[third-party notices](THIRD_PARTY_NOTICES.md).
