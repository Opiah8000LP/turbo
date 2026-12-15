// Calm mode (the visitor's reduced-motion preference) and lite mode (switched
// on by them, or automatically when frames keep arriving late).

import { onFrame } from './clock.js';
import { emit } from './bus.js';
import { prefs } from './store.js';
import { sfx } from './sfx.js';
import { h } from './dom.js';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const SLOW_FRAME = 1 / 30;
let text = {};
let stop = null;
let quietUntil = 0;

export const isLite = () => prefs.get('lite', false);
export const isStill = () => isLite() || motion.matches;

function apply() {
  document.documentElement.toggleAttribute('data-lite', isLite());
  document.documentElement.toggleAttribute('data-still', isStill());
  emit('motion:change', { still: isStill() });
}

export function setLite(on) {
  prefs.set('lite', on);
  apply();
  if (on) stop?.();
  else watch();
}

export function settle(milliseconds = 2500) {
  quietUntil = performance.now() + milliseconds;
}

function watch() {
  stop?.();
  if (isLite() || prefs.get('keepEffects', false)) return;
  let frames = 0;
  let slow = 0;
  settle(4000);
  stop = onFrame((time, delta, now) => {
    if (document.hidden || now < quietUntil) {
      frames = 0;
      slow = 0;
      return;
    }
    frames += 1;
    if (delta > SLOW_FRAME) slow += 1;
    if (frames < 150) return;
    if (slow / frames > 0.45) {
      setLite(true);
      warn();
    }
    frames = 0;
    slow = 0;
  });
}

function warn() {
  emit('perf:lite');
  sfx('warning');
  const box = h('div', { class: 'perf-warning', role: 'alertdialog', 'aria-label': text.warning });
  box.append(
    h('p', { text: text.warning }),
    h('button', { type: 'button', text: text.dismiss, onclick: () => box.remove() }),
    h('button', {
      type: 'button',
      text: text.undo,
      onclick: () => {
        prefs.set('keepEffects', true);
        setLite(false);
        box.remove();
      },
    }),
  );
  document.body.append(box);
}

export function initPerformance(messages) {
  text = messages;
  motion.addEventListener('change', apply);
  document.addEventListener('visibilitychange', () => settle());
  apply();
  watch();
}
