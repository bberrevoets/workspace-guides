# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex and others) working in this repository. `CLAUDE.md` only imports
this file, so edit this one. [README.md](README.md) describes the project for people; this file lists what the code
alone does not tell you.

<!-- repo-init:start -->
## Repository Info

- **Company:** Berrevoets Systems
- **Author:** Bert Berrevoets
- **Contact:** <bert@berrevoets.net>
- **Remote:** <https://github.com/bberrevoets/workspace-guides> (public since 2027-01-01)
- **Licence:** MIT ([LICENSE](LICENSE), and `license` in `package.json`)

## Workflow Rules

- **GitHub Flow:** `main` is the default and only long-lived branch. It is protected by the ruleset "Protect main":
  no direct pushes, no deletion, changes only through a pull request, and all PR conversations must be resolved
  before merging. Merged head branches are deleted automatically.
- **GitHub checks every pull request** (since 2027-01-01, OP-03): the workflow [.github/workflows/ci.yml](.github/workflows/ci.yml)
  runs install, `npm test`, the Markdown check and `npm run package` on Linux and on Windows, for every pull request
  to `main` and for `main` after a merge. The ruleset asks for both checks by name, `test (ubuntu-latest)` and
  `test (windows-latest)`: a pull request cannot merge until both are green. After renaming the job or changing its
  list of systems, change the ruleset in the same session (`gh api repos/bberrevoets/workspace-guides/rulesets`), or
  nothing can merge. The window test is not part of it: it needs a screen, and it stays a test to run by hand. Watch
  a run with `gh pr checks <number> --watch`; a failed step's text comes with `gh run view <run> --log-failed`.
- **A release on GitHub publishes to the Marketplace** (OP-08, written 2027-01-01, proven with the release of
  0.4.0 on 2027-01-02):
  [.github/workflows/release.yml](.github/workflows/release.yml) runs when a release is published. It stops unless
  the tag is `v` + the version in `package.json` and `"private": true` is gone (`node tools/release.js check`), then
  tests, packages, attaches the package to the release and runs `vsce publish --oidc` on that same file. No stored
  token: the publisher's Trusted Publishing policy names owner `bberrevoets`, repository `workspace-guides`,
  workflow `release.yml`, no environment. After renaming the workflow file, the policy must change too. Started by
  hand (`gh workflow run release.yml`) it only checks the Marketplace sign-in and publishes nothing: green on
  2027-01-02, right after Bert made the policy (OP-07). **Never make a release without Bert's word: a published
  version and its name cannot be taken back.** The steps are in README *Releasing*: version and CHANGELOG in a pull
  request, then a release on `main` with the tag `v` + the version (`gh release create v1.2.3 --target main`). The
  workflow prints "Published ..."; the Marketplace lists a new version only after its own check, which took under
  five minutes for 0.4.0. Read it back with the search in *Project Overview* (type 7, the whole id), then install
  with `code --install-extension BerrevoetsSystems.workspace-guides --force`.
- After cloning, run `git config pull.rebase true` once, so `git pull` rebases instead of creating merge commits.
- Work on a branch per topic, push it, and open a PR to `main` only when Bert asks for it, assigned to him
  (`gh pr create --assignee bberrevoets`). PRs are squash-merged. After a merge: switch to `main` and pull, then delete the
  local branch with `git branch -D <branch>` (`-d` refuses after a squash merge) once
  `gh pr view <branch> --json state,headRefOid` shows `MERGED` and the same commit as `git rev-parse <branch>`.
- **"Update the documentation"** means `AGENTS.md`, the project's own `README.md` files (not vendored third-party ones)
  and `CHANGELOG.md`; then commit and push.
- [CHANGELOG.md](CHANGELOG.md) follows Keep a Changelog: the Attributors list at the top, and one `Author: *Name*`
  line under each section heading (`### Added`, `### Changed`, ...).
- Markdown must pass `markdownlint-cli2 "**/*.md"` with [.markdownlint.json](.markdownlint.json) (180-character
  lines) before every commit.
