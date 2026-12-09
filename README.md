# KUDUCV

Make your CV (resume) in your web browser: see it as a page while you type, pick one of three looks and your colour,
and save it as PDF. Free, and nothing leaves your device.

**[▶ Open KUDUCV](https://azeembukhariprivate.github.io/kuducv/)**: nothing to download or install, on a computer or
a phone.

![KUDUCV with a CV being written and the page beside it](docs/screenshot-1.png)

## What it does

- **The page beside the form,** exactly as it will be saved, on A4 or Letter paper, with a line where a second page
  would start.
- **Three looks:** Classic, Modern (a coloured column with your contact details, skills and languages) and Simple.
  Your own colour, plain letters or letters with tails, and the text size.
- **Sections you can move, hide and add:** about me, work, education, skills, languages, projects, certificates,
  volunteering, awards, interests, references, and your own. Empty ones aren't shown.
- **Points made easy:** a line starting with `-` becomes a point. In Skills and Languages, `English: fluent` adds a
  level.
- **A photo if you like,** cut square from the middle, and easy to leave off where employers don't expect one.
- **Save as PDF or print** through your browser's own print window, so every language's letters come out right. The
  PDF is named after you, such as “Asha Menon CV.pdf”, and its links work.
- **Plain text** to save or copy, for pasting into job sites' boxes.
- **One CV for each kind of job:** make a copy, then change what matters.
- **Backup** all your CVs in one file and put them back on another computer.

## Private by design

Everything happens in your browser. Your CVs are never sent anywhere, and the page loads nothing from other sites.
Once opened, it also works without the internet.

Your CVs are kept in this browser only, so make a backup now and then.

To keep it like an app: in Chrome or Edge, click **Install** in the address bar; on a phone, **Add to Home screen**.

## Build it yourself

KUDUCV is plain JavaScript with no build step and nothing from other makers. With [Node.js](https://nodejs.org) 22:

```
npm test               # the CV's data and the files
npm run serve          # http://localhost:8080/
npm install --no-save playwright && npx playwright install chromium
npm run test:browser   # the real app in Chromium; screenshots in screenshots/
```

Part of the [KUDU family](https://azeembukhariprivate.github.io/kudu/) of free, open-source apps by Azeem Bukhari.
Made by Azeem, with Claude and ♥. MIT licence. The names and logos aren't part of the licence: a changed copy needs a name and logo of its own. See [TRADEMARKS.md](TRADEMARKS.md).
