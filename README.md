# Workspace Guides

*A Berrevoets Systems extension.*

A Visual Studio Code extension that opens the HTML guides of a project in a VS Code tab, and keeps what you tick and
fill in as a text file next to the guide, so it can go into git.

A guide here is an ordinary, standalone HTML page: a check list, a test procedure with fields for readings, a build
manual. Opened in a web browser such a page works, but its ticks stay locked inside that browser, and a link to a
Markdown file shows plain text. Workspace Guides shows the same page inside VS Code and takes care of both.

![The Guides list in the Explorer, and a guide open in a tab with its ticked steps and checked readings](docs/images/guide-in-vscode.png)

**Version 0.4.0**, in the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=BerrevoetsSystems.workspace-guides) since 2027-01-02.

## What it does

- **Shows a guide in a tab.** The page runs as it is: its own styles, scripts, pictures and fonts.
- **Keeps the answers in the project.** Everything the page stores with `localStorage` goes to a text file next to the
  guide: `check.html` gets `check.answers.json`. It is readable, it shows in a diff, and whether it goes into git is up
  to you.
- **Follows links the right way.** A link to a Markdown file opens VS Code's Markdown preview, at the heading the link
  names. A link to another guide opens that guide. Both open as a tab next to the guide, in the same editor group,
  also when the guide sits in a split view. A web address opens in your web browser. A jump inside the page just
  scrolls.
- **Lists the guides** of the workspace in the **Guides** view of the Explorer side bar, by their title, with how far
  each one is: "6 of 33 ticked", and a check mark when all its boxes are ticked.
- **Reloads by itself** when the guide file changes, and when the answers file changes outside VS Code (a `git pull`,
  another program).
- **Copying works:** a "Copy results" button that uses the clipboard goes through VS Code's clipboard.

## Using it

| You want to | Do this |
| --- | --- |
| Open a guide | Click it in the **Guides** view, or right-click any `.html` or `.htm` file (also `.HTML`) and choose **Open as Guide** |
| Pick a guide by name | `Ctrl+Shift+P`, **Workspace Guides: Open Guide...** |
| Reload the guide | `Ctrl+R` in its tab (`Cmd+R` on a Mac), or the reload button in the tab's title bar |
| Search in the guide | `Ctrl+F` in its tab |
| See the HTML of the guide | The **Open Guide Source** button in the tab's title bar |
| See the stored answers | `Ctrl+Shift+P`, **Workspace Guides: Open Answers File** |

The **Guides** view lists every HTML file under a `docs/guides` folder, however the folder is spelled: `Docs/Guides`
counts too. The setting `workspaceGuides.include` changes the pattern, `workspaceGuides.exclude` names the folders
that are skipped; upper and lower case make no difference in either.

A guide tab comes back after a restart of VS Code, scrolled to where you were.

## The answers file

![A guide with its answers file open next to it: the ticks and readings as text](docs/images/answers-file.png)

```json
{
  "format": 1,
  "guide": "check.html",
  "progress": {
    "done": 1,
    "total": 12
  },
  "storage": {
    "my-check-list": {
      "ticks": {
        "step-1": true
      }
    }
  }
}
```

- `storage` holds what the page put in `localStorage`, per key. A value that is JSON is written as JSON, so a tick is
  one line in a diff; any other value is written as the text it is.
- `progress` is the count behind the guide in the **Guides** view: how many of the page's tick boxes are ticked, and
  how many there are. The page counts them itself while it is open, so the number is as of the last time the guide
  was open in VS Code. A guide without tick boxes has no `progress`. It is a summary only: nothing reads answers
  from it.
- The file is written a moment after each change and removed when the page has nothing stored.
- **In git or not:** commit the `*.answers.json` files to share the answers, or add `*.answers.json` to `.gitignore`
  to keep them on one machine.
- You can edit the file by hand, and so can a script or an AI assistant. An open guide picks the change up.

## Moving answers out of a web browser

A guide you used in a web browser before has its answers in that browser. To take them over, once per guide:

1. In that browser, with the guide open: open the developer tools (`F12`), go to **Console** and run
   `copy(JSON.stringify(localStorage))`.
