# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Attributors

- Bert Berrevoets (<bert@berrevoets.net>) — Berrevoets Systems
- Claude (Anthropic), co-author: Claude Fable 5.2

## [Unreleased]

### Changed

Author: *Claude*

- **Documents only: version 0.4.0 is in the Visual Studio Marketplace** (2027-01-02, Bert: "yes, merge and make the
  release v0.4.0"; this closes OP-08 and OP-10, and with them list C of the open points). Claude made the release
  `v0.4.0` on GitHub. The release workflow, on its first real run, checked the tag, ran the unit tests, made the
  package, attached it to the release and published it without a stored password: "Published
  BerrevoetsSystems.workspace-guides v0.4.0." Within five minutes the Marketplace listed it as validated and
  public. Its page shows the README with both pictures and the icon. On Bert's PCKantoor the extension is now
  installed from the Marketplace (0.4.0, in place of 0.3.1 from a file). The README links to the Marketplace page.
  Bert installed it on his second PC, PCWerkkamer, the same night ("I installed the extension on the PCWerkkamer",
  OP-12); read back from that PC: version 0.4.0, from the Marketplace.

## [0.4.0] - 2027-01-02

The first release for the Visual Studio Marketplace. The versions before it, 0.1.0 to 0.3.1, were made on 2027-01-01
and only installed from a file; what they brought is listed here with their numbers.

### Changed

Author: *Claude*

- **0.4.0: the first release** (2027-01-02, Bert: "perform all open points in list c, in the correct order needed";
  the number is his choice, "0.4.0"). What the extension does is the same as in 0.3.1. New in this version:
  - **The lock is out.** `"private": true` is gone from `package.json`; until now the release workflow refused to
    publish because of it.
  - **The Marketplace accepts this repository** (OP-07). Bert made the Trusted Publishing policy on the publisher's
    page ("Created the policy OP-07"). Claude then started the release workflow by hand, which only signs in: "The
    Marketplace sign-in works for publisher "BerrevoetsSystems". Nothing was built or published."
  - **Both names are still free.** Searched again on 2027-01-02: no extension of any publisher has the short name
    `workspace-guides` or the display name "Workspace Guides".
  - The README says how to install from the Marketplace.

- **0.2.0: the extension carries the Berrevoets Systems brand** (2027-01-01, Bert: "at least the extension must be
  branded by Berrevoets Systems. but i need a new icon for the extension in that style that represents the extension
  clearly").
  - **Icon:** the steps of a guide drawn as solder points on a copper trace; two are done (green, ticked), the third
    is an open via. Graphite tile, copper lines with round ends, the green of the brand for "done". Bert chose it
    from three candidates (a check list on a page, this one, an open book with a tick). The drawing is
    `media/icon.svg`; `npm run icon` makes the 256 × 256 PNG the Marketplace wants.
  - **Publisher:** `BerrevoetsSystems`, Bert's existing Marketplace publisher (his Visual Studio extension Git Info
    Extension is published under it). **This changes the extension's id** to `BerrevoetsSystems.workspace-guides`:
    a copy installed as `berrevoets-systems.workspace-guides` (0.1.x) has to be uninstalled by hand.
  - **Marketplace banner** in the brand's graphite (`galleryBanner`), and "A Berrevoets Systems extension" in the
    README.
- **Development only, not in the package: the Guides list of this repository skips the sample guides** (2027-01-01,
  Bert: "yes, clean up, do the settings file"). The installed extension listed the three sample guides of
  `test-fixtures/` as guides of this workspace. They store something as soon as they load, so opening one wrote an
  answers file into the fixtures, which the integration test then copied and started from. `.vscode/settings.json`
  now sets `workspaceGuides.exclude` to the default folders plus `test-fixtures`. Bert looked at the Guides view
  afterwards: "yes, the sample guides are gone". `F5` still opened the real fixtures folder then: the next point.
- **Development only, not in the package: `F5` opens a throw-away copy of the sample guides** (2027-01-01, Bert:
  "let F5 open a throw-away copy too"). The launch configuration *Run Extension* opened the real
  `test-fixtures/workspace`, so trying the sample guides there wrote answers files into the fixtures. It now runs
  `npm run playground` first (new `tools/playground.js`), which makes `build/playground` a fresh copy of the
  fixtures, and opens that. Every `F5` starts from the sample guides as they are in git. Bert tried it: "yes, F5
  works"; his tick landed in `build/playground/docs/guides/sample.answers.json` and nothing changed under
  `test-fixtures/`. With that window still open, `npm run playground` stopped on his screen with
  `EPERM, Permission denied` and left the copy untouched: Windows does not remove a folder that a window is open
  on. Bert chose "Renew the copy anyway", so the script now empties the folder and fills it again, and the folder
  itself stays. He tried that with the window open too: the terminal said "a fresh copy", and "yes, the tick is
  gone".
- **Documents only: the short name `workspace-guides` is free in the Marketplace** (2027-01-01, Bert: "perform OP-01
  on the open-points"). The hand-over said that the display name "Workspace Guides" was free and that the short name,
  the one in the extension's address, was never looked up. Microsoft's documentation wants both unique in the whole
  Marketplace. Claude searched the Marketplace: no extension of any publisher has that short name or that display
  name, and the address `BerrevoetsSystems.workspace-guides` is not in use. The search itself was tried first on four
  existing extensions, which it found by their short names. What cannot be seen from outside is a hidden extension or
  a name that a removed one left reserved, and nothing holds a name until the first release, so the search is
  repeated just before it. `AGENTS.md` has the result and how to search, the README lists the repeat under *Before a
  Marketplace release*, and OP-01 is under "Closed" on the open-points page.
- **Documents only: publishing with a stored token ends on 27 January 2027** (2027-01-01, Bert: "perform all open
  points in list A"; this is OP-02). The hand-over had the date from a helper program and nobody had checked it.
  Claude read Microsoft's publishing page itself (its version of 2026-12-15): "On January 27, 2027, global Personal
  Access Tokens (PATs) in Azure DevOps are retired." A token for publishing has to be such a global one ("All
  accessible organizations"). The Azure DevOps blog post the page links to says that the tokens stop working after
  that date, and that the date was moved from 1 December 2026. So the hand-over was right, and the plan stays to
  publish without a token (Trusted Publishing). The README has it under *Before a Marketplace release*.
- **The repository is public** (2027-01-01, Bert's answer to open point OP-06: "Public from now"; until then his
  choice was "private until the release"). Other developers can read the code and report a fault, and the
  Marketplace can fetch the README's pictures from GitHub. A public repository shows its whole history, so Claude
  searched all of it first: no passwords, keys, folders of Bert's PC or addresses inside his network. What is in it
  and is now readable: his e-mail address (public in Git Info Extension already), the names of his machines and of
  two private projects, the pull request texts, and the notes of the tool git-ai on each commit (which lines an AI
  wrote, no chat text). After the change the repository page, the README and the icon open without a login, and the
  ruleset "Protect main" is still active. `AGENTS.md` now says that everything here is readable by everyone.
- **GitHub watches for stored passwords in what is pushed** (2027-01-01, offered by Claude as open point OP-24 when
  the repository became public; Bert: "yes", "perform op-24"). Two settings of the repository, free for a public
  one: secret scanning searches what is pushed for things that look like a key or token, and push protection refuses
  a push that holds one. Claude switched both on and read back that they are on; GitHub reported nothing in the
  history.

### Fixed

Author: *Claude*

- **0.3.1, development only: `npm run package` works in a fresh copy of the repository** (2027-01-01). The command
  told the packaging tool to write into `build/`, a folder that is not in git. Without the folder the tool stopped
  with an error on Linux, and on Windows it wrote the package as a file named `build`, with no ending. On Bert's PC
  the folder had existed since the first build, so it never showed there; the README's *Installing* steps failed for
  anybody who started from a fresh clone. Found by the first run of the new checks on GitHub (below). The command
  now makes the folder first; tried in a fresh copy on Windows and by GitHub on both systems.

- **0.3.1: "Open as Guide" shows for a file named `.HTML` too** (2027-01-01, Bert: "perform all open points in list
  A"; this is OP-04). The entry in the right-click menu of the Explorer, and the button in the title bar of an editor,
  showed only for a name that ends in `.html` or `.htm` in small letters: the condition in `package.json` compared
  the ending letter for letter. A file named `Manual.HTML` got no entry, although the Guides list finds such a file
  since 0.2.1. The condition is now a pattern that ignores case (`resourceExtname =~ /^\.html?$/i`), so every
  spelling of the two endings counts and nothing else (`.xhtml`, `.html5`). A new unit test takes the pattern out of
  `package.json` and tries it on both kinds; a second one checks that the icon is a real PNG and not the pointer file
  of a checkout without Git LFS. 57 unit tests and the 9 checks in the test copy of VS Code pass. Installed on
  PCKantoor as 0.3.1. **Seen by Bert on PCKantoor (2027-01-01):** on a file named `Manual.HTML` the entry is in the
  right-click menu and the button is in the editor's title bar ("Yes, it shows and the button works.").

- **0.2.1: the Guides list finds guides in a folder spelled `Docs/guides`** (2027-01-01, Bert: "weatherstation does
  not see the guides"; WeatherMonitor keeps its seven guides in `Docs/guides`, with a capital D). VS Code's file
  search takes the case of a pattern literally, also on Windows, so the default pattern `**/docs/guides/**` found
  nothing there. The extension now asks VS Code for every HTML file and decides itself which ones fit
  `workspaceGuides.include` and `workspaceGuides.exclude`, without looking at upper and lower case (new
  `src/core/glob.ts`, with its own tests). A file name that ends in `.HTML` or `.hTmL` is found too, and that first
  search has no limit on its number of results (both found by Codex in the review: a limit of 20,000 counted the
  HTML files that are not guides, and only three spellings of the ending were listed). 46 unit tests and the 8
  checks in the test copy of VS Code pass, one of them with a guide in `Manual/Docs/Guides/Cased.hTmL`. **Seen by Bert
  (2027-01-01):** WeatherMonitor lists its guides ("Yes, the guides are showing now").
- **0.1.1: a document opened from a link now appears in the guide's own panel** (2027-01-01, Bert, with screenshots:
  with the guide in the right half of a split view, a click on a README link opened the preview "in the other panel
  as a tab"). The Markdown preview was opened with VS Code's command `markdown.showPreview`, which picks the editor
  group of the last text editor, or the first group when there is none, and does not look at the guide. It is now
  opened with VS Code's Markdown preview editor (`vscode.openWith`), which takes the group as an argument: the group
  the guide is in. Another guide and any other linked file open in that group too. A preview of the same file that
  an earlier link opened is closed first, so every click jumps to its own heading. When the preview editor is not
  there (VS Code's Markdown extension switched off), the file opens as text in the guide's group, with a message
  (found by Codex in the review: the first version of this fix fell back to the old command). The test copy of VS Code checks
  it with the guide in a second group (8 checks now, all pass). **Seen by Bert on PCKantoor (2027-01-01):** with the
  guide in the right panel, the README link opens next to it and jumps to its heading ("yes, all works").

### Added

Author: *Claude*

- **Development only: a release on GitHub publishes to the Marketplace** (2027-01-01, Bert: "perform all open points
  in list c, in the correct order needed"; this is OP-08). New workflow `.github/workflows/release.yml`: when a
  release is published on GitHub it checks that the tag is `v` + the version in `package.json`, runs the unit tests,
  makes the package, attaches it to the release and publishes that same file with `vsce publish --oidc`. No stored
  token: the Marketplace trusts this workflow file in this repository through the publisher's Trusted Publishing
  policy. Started by hand, the workflow only checks that sign-in and publishes nothing. New `tools/release.js` holds
  the two checks. **Found on the way:** the line `"private": true` in `package.json`, kept as a lock against
  publishing by accident, does not stop the packaging tool, which never reads it. The workflow now refuses to
  publish while the line is there, so it is the lock it was meant to be. Tried on Bert's PC: the check in each of
  its cases. Not tried yet, because they need the policy and a real release: the sign-in and the publishing itself.
- **Pictures in the README, and an example project** (2027-01-01, OP-09; Bert chose "a new demo guide", made "by
  program"). `examples/workspace` is a small made-up project, a sensor board, with three guides: a first power-up
  check with tick boxes, three fields for a reading with an automatic check and a drawing of the board, half done;
  an enclosure assembly, finished; and a calibration nobody started. Two of them come with their answers file. The
  README shows two pictures of it: the Guides list next to an open guide, and a guide with its answers file beside
  it. `npm run screenshots` makes the pictures again: it starts the test copy of VS Code on a copy of the example
  and takes them by program, at a fixed size, so they look the same on every machine. The pictures are in
  `docs/images` (Git LFS) and not in the package: the Marketplace fetches them from GitHub. The example stays out
  of the package and out of this repository's own Guides list.

- **GitHub checks every pull request by itself** (2027-01-01, Bert: "perform all open points in list A"; this is
  OP-03). Until now the tests ran only when Claude ran them. The new workflow `.github/workflows/ci.yml`, a script
  that GitHub runs, does the same on a Linux and on a Windows machine for every pull request to `main`, and for
  `main` after a merge: install, build, the unit tests, the Markdown check, the package, and a look whether the
  package is where the README says. The ruleset "Protect main" now asks for both checks (`test (ubuntu-latest)`,
  `test (windows-latest)`): a pull request cannot merge until both are green. It is the first time the unit tests
  ran on Linux: all 57 pass there. The first run also found a fault, in the package command (above, under Fixed).
  Not part of it: the window test, which needs a screen (offered as OP-25 on the open-points page).

- **The MIT licence** (2027-01-01, Bert's answer to open point OP-05: "MIT"). A licence says what others may do with
  the code; without one nobody may use or copy it. New: the file `LICENSE`, worded as in Bert's Git Info Extension
  ("Copyright (c) 2027 Bert Berrevoets, Berrevoets Systems"), and `"license": "MIT"` in `package.json`.
  `npm run package` no longer skips the licence check and puts the licence into the package, which now holds 15 files.
  The README has a *Licence* section. No new version: the extension itself did not change.

- **Development only, not in the package: an open-points page** (2027-01-01, Bert: "create the open-points guide
  here"). `docs/guides/open-points.html` lists everything in the project that is not finished, not tried or not
  decided: 22 points in six lists by what they wait for, with a drawing of the road to the Marketplace, who can act
  on each point, a tick box and a field for Bert's answer. It is built like the open-points page of FilamentScale
  and is a guide itself: it shows in the Guides list of this repository, and the extension keeps Bert's ticks and
  answers in `open-points.answers.json` next to it. The points come from the hand-over of 2027-01-01, checked
  against the repository where that was possible. `docs/` stays out of the package. Bert opened it in VS Code:
  "yes, the page is right".
- **0.3.0: the Guides list shows how far each guide is** (2027-01-01, Bert: "add counts per guide in the Guides
  list"). Behind a guide it now says "6 of 33 ticked", or "all 12 ticked" with a check mark as its icon; the guide
  picker (*Open Guide...*) shows the same.
  - **Who counts:** the page itself. While a guide is open, the script the extension puts into it counts the page's
    tick boxes, ticked and all, and reports the count after loading, after a tick by hand, after the page saved,
    and when a script adds boxes. A `disabled` box and a box with the attribute `data-guide-skip` are not steps.
  - **Where it is kept:** as `progress` (`done`, `total`) in the guide's answers file, above the answers, so the
    list needs no guide to be open and the count travels with git. It is optional: the file keeps `format` 1, and
    a guide without tick boxes has none. A count alone never creates an answers file.
  - **What you notice:** a guide whose answers file was made by an earlier version shows "answers saved" until it
    is opened once; opening it writes the count into the file, which git then shows as a change.
  - 55 unit tests and 9 checks in the test copy of VS Code pass.

- **Version 0.1.0, the first working version** (2027-01-01, Bert: "i want the extension, text file with the answers in
  git", in its own repository, to release it through the Marketplace later). It came out of the FilamentScale project:
  VS Code's built-in browser shows a link to a Markdown file as plain text and cannot hand it to VS Code's Markdown
  preview, and the ticks of a guide stay inside that browser.
  - **A guide opens in a VS Code tab**, as the page it is. Right-click an HTML file, **Open as Guide**; or the new
    **Guides** view in the Explorer side bar, which lists every HTML file under a `docs/guides` folder by its title
    (settings `workspaceGuides.include` and `workspaceGuides.exclude`).
  - **The answers go to a text file next to the guide:** `check.html` gets `check.answers.json`. The page keeps using
    `localStorage`; a stand-in for it reports every change to the extension. A stored value that is JSON is written as
    JSON, so one tick is one line in a diff. An existing guide needs no change.
  - **Links:** a Markdown file opens in VS Code's Markdown preview at the heading the link names, another HTML file
    opens as a guide, a web address goes to the web browser, a jump inside the page scrolls (also from a link in an
    SVG drawing, and into a folded `<details>`).
  - **The open guide follows the files:** it reloads when the guide changes and when the answers file changes outside
    VS Code. `Ctrl+R` reloads by hand, `Ctrl+F` searches, and a tab comes back after a restart at the same place.
  - **Copying** from a guide goes through VS Code's clipboard.
  - **Import Answers from a Browser (Clipboard):** takes over what a web browser stored for a guide, only the entries
    that the guide's own source names.
  - Works only in a trusted workspace, because a guide's scripts run.
- **Tests:** 37 unit tests in plain Node (the answers file, the page preparation, the links, the in-page script in a
  stand-in page) and 7 checks that run the extension in a separate copy of VS Code 1.151.1 (store, reload, a change
  from outside, existing answers, clipboard, the Markdown preview, the guide list). All pass.
- AI agent setup: [AGENTS.md](AGENTS.md) as the single instruction file, a [CLAUDE.md](CLAUDE.md) stub that imports it,
  markdownlint (180 characters), Git LFS rules and this changelog.

### Security

Author: *Claude*

- **Development only: the packaging tool gets a repaired `minimatch`** (2027-01-01, Bert: "2 alerts are on the
  repository, please address and resolve them"). Dependabot, GitHub's robot that watches the packages a project uses,
  reported two known faults of medium severity in `minimatch` 10.2.6 (GHSA-g3hv-75wg-m249: a crafted pattern can make
  the matching use a great deal of time and memory; GHSA-c859-jr93-m5j4: its function `escape()` can return a
  pattern that matches more or less than the text it stands for). `minimatch` is a library that tells whether a file
  name fits a pattern; it is not in the extension, it comes with `@vscode/vsce`, the tool behind `npm run package`,
  which uses it to apply `.vscodeignore`. The risk here was small: the patterns are this project's own, and the tool
  does not call `escape()`. Both faults are repaired from 11.0.8 on, and the newest release of the tool (4.1.1) asks for 10.x, so
  `package.json` now forces 11 with an `overrides` block (11.0.33 in the lock file). `npm audit` reports nothing
  any more. Checked: the 55 unit tests pass, and a package built before and one built after the change hold the same
  14 files with the same contents, apart from the new block in `package.json` itself. No new version: the
  extension's code is unchanged. The override comes out again when the tool asks for `minimatch` 11 itself (open
  point OP-23).
