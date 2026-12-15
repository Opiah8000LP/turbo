// Decodes a track in the browser and hands the samples to the worker.

const RATE = 22050;
const cache = new Map();

export function analyseTrack(track, onProgress) {
  if (!cache.has(track.id)) {
    const job = run(track, onProgress);
    cache.set(track.id, job);
    job.catch(() => cache.delete(track.id));
  }
  return cache.get(track.id);
}

async function run(track, onProgress) {
  const address = await track.source();
  const data = await (await fetch(address)).arrayBuffer();
  // Decoding in an offline context resamples to RATE on the way.
  const context = new OfflineAudioContext(1, 1, RATE);
  const buffer = await context.decodeAudioData(data);
  const samples = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const source = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] += source[i] / buffer.numberOfChannels;
  }
  const worker = new Worker(new URL('./analysis-worker.js', import.meta.url));
  try {
    return await new Promise((resolve, reject) => {
      worker.onerror = () => reject(new Error('analysis failed'));
      worker.onmessage = ({ data: message }) => {
        if (message.error) reject(new Error(message.error));
        else if (message.result) resolve({ ...message.result, duration: buffer.duration });
        else onProgress?.(message.progress);
      };
      worker.postMessage({ samples, sampleRate: buffer.sampleRate }, [samples.buffer]);
    });
  } finally {
    worker.terminate();
  }
}
