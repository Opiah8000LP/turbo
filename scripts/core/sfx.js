// Optional sound effects. A sound plays only if its file exists in the
// manifest, so an empty sound-effects folder is silent and error-free.

import { url } from './base.js';
import { loadJSON } from './config.js';
import { has } from './assets.js';
import { prefs } from './store.js';

let sounds = new Map();

export async function initSfx() {
  const config = await loadJSON('config/sfx.json');
  if (!config) return;
  sounds = new Map(
    Object.entries(config.sounds ?? {})
      .map(([name, [file, volume]]) => [name, { path: config.folder + file, volume }])
      .filter(([, sound]) => has(sound.path)),
  );
}

export function sfx(name) {
  const sound = sounds.get(name);
  if (!sound || prefs.get('muted', false) || !prefs.get('sfx', true)) return;
  const audio = new Audio(url(sound.path));
  audio.volume = Math.min(1, sound.volume * prefs.get('sfxVolume', 0.8));
  audio.play().catch(() => {});
}
