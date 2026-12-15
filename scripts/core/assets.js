// The file manifest (written by tools/build.py) and the download-everything
// step. Downloads are kept in the Cache API, keyed by content hash, so a return
// visit only fetches what changed.

import { url } from './base.js';
import { loadJSON } from './config.js';
import { CACHE_NAME } from './store.js';

let files = new Map();
const objectUrls = new Map();

export async function loadManifest() {
  const manifest = await loadJSON('config/manifest.json');
  files = new Map((manifest?.files ?? []).map((file) => [file.path, file]));
  return files.size > 0;
}

export const has = (path) => files.has(path);

export function list(folder) {
  return [...files.keys()]
    .filter((path) => path.startsWith(folder) && !path.slice(folder.length).includes('/'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

const keyFor = (file) => `${url(file.path)}?v=${file.hash}`;

async function openCache() {
  try {
    return 'caches' in window ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null;
  }
}

export async function downloadAll({ skipFolders = [], onProgress, signal }) {
  const queue = [...files.values()].filter((file) => !skipFolders.some((folder) => file.path.startsWith(folder)));
  const state = { done: 0, total: queue.length, loaded: 0, size: queue.reduce((sum, file) => sum + file.size, 0), failed: [] };
  const cache = await openCache();
  if (cache) {
    const wanted = new Set([...files.values()].map(keyFor));
    for (const request of await cache.keys()) if (!wanted.has(request.url)) await cache.delete(request);
  }
  onProgress(state);

  const fetchOne = async (file) => {
    let counted = 0;
    try {
      if (cache && (await cache.match(keyFor(file)))) return;
      const response = await fetch(url(file.path), { signal });
      if (!response.ok) throw new Error(String(response.status));
      const chunks = [];
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        const step = Math.min(value.length, file.size - counted);
        counted += step;
        state.loaded += step;
        onProgress(state);
      }
      const type = response.headers.get('content-type') ?? '';
      await cache?.put(keyFor(file), new Response(new Blob(chunks, { type }), { headers: { 'content-type': type } })).catch(() => {});
    } catch (error) {
      if (signal?.aborted) return;
      console.warn(`Could not download ${file.path}: ${error.message}`);
      state.failed.push(file.path);
    } finally {
      state.loaded += file.size - counted;
      state.done += 1;
      onProgress(state);
    }
  };

  const worker = async () => {
    while (queue.length && !signal?.aborted) await fetchOne(queue.shift());
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return state;
}

// A playable address for a media file: the downloaded copy when there is one.
export async function mediaUrl(path) {
  if (objectUrls.has(path)) return objectUrls.get(path);
  const file = files.get(path);
  const cache = file && (await openCache());
  const hit = cache && (await cache.match(keyFor(file)));
  if (!hit) return url(path);
  const local = URL.createObjectURL(await hit.blob());
  objectUrls.set(path, local);
  return local;
}
