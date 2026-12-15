# RDweeb

A static, multi-page personal site. Plain HTML, CSS and JavaScript modules: no framework, no server, no install step. Everything you will want to change is a file in `assets/`, `content/` or `config/`.

## Run it on your computer

Opening `index.html` by double-clicking will not work, because browsers block modules and JSON from `file://`. In this folder:

    python3 tools/build.py
    python3 -m http.server 8000

Then open http://localhost:8000. Run `tools/build.py` again whenever you add, rename or change a file. It rewrites `config/manifest.json`, which is how the site knows what exists, and it reports broken JSON and images that still carry metadata.

## Put it on GitHub Pages

1. Make a repository and push this folder to its `main` branch.
2. In the repository: Settings, Pages, Build and deployment, Source: **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` builds and publishes on every push. The address is shown on the Actions run and in Settings, Pages.

All paths are relative, so it works at `name.github.io` and at `name.github.io/repository`.

GitHub limits a file to 100 MB and a Pages site to 1 GB. Keep `intro.mp4` small, because every visitor downloads it before getting in.

## Before you publish: privacy

- Never put your full name, address, location, phone, school, workplace, schedule or private chats in any file. The whole repository can be public.
- Your Git commits show a name and email. In GitHub, Settings, Emails, turn on "Keep my email addresses private", then use the no-reply address: `git config user.email "ID+username@users.noreply.github.com"`.
- Your repository address and Pages address show your GitHub username. Use an account whose name says nothing about you.
- Screenshots go in `originals/memories/` (never committed), then `python3 tools/import_images.py`. It strips metadata and renames them. **Look at every picture** for names, tabs, notifications and faces; no script can do that.
- Music and video files can carry tags and cover art with names in them. Clear them before adding.
- `allowRemoteLyricFonts` in `config/site.json` lets lyric files load fonts from Google Fonts, which shows Google the visitor's IP address. Set it to `false` to stop that.

## Visitor counter

1. Make a free account at goatcounter.com and pick a code.
2. Put the code in `config/site.json` under `goatcounter.code`.
3. In GoatCounter's settings, allow adding visitor counts on your website, or the number cannot be read.

Without a code the counter says it is not plugged in and nothing is sent. Visitors with Do Not Track or Global Privacy Control are not counted.

## Public links

Fill `links` in `config/site.json`. Entries with an empty `url` are hidden.

## Adding things

Songs, art, lyrics, animation frames, icons, backgrounds and sounds: see `ASSET-GUIDE.md` and `AUDIO-SFX.txt`.
Writing, journal entries, MOCK BOT lines, the collage and new pages: see `CONTENT-GUIDE.md`.

## Layout

    config/     settings, navigation, game, MOCK BOT, sounds, collage
    content/    the words on each page, plus journal/
    assets/     pictures, sound, video, fonts
    scripts/    core, fx, music, lyrics, mockbot, game, pages
    styles/     chaos.css is the loud layer on top of the page styles
    tools/      build, image import, art generator

## Performance and accessibility

The click-to-enter screen downloads the site first and shows real progress; full-size memory screenshots load only when opened. If a device keeps dropping frames, the site switches to lite mode (no moving background, collage or effects) and says so. Visitors can also switch it on under System, mute everything there, and erase everything saved on their device. Reduced-motion settings hold all animation still.

Keys: 1 to 9 jump to pages, M opens the map, Space or K play/pause, J and L skip ten seconds, N and P change song.

## Known limits

- The rhyme game estimates notes from the audio, so some songs chart better than others.
- MOCK BOT follows scripts. It is not an AI.
- Lyric fonts and background images uploaded inside LyricForge do not travel in its JSON, so they do not appear here.
- It was tested in Chromium at desktop and phone sizes, not on real phones, Safari or Firefox. Try those before you share it.

## Credits

Lyric renderer from LyricForge (`scripts/lyricforge/`, MIT). Font licences are beside the fonts in `assets/typography/`. `tools/make_art.py` generated the placeholder art; running it again overwrites those files, so save your own art under new names or do not run it.
