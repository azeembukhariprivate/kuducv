# KUDUCV

A CV (resume) maker in the browser, saved as PDF. A free web app; nothing leaves the device.
Part of the KUDU family of free, open-source (MIT) apps by Azeem Bukhari.

## Working with Azeem (the owner)

- **Branches:** work on `main` and push to `main`. Ask before creating any other branch.
- **New features:** first say what you understood, and ask your doubts and suggestions, one question at a time.
  Only start building when Azeem says "build".
- **Look:** keep the app's current look (the KUDU apps' calm style, light and dark following the device, the blue
  accent; the CV's page is always paper-white in the person's own colour). No redesigns unless asked.
- **Credit:** About says "Made by Azeem, with Claude and ♥" (the heart in the accent colour). Keep it.
- **Commits:** author `Azeem Bukhari <12558389+azeembukhariprivate@users.noreply.github.com>`. Clear messages that say
  what changed and why. Don't put AI model names or versions in commits, code or docs.
- **Words:** the app's text, README and notes use plain everyday words, not technical jargon.
- **Before pushing:** run the tests locally, and re-read the diff. After pushing, watch the GitHub Actions
  build until it's green; fix failures, never skip or disable a test to get green.

## Rules

- Nothing is sent anywhere and nothing is loaded from other sites (a test checks; the page carries its own
  Content-Security-Policy, the same as `tools/serve.mjs` sends, less `frame-ancestors`).
- The page is built from text nodes only (`el`), never HTML made from what people type. Links on the page come only
  from `linkFor` (web pages and email, nothing that could run).

## How the app is built

- Plain JavaScript modules in `src/`, no build step, no code from other makers. One page (`index.html`, its styles
  inside it, with print styles that show only `#sheet`; `<style id="pageSize">` sets A4 or Letter with 12 mm at the top
  and bottom of every page, so the sheet's own top and bottom padding is dropped when printing).
- `src/model.js`: plain data, tested without a browser: `SECTIONS` (the usual sections and what their boxes are
  called; kinds text, entries and list), `textBlocks` (paragraphs, and points from lines starting with -),
  `listItems` (one a line or commas; "English: fluent"), `linkFor`/`linkShown`, `cvText` (the plain-text copy),
  `cleanCv` (every field checked, also on each change), `exampleCv`, `pagesFor`, `moved`, and `Shelf` (localStorage
  `kuducv-v1`; `copy` for another job; `backup`/`restore`, which adds to the CVs already there).
- `src/main.js`: the list, the form (typing changes the CV and the page, not the form; moving, adding and removing
  redraw it), the page (`drawSheet`: Classic, Modern with `.side` and `.main` columns, Simple), `showPages` (about how
  many pages, red lines where each starts), `fitSheet`. Saving as PDF is `window.print()` with the page's title set to
  `fileTitle` meanwhile. Small screens show one of CVs / Edit / See the page (`body[data-view]`). `?test` adds
  `window.kuducv`.
- Works offline: `sw.js` lists the files (`node tools/list_files.mjs`). Its `VERSION` must match `package.json` and
  `src/main.js` (a test checks).
- Icons: `docs/logo.svg`, made into `assets/icons` by `node tools/make_icons.mjs`.

```
npm test               # the CV's data and the files
npm run test:browser   # the real app in Chromium, printed to real PDFs; screenshots in screenshots/
npm run serve          # http://localhost:8080/
```

## Releasing

1. Raise `version` in `package.json`, `VERSION` in `sw.js` and in `src/main.js`.
2. Run `node tools/list_files.mjs` if files were added or removed.
3. Commit and push to `main`. GitHub Actions (`.github/workflows/build.yml`) tests it and puts it online at
   https://azeembukhariprivate.github.io/kuducv/ (GitHub Pages).
