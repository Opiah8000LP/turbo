// The full lyric view: LyricForge's renderer drawing onto a canvas, driven by
// the shared clock.

import { onFrame, transport } from '../core/clock.js';
import { on } from '../core/bus.js';
import { h } from '../core/dom.js';
import { isStill } from '../core/perf.js';
import { LyricRenderer } from '../lyricforge/renderer.js';
import { ensureFont } from '../lyricforge/fonts.js';
import { library } from '../music/library.js';
import { lyricsFor } from './engine.js';

export function lyricScreen({ allowRemoteFonts }) {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const message = h('p', { class: 'screen-message' });
  const spoken = h('p', { class: 'visually-hidden' });
  const node = h('div', { class: 'lyric-screen' }, canvas, message, spoken);
  const context = canvas.getContext('2d');
  const renderer = new LyricRenderer();
  let lyrics = null;
  let project = null;
  let lastTime = 0;
  let drawn = '';

  async function change() {
    const track = transport.track;
    const result = await lyricsFor(track);
    if (track !== transport.track) return;
    lyrics = result.error ? null : result;
    renderer.reset();
    drawn = '';
    context.clearRect(0, 0, canvas.width, canvas.height);
    node.classList.toggle('silent', !lyrics);
    message.textContent = lyrics ? '' : !track ? library.text.nothing : result.error === 'broken' ? library.text.lyricsBroken : library.text.noLyrics;
    spoken.textContent = '';
    if (!lyrics) return;
    project = lyrics.project;
    ensureFont(project.style.font, allowRemoteFonts);
    for (const line of project.lines) for (const word of line.words) if (word.font) ensureFont(word.font, allowRemoteFonts);
  }

  const resize = new ResizeObserver(() => {
    const density = Math.min(window.devicePixelRatio || 1, isStill() ? 1 : 1.75);
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
    drawn = '';
  });
  resize.observe(canvas);

  const stopTrack = on('transport:track', change);
  const stopFrame = onFrame((time, delta) => {
    if (!lyrics || !canvas.width) return;
    const key = `${time.toFixed(3)}:${canvas.width}:${canvas.height}`;
    if (!transport.playing && key === drawn) return;
    drawn = key;
    const jumped = time < lastTime - 0.05 || time - lastTime > 1.2;
    lastTime = time;
    // Still mode keeps the timing and colour fill but drops the word effects.
    const shown = isStill() ? stillVersion(project) : project;
    renderer.render(context, shown, canvas.width, canvas.height, time, delta, jumped || isStill(), {});
    const line = lyrics.lineAt(time)?.text ?? '';
    if (spoken.textContent !== line) spoken.textContent = line;
  });
  change();

  return {
    node,
    destroy() {
      stopTrack();
      stopFrame();
      resize.disconnect();
    },
  };
}

const stills = new WeakMap();

function stillVersion(project) {
  if (!stills.has(project)) {
    const copy = structuredClone(project);
    Object.assign(copy.style, { lift: 0, glow: 0, blurInactive: false });
    copy.background.speed = 0;
    for (const line of copy.lines) for (const word of line.words) word.effects = ['sweep'];
    stills.set(project, copy);
  }
  return stills.get(project);
}
