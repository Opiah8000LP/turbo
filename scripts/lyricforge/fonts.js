// Site adapter for the one thing renderer.js needs from LyricForge's fonts.js:
// a counter that changes when a web font arrives, so text is measured again.

import { FONT_NAME_PATTERN } from './model.js';

const BUNDLED = new Set(['Figtree']);
const requested = new Set(BUNDLED);
let version = 0;

document.fonts?.addEventListener('loadingdone', () => {
  version += 1;
});

export function getFontVersion() {
  return version;
}

export function ensureFont(name, allowRemote) {
  if (!name || !FONT_NAME_PATTERN.test(name) || requested.has(name)) return;
  if (!allowRemote) return;
  requested.add(name);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@400;700;800&display=swap`;
  document.head.append(link);
}
