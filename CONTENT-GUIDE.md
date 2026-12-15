# Content guide

All words live in `content/` and `config/`. Keep the quotes and commas as they are; `python3 tools/build.py` tells you if a file is broken.

## Page text

One file per page, such as `content/about.json`. Replace each "Talk about ..." line. Read the privacy section of `README.md` first. You can write anything you like about yourself, including nothing.

## Journal (Thoughts page)

Add a text file to `content/journal/`:

    2027-01-05-some-title.txt

First line is the title. A blank line starts a new paragraph. For a spoken version, add audio with the same name (`.mp3`, `.m4a` or `.ogg`). You can do this from your phone on github.com: Add file, Create new file, Commit. The site updates itself. Visitors cannot write entries.

## MOCK BOT

`config/mockbot.json`:

- `events`: lines for each page and situation. Add as many as you like; it cycles through them.
- `tickets`: replies on the support desk, matched by words in the message. Keep the rule marked `plain`; it answers seriously if someone writes about hurting themselves.
- `censor`: which words get blocked out, and the block symbols and colours.
- `timing`: how often it talks and sings.

## Collage

`config/collage.json` lists the pieces on each page. `x` and `y` are percentages of the page, `w` is width (in hundredths of the screen), `r` is rotation.

Types: `image` (`src`), `giant`, `vertical`, `tape`, `orbit` (`text`), `label` (`text` and `lines`).
Motion: `spin`, `jitter`, `drift`, `nudge`, `slice`.
Tone for `giant` and `tape`: `outline`, `white`, `acid`, `flare`, `ink`.
`front: true` puts a piece above the text. `phone: true` keeps it on small screens.

## Rhyme game

Difficulty, keys, timing windows, colours and wording are in `config/game.json`.

## A new page

1. Copy `content/currently.json` to `content/yourpage.json` and edit it.
2. Copy `scripts/pages/currently.js` to `scripts/pages/yourpage.js`, and change what it draws.
3. In `scripts/pages/index.js`, import it, add it to `pageRenderers`, and list its required text in `pageShapes`.
4. Copy `pages/currently.html` to `pages/yourpage.html` and set `data-page="yourpage"` and the title.
5. Add it to `config/navigation.json` with `x` and `y` for its spot on the map.
6. Optional: add `page:yourpage` lines in `config/mockbot.json`, pieces in `config/collage.json`, and a scene in `scripts/fx/backdrop.js`.
