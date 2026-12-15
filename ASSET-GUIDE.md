# Asset guide

After any change run `python3 tools/build.py` (GitHub does this for you on push).

## Songs, cover art, lyrics

Files pair up by name:

    assets/music/1.mp3
    assets/albums/1.png     (webp, avif, png, jpg, gif or svg)
    assets/lyrics/1.json    (exported from LyricForge)

`2.mp3`, `2.png`, `2.json` and so on. New songs appear by themselves. To give titles or set the order, edit `tracks` in `config/music.json`:

    { "id": "1", "title": "Song title", "artist": "Artist", "album": "Album" }

MP3 is the safe format. A format the visitor's browser cannot play is reported in the player. Only publish music you are allowed to share.

Export lyrics from LyricForge and rename the file to match the song. The format is used unchanged, including word timing, effects and background vocals. MOCK BOT and the lyric screen read the same file.

## Intro video

Save yours as `assets/video/intro.mp4` (H.264 video, AAC audio). Without it, the site goes straight in after downloading.

## Pictures

| What | Where |
| --- | --- |
| Creative work | `assets/`, any folder; put its path in `content/creations.json` under `image` |
| Screenshots | `originals/memories/`, then `python3 tools/import_images.py` |
| Cover art with metadata stripped | `python3 tools/import_images.py --art FOLDER` |
| Collage cut-outs | `assets/illustrations/` |
| Backgrounds | `assets/backgrounds/` |
| Textures | `assets/textures/` |
| Icons | `assets/icons/` (single-colour SVG; keep the file name) |
| Fonts | `assets/typography/`, declared in `styles/base.css` |

Screenshot captions go in `content/memories.json` under `captions`.

To replace a picture, keep its name, or change the path in `config/collage.json`, the page module or the stylesheet that uses it.

## Animation frames

Numbered PNGs, `00.png` upwards:

    assets/animations/mockbot/{idle,blink,talk,sing,annoyed}/   256 x 288, transparent
    assets/animations/introduction/
    assets/animations/effects/{static,burst}/

Set the frame count and speed in `config/animations.json`.

## The moving backgrounds

Each page's background is drawn live by `scripts/fx/backdrop.js`, one function per scene (`sheet`, `crt`, `photocopy`, `lens`, `tunnel`, `paper`, `blueprint`, `mosh`, `machine`). `SCENES` at the top chooses which page gets which.