2. In VS Code, with the guide open in its tab: `Ctrl+Shift+P`, **Workspace Guides: Import Answers from a Browser
   (Clipboard)**.

Only the entries whose key is named in the guide's own source are taken; what other pages stored is left out.

## Writing a guide

Any HTML page works. To have its state kept, store it with `localStorage`, the way a page would in a browser:

```html
<label><input type="checkbox" id="step-1"> Solder the connector</label>
<script>
  const KEY = 'my-check-list';
  const state = JSON.parse(localStorage.getItem(KEY) || '{"ticks":{}}');
  const box = document.getElementById('step-1');
  box.checked = !!state.ticks['step-1'];
  box.addEventListener('change', () => {
    state.ticks['step-1'] = box.checked;
    localStorage.setItem(KEY, JSON.stringify(state));
  });
</script>
```

Such a page also still works in a web browser; there it stores in the browser, as before.

**What is counted.** Every tick box of the page (`<input type="checkbox">`) is a step for the count in the Guides
view, ticked or not, also when it is hidden or folded away. A box that is not a step, such as a "dark colours"
switch, stays out of the count with the attribute `data-guide-skip`; a `disabled` box is left out too.

## Limits

- **Trusted workspaces only.** A guide's scripts run when it is shown, so the extension is off in a workspace you have
  not trusted.
- **Only `localStorage` is kept.** `sessionStorage`, cookies and IndexedDB are not.
- **No dialog boxes.** `alert()`, `confirm()` and `prompt()` do nothing in a VS Code tab. Use something on the page
  itself.
- **A jump inside the page does not set `:target`,** so CSS that styles the target of a link does not apply.
- **Local folders only:** no remote or browser-only (virtual) workspaces yet.
- A guide may load its own files, files from the workspace, and anything over `https`.

## Installing

From the Visual Studio Marketplace: in VS Code open the **Extensions** view, search for **Workspace Guides** (by
Berrevoets Systems) and choose **Install**. Or from a terminal:

```sh
code --install-extension BerrevoetsSystems.workspace-guides
```

From this repository, as one file, `workspace-guides-<version>.vsix`:

```sh
npm install
npm run package
code --install-extension build/workspace-guides-0.4.0.vsix
```

Or in VS Code: the **Extensions** view, the `...` menu, **Install from VSIX...**. Reload the window afterwards.

## Developing

Needs Node.js 22 or newer. The window test and the pictures need 24.5 or newer: the launcher of the test copy of VS
Code asks for it.

```sh
npm install              # once
npm run compile          # TypeScript to out/
npm test                 # unit tests, plain Node, a few seconds
npm run test:integration # the extension in a separate copy of VS Code (a window opens for some seconds)
npm run package          # build/workspace-guides-<version>.vsix
npm run icon             # media/icon.png from media/icon.svg, after a change to the drawing
npm run playground       # build/playground: a fresh copy of the sample guides (F5 runs this itself)
npm run screenshots      # docs/images: the pictures of this README, from the example project (a window opens)
```

`F5` in VS Code starts a second VS Code window with the extension loaded and the sample guides open. That window
works on a fresh copy of `test-fixtures/workspace`, made in `build/playground` at every start: tick and try what you
like, the sample guides in git stay as they are, and the next `F5` starts clean again.

The integration test downloads its own copy of VS Code into `.vscode-test/` the first time (about 150 MB). It uses
the clipboard for a moment and puts back what was on it.

### How it is built

| Part | What it does |
| --- | --- |
| `src/extension.ts` | Commands, the Guides view, bringing tabs back after a restart |
| `src/guidePanel.ts` | One guide in one tab: shows the page, writes the answers file, follows links, watches files |
| `src/guideTree.ts` | Finds the guides and lists them |
| `src/core/` | The parts without VS Code in them: the answers file, the page preparation, links, glob patterns |
| `media/bridge.js` | Runs inside the guide's page: the stand-in for `localStorage`, the clipboard, the link clicks, the count |
| `media/icon.svg`, `icon.png` | The icon: the steps of a guide as solder points on a copper trace, two of them done |

## Open points

