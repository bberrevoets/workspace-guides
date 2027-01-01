# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Attributors

- Bert Berrevoets (<bert@berrevoets.net>) — Berrevoets Systems
- Claude (Anthropic), co-author: Claude Fable 5.2

## [Unreleased]

### Added

Author: *Claude*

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
