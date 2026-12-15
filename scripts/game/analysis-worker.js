// Finds note onsets in mono audio. Spectral flux in four bands, an adaptive
// threshold, peak picking, and a tempo estimate by autocorrelation. No random
// numbers: the same samples always give the same result.

const FRAME = 1024;
const HOP = 512;
const BAND_EDGES = [0, 160, 900, 3500, 11025]; // Hz
const BAND_WEIGHTS = [1.3, 1, 1, 0.8];

function fft(real, imaginary) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < n; start += size) {
      let wReal = 1;
      let wImaginary = 0;
      for (let k = 0; k < size / 2; k++) {
        const a = start + k;
        const b = a + size / 2;
        const tReal = real[b] * wReal - imaginary[b] * wImaginary;
        const tImaginary = real[b] * wImaginary + imaginary[b] * wReal;
        real[b] = real[a] - tReal;
        imaginary[b] = imaginary[a] - tImaginary;
        real[a] += tReal;
        imaginary[a] += tImaginary;
        const next = wReal * stepReal - wImaginary * stepImaginary;
        wImaginary = wReal * stepImaginary + wImaginary * stepReal;
        wReal = next;
      }
    }
  }
}

function analyse(samples, sampleRate) {
  const frames = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  const bins = FRAME / 2;
  const window = Float32Array.from({ length: FRAME }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));
  const bandOf = Uint8Array.from({ length: bins }, (_, bin) => {
    const hz = (bin * sampleRate) / FRAME;
    return Math.max(0, BAND_EDGES.findIndex((edge) => edge > hz) - 1);
  });
  const flux = new Float32Array(frames);
  const lowShare = new Float32Array(frames);
  const centroid = new Float32Array(frames);
  const previous = new Float32Array(bins);
  const real = new Float32Array(FRAME);
  const imaginary = new Float32Array(FRAME);

  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < FRAME; i++) {
      real[i] = samples[f * HOP + i] * window[i];
      imaginary[i] = 0;
    }
    fft(real, imaginary);
    const bands = [0, 0, 0, 0];
    let weighted = 0;
    let total = 0;
    for (let bin = 1; bin < bins; bin++) {
      const magnitude = Math.log1p(10 * Math.hypot(real[bin], imaginary[bin]));
      const rise = magnitude - previous[bin];
      previous[bin] = magnitude;
      if (rise <= 0) continue;
      bands[bandOf[bin]] += rise;
      weighted += rise * Math.log2(bin);
      total += rise;
    }
    flux[f] = bands.reduce((sum, value, i) => sum + value * BAND_WEIGHTS[i], 0);
    lowShare[f] = total ? bands[0] / total : 0;
    centroid[f] = total ? weighted / total : 0;
    if (f % 2000 === 0) self.postMessage({ progress: f / frames });
  }

  const peak = flux.reduce((most, value) => Math.max(most, value), 0) || 1;
  for (let f = 0; f < frames; f++) flux[f] /= peak;

  const rate = sampleRate / HOP;
  const reach = Math.round(rate * 0.5);
  const sums = new Float64Array(frames + 1);
  for (let f = 0; f < frames; f++) sums[f + 1] = sums[f] + flux[f];

  const onsets = [];
  for (let f = 1; f < frames - 1; f++) {
    const from = Math.max(0, f - reach);
    const to = Math.min(frames, f + reach);
    const threshold = ((sums[to] - sums[from]) / (to - from)) * 1.35 + 0.035;
    if (flux[f] < threshold) continue;
    let isPeak = true;
    for (let n = Math.max(0, f - 3); n <= Math.min(frames - 1, f + 3); n++) {
      if (flux[n] > flux[f] || (flux[n] === flux[f] && n < f)) isPeak = false;
    }
    if (!isPeak) continue;
    // A transient registers as it enters the later part of the window.
    onsets.push({ time: (f * HOP + FRAME * 0.75) / sampleRate, strength: flux[f] - threshold, centroid: centroid[f], low: lowShare[f] });
  }

  // Onsets rarely land on whole frames, so each lag also counts its neighbours.
  const correlate = (lag) => {
    let score = 0;
    for (let f = lag + 1; f < frames; f++) score += flux[f] * (flux[f - lag - 1] * 0.5 + flux[f - lag] + flux[f - lag + 1] * 0.5);
    return score / Math.max(1, frames - lag);
  };
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.round((rate * 60) / 200); lag <= Math.round((rate * 60) / 70); lag++) {
    const score = correlate(lag);
    if (score > best) {
      best = score;
      bestLag = lag;
    }
  }
  if (!bestLag) return { onsets, bpm: 0 };
  // A parabola through the peak gives the tempo between two whole lags.
  const left = correlate(bestLag - 1);
  const right = correlate(bestLag + 1);
  const bend = left - 2 * best + right;
  const exact = bestLag + (bend ? Math.max(-0.5, Math.min(0.5, (0.5 * (left - right)) / bend)) : 0);
  return { onsets, bpm: Math.round((600 * rate) / exact) / 10 };
}

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: analyse(data.samples, data.sampleRate) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