- Binaries go through Git LFS: every `filter=lfs` pattern in `.gitattributes` — the standard set (PDF, ZIP, PNG,
  JPEG, STEP/STP, STL, 3MF, F3D/F3Z) plus any pattern this repository adds. Add a pattern there before committing
  another binary type (GIF, BMP, ...). The patterns are lowercase and match `X.PNG` only where `core.ignorecase` is
  true (Windows, macOS); on a case-sensitive system check a new binary with `git check-attr filter -- <file>` before
  committing it.
- Commit messages use the conventional style (`feat:`, `fix:`, `docs:`, `chore:`).
- **Open points** are on one page, [docs/guides/open-points.html](docs/guides/open-points.html) (Bert, 2027-01-01:
  "create the open-points guide here"). Keep it current in the same session: add a point when something is left
  open, move it when what it waited for has happened, and put it under "Closed" when it is done or dropped. The
  rules are in the comment at the top of the page, with the next free number. Bert's ticks and answers are in
  `open-points.answers.json` next to it, once he has ticked something: read that file at the start of a session,
  act on what is new, and commit it once per session on the session's branch.
- **Everything here is readable by everyone** (public since 2027-01-01): files, commit messages, pull request texts,
  the open-points page and its answers file, and the notes the tool git-ai hangs on each commit (`refs/notes/ai`:
  which lines an AI wrote, no chat text). Keep out what is not for the world: passwords and tokens, addresses inside
  Bert's network, folders of his machines, and the insides of his private projects. Before it went public Claude
  searched the whole history for those and found none; Bert's e-mail address and the names of his machines and of
  two private projects (FilamentScale, WeatherMonitor) were in it and stay.
- **GitHub watches for stored passwords** (Bert, 2027-01-01, open point OP-24: "yes"): secret scanning and push
  protection are on in the repository's settings. A push that holds something that looks like a key or token is
  refused. Never go around that: take the secret out of the commit and tell Bert. Read the state with
  `gh api repos/bberrevoets/workspace-guides --jq .security_and_analysis`.
<!-- repo-init:end -->

## Project Overview

**Workspace Guides** is a Visual Studio Code extension (TypeScript). It shows a project's standalone HTML guides in a
VS Code tab and writes what the page stores in `localStorage` to a text file next to the guide
(`check.html` → `check.answers.json`), so answers can be reviewed and committed. Links in a guide go where they
belong: a Markdown file to VS Code's Markdown preview, another HTML file to a guide tab, a web address to the browser.

- **Who uses it:** Bert, for the guides in his hardware and software projects (FilamentScale has twelve). Later other
  developers: it is meant for the Visual Studio Marketplace. So nothing in it may assume Bert's projects, folder
  names or brand; his conventions arrive through settings and defaults only.
