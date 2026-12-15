// One "how hard is it hitting" value for every effect. While a song plays it
// follows the low end of the audio; in silence it ticks at a fixed 168 BPM.

import { transport, onFrame } from '../core/clock.js';
import { on } from '../core/bus.js';
import { isStill } from '../core/perf.js';

export const pulse = { level: 0, hit: 0, count: 0 };

let analyser = null;
let bins = null;
let floor = 0;
let lastHit = 0;

// Routing the player through Web Audio is only safe once the context is really
// running; otherwise the song would go silent.
async function listen() {
  if (analyser || !window.AudioContext) return;
  const context = new AudioContext();
  await context.resume().catch(() => {});
  if (context.state !== 'running' || analyser) return context.close();
  const source = context.createMediaElementSource(transport.audio);
  analyser = context.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.55;
  bins = new Uint8Array(analyser.frequencyBinCount);
  source.connect(analyser);
  analyser.connect(context.destination);
  on('transport:play', () => context.resume());
}

export function initPulse() {
  on('transport:play', listen);
  const root = document.documentElement;
  let shown = -1;
  onFrame((time, delta, now) => {
    let beat = false;
    if (analyser && transport.playing) {
      analyser.getByteFrequencyData(bins);
      const low = (bins[1] + bins[2] + bins[3] + bins[4]) / 1020;
      floor += (low - floor) * 0.08;
      beat = low - floor > 0.07 && now - lastHit > 170;
      pulse.level = low;
    } else {
      beat = now - lastHit > 60000 / 168 * 4;
      pulse.level = 0;
    }
    if (beat) {
      lastHit = now;
      pulse.count += 1;
    }
    pulse.hit = isStill() ? 0 : Math.max(0, 1 - (now - lastHit) / 220);
    const value = transport.playing ? Math.round(pulse.hit * 10) / 10 : 0;
    if (value !== shown) root.style.setProperty('--hit', (shown = value));
  });
}