Everything that is not finished, not tried or not decided is on one page:
[docs/guides/open-points.html](docs/guides/open-points.html). It is a guide itself: open it from the **Guides** view
of this repository, tick what is settled and fill in an answer where a point asks for one.

## An example to try

[examples/workspace](examples/workspace) is a small made-up project with three guides: one half done, one finished
and one not started. Open that folder in VS Code and look at the **Guides** view. The two pictures in this README
show it; `npm run screenshots` makes them again (a window of the test copy of VS Code opens for half a minute).

## Releasing

A release published on GitHub puts that version in the Visual Studio Marketplace
([release.yml](.github/workflows/release.yml)):

1. In a pull request: raise `version` in `package.json` and write the `CHANGELOG.md` entry.
2. On GitHub, make a release on `main` with the tag `v` + that version, for example `v0.4.0`.
3. The workflow checks that the tag fits `package.json`, runs the unit tests, makes the package, attaches it to the
   release and publishes it. A tag that does not fit stops it before anything is published.

No stored token is involved. The Marketplace trusts this repository and that workflow file through a *Trusted
Publishing* policy of the publisher, made once on <https://marketplace.visualstudio.com/manage> (repository owner
`bberrevoets`, repository `workspace-guides`, workflow `release.yml`, no environment). Started by hand on GitHub
(**Actions**, **Release**, **Run workflow**), the workflow only checks that sign-in and publishes nothing.

A stored token (a personal access token) is no way around this. Publishing needs the kind of token that counts for
"all accessible organizations", which Microsoft calls a global token, and its
[publishing page](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) says that those
are retired on 27 January 2027; the Azure DevOps blog adds that they stop working after that date. Read on
2027-01-01, in the page's version of 2026-12-15. The date has moved once, from 1 December 2026.

### How the first release was prepared

- **Publisher:** `BerrevoetsSystems`, the same Marketplace publisher as Bert's Visual Studio extension Git Info
  Extension (one publisher holds extensions for Visual Studio and for VS Code).
- **Names:** the Marketplace wants an extension's short name (`workspace-guides`) and its display name ("Workspace
  Guides") each to be unique. Both were free on 2027-01-01 and again on 2027-01-02: no extension of any publisher had
  either.
- **Licence and repository:** MIT, and public, both since 2027-01-01.
- **The policy:** Bert made the Trusted Publishing policy on 2027-01-02. The sign-in check of the release workflow
  was green right after: the Marketplace accepts this repository and workflow.
- **The lock:** `"private": true` stayed in `package.json` until version 0.4.0. The packaging tool does not look at
  that line, so the release workflow does: while it is there, nothing is published.
- **The release:** made on 2027-01-02 as the GitHub release `v0.4.0`; the Marketplace listed it a few minutes later.
- **The number:** 0.4.0 (Bert, 2027-01-01). Microsoft advises an even middle number for a normal release and an odd
  one for a pre-release; the versions before it, 0.1.0 to 0.3.1, were only installed from a file.

## Conventions

- **Branching:** GitHub Flow. `main` is protected and accepts changes only through pull requests.
- **Checks:** GitHub builds and tests every pull request on Linux and on Windows ([ci.yml](.github/workflows/ci.yml)):
  the unit tests, the Markdown check and the package. Both must be green before a pull request can merge.
- **Markdown:** linted with `markdownlint-cli2`, 180 character limit.

  ```sh
  npx markdownlint-cli2 "**/*.md"
  ```

- **Binaries:** tracked with Git LFS; the covered types and any deliberate exceptions are listed in
  [AGENTS.md](AGENTS.md). Run `git lfs install` once per machine before cloning; in a clone made without it, run
  `git lfs install` and then `git lfs pull` to download the files.
- **Agent instructions:** in [AGENTS.md](AGENTS.md), read by Claude Code, Codex and any other coding agent.
  `CLAUDE.md` only imports it, so edit `AGENTS.md`.

## Licence

[MIT](LICENSE): use it, copy it and change it as you like, as long as the copyright notice stays with it.

## Author

Bert Berrevoets — Berrevoets Systems — <bert@berrevoets.net>

Repository: <https://github.com/bberrevoets/workspace-guides>