- **State:** active. Version 0.4.0 is in the Visual Studio Marketplace since 2027-01-02, its first release there
  (<https://marketplace.visualstudio.com/items?itemName=BerrevoetsSystems.workspace-guides>). Bert chose the number: Microsoft advises
  an even middle number for a normal release. The versions before it, 0.1.0 to 0.3.1, were only installed from a
  `.vsix` file. On Bert's PCKantoor and PCWerkkamer the extension is installed from the Marketplace; it has not run
  on Linux yet (OP-11). How a release is made is in README *Releasing*.
- **Identity:** `BerrevoetsSystems.workspace-guides`. `BerrevoetsSystems` is Bert's existing Marketplace publisher
  (his Visual Studio extension Git Info Extension is published under it, with trusted publishing and no stored
  token). The publisher and the short name are the extension's address for good, now that it is released: never
  change either.
- **Both names were free in the Marketplace on 2027-01-01** (open point OP-01, looked up by Claude). Microsoft's
  documentation says that the short name (`name`, here `workspace-guides`) and the display name (`displayName`,
  "Workspace Guides") must each be unique in the whole Marketplace, and that the name of a removed extension stays
  reserved for good. Found: no extension of any publisher has that short name or that display name, and the address
  `BerrevoetsSystems.workspace-guides` is not in use.
  - **Two limits.** A hidden extension, or a name that a removed one left reserved, cannot be seen from outside. And
    nothing holds a name before the first release: repeat the search just before it (OP-10 on the open-points page).
    If publishing answers `The extension '...' already exists in the Marketplace`, a new name is Bert's decision.
  - **How to search:** `POST https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery`, header
    `Accept: application/json;api-version=7.2-preview.1`, body `{"filters":[{"criteria":[{"filterType":8,
    "value":"Microsoft.VisualStudio.Code"},{"filterType":10,"value":"workspace-guides"}],"pageNumber":1,
    "pageSize":50}],"flags":0}`. Type 10 is the search text, type 8 limits it to VS Code, type 7 takes a whole id
    (`publisher.name`). The text search returns the extension whose short name is the search text (tried on four
    existing ones), so no result means nobody has it. Many requests in a row are refused for a while (`403`).
  - Do not conclude from old extensions that a short name only has to be unique per publisher: 63 publishers have an
    extension named `helloworld`, but the newest is from 2021, and of 293 extensions published on 2026-12-31 and
    2027-01-01 none has the short name of an older one.
- **Brand:** Berrevoets Systems (Bert, 2027-01-01: "at least the extension must be branded by Berrevoets Systems").
  Colours and shapes come from the skill `berrevoets-systems-brand`. Icon: his choice B of three candidates, the
  steps of a guide as solder points on a copper trace.
- **Decisions (Bert, 2027-01-01):** answers in a text file, not SQLite; the file is meant to go into git; own
  repository. First "private until the release"; the same evening, on the open-points page: the MIT licence (OP-05,
  "MIT") and the repository public at once (OP-06, "Public from now"). Claude made it public that evening.

## Commands

Node.js 22 or newer and npm. VS Code itself runs extensions on its own Node (24 in VS Code 1.151). The window test
and `npm run screenshots` start VS Code through `@vscode/test-electron` 4.0.0, which asks for Node 24.5 or newer:
on GitHub's Node 22 `npm ci` warns about it (`EBADENGINE`), and neither of the two runs there. Whether they work on
Node 22 was not tried; Bert's PC has Node 26.

```bash
npm install                 # once
npm run compile             # tsc: src/ -> out/
npm test                    # compile + 57 unit tests in plain Node (node --test), a few seconds
npm run test:integration    # compile + 9 checks in a separate copy of VS Code
npm run package             # build/workspace-guides-<version>.vsix (makes the folder build/ first)
npm run screenshots         # docs/images/*.png: the README's pictures, from examples/workspace (a window opens)
npx markdownlint-cli2 "**/*.md"
```

- **The integration test opens a VS Code window on the screen for some seconds** and closes it. That copy of VS Code
  is downloaded once into `.vscode-test/` (about 150 MB) and has its own settings and extensions. The test copies
  `test-fixtures/workspace` to a temporary folder, uses the clipboard and puts back what was on it. Tell Bert before
  running it. Its output is full of VS Code's own messages (`[RemoteAgentHostProtocol] ... Could not list installed
  MCP servers`): noise from a fresh profile; look for the `ok` / `FAIL` lines and `all 9 checks passed`.
- **`npm run screenshots` opens a VS Code window for about half a minute** too: tell Bert before running it. It is
  the same test copy of VS Code, started with a profile of its own on a temporary copy of `examples/workspace`.
  `tools/screenshots-scenario.js` runs inside it and arranges the window (it can run commands, it cannot see the
  screen); `tools/screenshots.js` stays outside and takes the picture through the window's debugging port (it can see
  the screen, it cannot run commands). They talk through `<name>.request` and `<name>.done` files.
- `F5` (launch configuration *Run Extension*) starts a second VS Code window with the extension and a fresh copy of
  the sample guides in `build/playground` (`npm run playground`, run by the launch itself after the compile). What is
  ticked there is gone at the next `F5`. That window is long-running: ask Bert first.

## Repository Layout

| Path | What it is |
| --- | --- |
| `package.json` | The extension's manifest: commands, the Guides view, menus, the `Ctrl+R` key, settings |
| `src/extension.ts` | `activate`: commands, the tree, the serializer that brings tabs back after a restart |
| `src/guidePanel.ts` | `GuidePanels` (one tab per guide file) and `GuidePanel` (render, messages, write, watch, links) |
| `src/guideTree.ts` | `findGuides()` and the Guides view |
| `src/core/answers.ts` | The answers file: path, text format, load, save |
| `src/core/html.ts` | `prepareGuideHtml()`: the additions to the page's head; title; security policy |
| `src/core/links.ts` | `classifyLink()`: what a link in a guide points to |
| `src/core/glob.ts` | `globToRegExp()`: the include and exclude patterns, matched without looking at case |
| `media/bridge.js` | The script that runs inside the guide's page (plain JavaScript, not compiled) |
| `media/icon.svg` | The icon's drawing, the source; `npm run icon` (`tools/make-icon.js`) makes `media/icon.png` from it |
| `src/test/unit/` | Unit tests, `node:test`; `bridge.test.ts` runs `bridge.js` in a stand-in page (`node:vm`); `manifest.test.ts` checks `package.json` |
| `src/test/integration/` | `runTest.ts` starts the test VS Code; `index.ts` runs inside it |
| `test-fixtures/workspace/` | Three sample guides and a Markdown file; the tests and `F5` each work on a copy |
| `tools/playground.js` | `npm run playground`: copies the sample guides to `build/playground` for `F5` |
| `tools/release.js` | The two checks of the release workflow: tag and lock (`check`), Marketplace sign-in (`signin`) |
| `tools/screenshots.js`, `screenshots-scenario.js` | `npm run screenshots`: the README's pictures, made by program |
| `examples/workspace/` | A made-up project with three guides, two of them with answers; what the pictures show |
| `docs/images/` | The README's pictures (PNG, Git LFS); the Marketplace fetches them from GitHub |
| `docs/guides/open-points.html` | The project's open points, a guide itself; not in the package |
| `LICENSE` | The MIT licence; the packaging tool puts it into the package as `LICENSE.txt` |
| `.github/workflows/ci.yml` | What GitHub runs on every pull request: build, unit tests, Markdown check, package |
| `.github/workflows/release.yml` | What GitHub runs when a release is published: checks, package, publish to the Marketplace |
| `.vscodeignore` | What stays out of the package; it holds `package.json`, README, CHANGELOG, LICENSE, `out/`, `media/` |
| `out/`, `build/`, `.vscode-test/`, `node_modules/` | Generated, not in git |

## Conventions

- **`src/core/` never imports `vscode`.** That is what lets the unit tests run in plain Node. Logic goes there; the
  files next to it only connect it to VS Code.
- **The answers file is a contract** (`format: 1`): other people's repositories will hold these files. A change
  that an older version would misread needs a higher `format`, reading the old one, and a CHANGELOG entry. A new
  optional field that an older version can ignore (as `progress`, 0.3.0) keeps the number; an older version that
  rewrites the file drops such a field, so it may only hold what can be worked out again. A stored string is written as real
  JSON only when it is an object or array and `JSON.stringify(JSON.parse(s)) === s`; everything else stays a string,
  so the page always gets back exactly what it stored. Keys are sorted; a guide with nothing stored has no file.
- **`media/bridge.js`:** the marker `__WG_DATA__` must appear exactly once and the text `</script` never (a unit test
  checks both): the file is pasted into a `<script>` element. It must stay the first script of the page, because it
  replaces `window.localStorage` before the guide's own scripts read it. Its click listener runs in the capture
  phase on `window`: VS Code's own webview handler (bubble phase, on the document) would otherwise send a link to a
  local file to the web browser.
- **A Markdown link opens with `vscode.openWith` and the editor `vscode.markdown.preview.editor`, never with the
  command `markdown.showPreview`:** that command puts the preview in the group of the last *text editor*, or in the
  first group when there is none, so a guide in a split view got its documents in the other panel (Bert, 0.1.0). The
  heading travels as the fragment of the address; the text document then has that fragment in its `uri` too. An
  earlier preview tab of the same file with a fragment is closed first, or it would only come to the front without
  jumping. When the preview editor is missing (VS Code's Markdown extension switched off) the file opens as text,
  in the guide's group, with a message; that path is not covered by a test. The integration test checks the group
  and the fragment; that the preview really scrolls to the heading
  can only be seen by a person (Bert saw it with 0.1.1).
- **`vscode.workspace.findFiles` takes the case of a pattern literally, on Windows too:** `**/docs/guides/**` does
  not find `Docs/guides` (Bert's WeatherMonitor, 0.2.0). So `findGuides()` asks VS Code only for every HTML file and
  matches `workspaceGuides.include` / `exclude` itself with `core/glob.ts`, ignoring case. Do not hand the include
  pattern to `findFiles` again. That first search has no result limit (a limit would count the HTML files that are
  not guides) and spells the ending with character sets, `[hH][tT][mM][lL]`, so `.hTmL` is found too.
- **A menu condition on the file ending uses the pattern operator, not `==`:** `resourceExtname =~ /^\.html?$/i`
  in `package.json` (0.3.1). `==` compares letter for letter, so `Manual.HTML` got no "Open as Guide". In the JSON
  file the backslash is written twice; VS Code supports the flags `i`, `s`, `m` and `u`. No test can open a menu:
  `manifest.test.ts` takes the pattern out of the manifest and tries it on the spellings, and the menu itself is for
  a person to look at (Bert saw it with 0.3.1 on a file named `Manual.HTML`: "Yes, it shows and the button works.").
- **The Guides list's file watcher keeps its lower-case pattern** (`**/*.{html,htm}` in `guideTree.ts`). On Windows
  it reports a new `Fresh-B.HTML` and `Fresh-C.Htm` all the same (tried 2027-01-01 in the test copy of VS Code, next
  to a pattern with character sets: both saw the same four files). Not tried on Linux: that is part of OP-11.
- **The count in the Guides list comes from the page, not from the HTML source:** `bridge.js` counts
  `input[type=checkbox]` in the live page (not `disabled`, not `data-guide-skip`) and posts `progress`; the panel
  writes it as `progress` in the answers file, and the list reads it there. So a guide's count is as of the last
  time it was open, and a guide that was never opened in this version has none ("answers saved"). A script that
  ticks a box fires no event: the bridge counts again at load, after every storage write and on added elements. A
  count alone never creates an answers file. Opening a guide whose file has no count yet rewrites the file once.
- **The page gets a `<base href>`** to its folder, so relative pictures and styles load. With a base, `href="#id"`
  no longer means "this page": that is why the bridge scrolls to the target itself.
- **Storage maps are built with `Object.fromEntries` / `Object.create(null)`,** never `map[key] = value` on a plain
  object: a key named `__proto__` must stay data.
- **Writes are delayed 400 ms and flushed** on reload, on closing the tab and in `deactivate`. While a write waits, a
  change of the answers file on disk is ignored on purpose: the tab holds the newer state.
- **`webview.html` set to the same text does not reload the page.** A forced reload adds a counter comment.
- **`@types/vscode` must not be newer than `engines.vscode`** (the packaging tool refuses), and `@types/node` stays
  at 22, the Node of the oldest VS Code the extension supports.
- **`package.json` forces `minimatch` 11 on the packaging tool** (`overrides`, 2027-01-01). `@vscode/vsce` 4.1.1 asks
  for `minimatch` 10.x, which has two known faults (Dependabot alerts 1 and 2, GHSA-g3hv-75wg-m249 and
  GHSA-c859-jr93-m5j4) that are repaired only from 11.0.8 on; there is no repaired 10.x. Do not run
  `npm audit fix --force` for such a report: it goes back to vsce 3.9.1, and the release plan publishes with
  `vsce publish --oidc` (README *Releasing*). `minimatch` is what applies `.vscodeignore`, so after
  a change to it or to vsce, compare `npx vsce ls` with the package's file list in *Repository Layout*. Take the
  override out when a vsce release asks for `minimatch` 11 itself (OP-23 on the open-points page).
- **The extension has no runtime dependencies;** keep it that way unless there is a strong reason. Everything in
  `package.json` is a development tool, `minimatch` included: none of it is in the package.
- **The icon is a PNG in Git LFS** (`media/icon.png`, 256 × 256): the Marketplace refuses an SVG as icon. Change
  `media/icon.svg`, run `npm run icon`, commit both. The drawing and `tools/` stay out of the package
  (`.vscodeignore`). A clone or a CI checkout without LFS has a pointer file in its place and packages a broken icon.
- **`"private": true` in `package.json` does not stop the packaging tool:** `@vscode/vsce` 4.1.1 never reads that line
  (no mention of it in its code); it is npm's, and stops `npm publish` only. What makes it a lock against publishing
  by accident is `tools/release.js check`, which the release workflow runs before anything is published. The line
  was in until 0.3.1 and came out with 0.4.0, the first release; the check stays, for a project that puts it back.
- **The Marketplace sign-in check uses the packaging tool's own code:** `tools/release.js signin` calls
  `getOIDCCredential` from `@vscode/vsce/out/oidc`, the function behind `vsce publish --oidc`. That path is not part
  of the tool's public interface: after a vsce update, run the check once (`gh workflow run release.yml`). It cannot
  be tried outside GitHub Actions, and not before the publisher's policy exists.
- **The README's pictures are made by program, not by hand** (Bert, 2027-01-01: "Claude, by program"), so they can
  be made again for a later version. What the tool needs to get right, each found by looking at a picture:
  `--force-device-scale-factor=2` at the start, because a guide is drawn by a process of its own and comes out soft
  when the picture is enlarged afterwards; the title bar is cut off, because it says "[Extension Development
  Host]"; the side bar is widened by dragging its edge with the mouse (the command
  `workbench.action.increaseViewWidth` did nothing), then the pointer is moved away or the edge stays lit. Look at
  both pictures after every run.
- **The example project is kept out of this workspace's Guides list and out of the package** (`.vscode/settings.json`,
  `.vscodeignore`): its two answers files are in git on purpose, and a tick would change them. They were written
  with the extension's own `serializeAnswers`, so opening the guides does not rewrite them. Its guides share
  `guide.css` and `guide.js` and know nothing about the extension. The picture tool works on a copy.
- **`npm run package` makes `build/` itself** before it calls the packaging tool (0.3.1). That folder is not in git.
  Given `--out build/` without the folder, `vsce` stopped on Linux (`ENOTDIR`) and on Windows wrote the package as a
  file named `build`. It never showed on Bert's PC, where the folder had existed since the first build; the first run
  of the CI workflow found it. The workflow also checks that the package is at `build/workspace-guides-<version>.vsix`.
- **The unit tests pass on Linux** (GitHub's machine, first seen 2027-01-01). The extension itself has not run there:
  that is OP-11.
- **`npm run package` checks for the licence** (since 2027-01-01; before that it passed `--skip-license`). The
  package holds 15 files, `LICENSE.txt` among them. The copyright line in `LICENSE` is worded as in Git Info
  Extension: "Bert Berrevoets, Berrevoets Systems".
- **A picture in Git LFS shows through GitHub's raw address** now that the repository is public:
  `https://github.com/bberrevoets/workspace-guides/raw/HEAD/media/icon.png` gives the real PNG, not the pointer file
  (tried 2027-01-01). That is the address the packaging tool turns a relative picture link in the README into.
- **The sample guides store something the moment they load,** so opening one writes an answers file into
  `test-fixtures/`. The integration test copies that folder as it is, stray files included, and then starts from a
  wrong state (it waits for "opened 1 time"). Two ways in, both closed: the installed extension's Guides list in
  this workspace, by `workspaceGuides.exclude` in [.vscode/settings.json](.vscode/settings.json), which repeats the
  default folders and adds `test-fixtures`; and `F5`, which opens the copy `build/playground` and not the fixtures.
  The copy sits in `build/` on purpose: that folder is already out of git, out of the package, out of the Markdown
  check and out of the Guides list, and a folder inside the repository is trusted along with it (the extension is
  off in an untrusted folder). `tools/playground.js` empties that folder and fills it again; it never removes the
  folder itself, because Windows refuses that (`EPERM`) while a window of an earlier `F5` is open on it (Bert's
  terminal, 2027-01-01). Only "Open as Guide" on a sample file itself still writes. Before a commit
  `git status` must show nothing under `test-fixtures/` that you did not mean to change: restore
  `existing.answers.json` and delete any other `*.answers.json` there.
- Messages for the user start with `Workspace Guides:` and are plain sentences.
