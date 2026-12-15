// The song list: files found in assets/music, matched by name with artwork and
// lyrics, plus MP3s the visitor adds from their own device.

import { url } from '../core/base.js';
import { loadJSON } from '../core/config.js';
import * as assets from '../core/assets.js';
import { emit } from '../core/bus.js';
import { prefs, uploads } from '../core/store.js';
import { fill } from '../core/dom.js';

export const library = { tracks: [], config: null, text: {} };

const stem = (path) => path.split('/').pop().replace(/\.[^.]+$/, '');
const extension = (path) => path.split('.').pop().toLowerCase();

async function exists(path) {
  try {
    return (await fetch(url(path), { method: 'HEAD' })).ok;
  } catch {
    return false;
  }
}

async function firstExisting(base, extensions, hasManifest) {
  for (const ext of extensions) {
    const path = `${base}.${ext}`;
    if (hasManifest ? assets.has(path) : await exists(path)) return path;
  }
  return null;
}

async function discover(config, hasManifest) {
  const listed = (config.tracks ?? []).filter((track) => track.id);
  const files = new Map();
  if (hasManifest) {
    for (const path of assets.list('assets/music/')) {
      if (extension(path) in config.formats && !files.has(stem(path))) files.set(stem(path), path);
    }
  } else {
    for (const track of listed) {
      const path = await firstExisting(`assets/music/${track.id}`, Object.keys(config.formats), false);
      if (path) files.set(String(track.id), path);
    }
  }
  const named = listed.map((track) => String(track.id)).filter((id) => files.has(id));
  const rest = config.autoAdd === false ? [] : [...files.keys()].filter((id) => !named.includes(id));

  const probe = new Audio();
  return Promise.all(
    [...named, ...rest].map(async (id) => {
      const meta = listed.find((track) => String(track.id) === id) ?? {};
      const path = files.get(id);
      const art = await firstExisting(`assets/albums/${id}`, config.artFormats, hasManifest);
      const lyrics = await firstExisting(`assets/lyrics/${id}`, ['json'], hasManifest);
      const ext = extension(path);
      return {
        id: `site:${id}`,
        title: meta.title || id,
        artist: meta.artist || library.text.unknownArtist,
        album: meta.album || '',
        art: url(art ?? config.defaultArt),
        lyricsPath: lyrics,
        upload: false,
        ext,
        playable: probe.canPlayType(config.formats[ext]) !== '',
        source: () => assets.mediaUrl(path),
      };
    }),
  );
}

function uploadTrack(record, kept) {
  let address = null;
  return {
    id: record.id,
    title: record.name.replace(/\.mp3$/i, ''),
    artist: kept ? library.text.kept : library.text.temporary,
    album: '',
    art: url(library.config.defaultArt),
    lyricsPath: null,
    upload: true,
    kept,
    ext: 'mp3',
    playable: true,
    source: () => (address ??= URL.createObjectURL(record.blob)),
    release: () => address && URL.revokeObjectURL(address),
  };
}

export async function initLibrary(hasManifest) {
  const config = await loadJSON('config/music.json');
  library.config = config ?? { formats: { mp3: 'audio/mpeg' }, artFormats: ['png', 'webp', 'jpg'], defaultArt: 'assets/albums/_default.webp', tracks: [] };
  library.text = library.config.text ?? {};
  library.tracks = await discover(library.config, hasManifest);
  if ('indexedDB' in window) {
    const stored = await uploads.all().catch(() => []);
    library.tracks.push(...stored.map((record) => uploadTrack(record, true)));
  }
  emit('library:change');
}

// MP3 only, checked by name and by the first bytes of the file.
async function isMp3(file) {
  if (!/\.mp3$/i.test(file.name)) return false;
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  const tagged = head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33;
  const frame = head[0] === 0xff && (head[1] & 0xe0) === 0xe0;
  return tagged || frame;
}

export async function addUploads(fileList) {
  const added = [];
  const rejected = [];
  const keep = prefs.get('keepUploads', false);
  for (const file of fileList) {
    if (!(await isMp3(file))) {
      rejected.push(fill(library.text.notMp3, { name: file.name }));
      continue;
    }
    const record = { id: `upload:${file.name}:${file.size}`, name: file.name, blob: file };
    let track = library.tracks.find((item) => item.id === record.id);
    if (!track) {
      const stored = keep && (await uploads.put(record).then(() => true, () => false));
      track = uploadTrack(record, stored);
      library.tracks.push(track);
    }
    added.push(track);
  }
  if (added.length) emit('library:change');
  return { added, rejected };
}

export async function setKeepUploads(keep) {
  prefs.set('keepUploads', keep);
  if (!keep) {
    await uploads.clear().catch(() => {});
    for (const track of library.tracks.filter((item) => item.upload)) {
      track.kept = false;
      track.artist = library.text.temporary;
    }
    emit('library:change');
  }
}

export function removeTrack(id) {
  const track = library.tracks.find((item) => item.id === id);
  if (!track) return;
  if (track.upload) {
    track.release();
    uploads.remove(id).catch(() => {});
  }
  library.tracks.splice(library.tracks.indexOf(track), 1);
  emit('library:change');
}

export function moveTrack(id, step) {
  const from = library.tracks.findIndex((item) => item.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= library.tracks.length) return;
  library.tracks.splice(to, 0, ...library.tracks.splice(from, 1));
  emit('library:change');
}
