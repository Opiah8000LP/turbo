// The only audio element and the only animation loop on the site. The player,
// lyric screen, MOCK BOT and rhyme game all read time from here.
// Based on the Player class in LyricForge's player.js.

import { emit } from './bus.js';

class Transport {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.track = null;
    this.locked = false; // the rhyme game owns playback while true
    this.anchorMedia = 0;
    this.anchorClock = 0;
    this.stalled = false;
    this.loadId = 0;

    const relay = (type, name, before) =>
      this.audio.addEventListener(type, () => {
        before?.();
        emit(name, { track: this.track });
      });
    const anchor = () => this.anchor();
    relay('playing', 'transport:play', () => {
      this.stalled = false;
      this.anchor();
    });
    relay('pause', 'transport:pause', anchor);
    relay('seeked', 'transport:seek', anchor);
    relay('ended', 'transport:ended');
    relay('durationchange', 'transport:duration');
    this.audio.addEventListener('waiting', () => {
      this.stalled = true;
      this.anchor();
    });
    this.audio.addEventListener('ratechange', anchor);
    this.audio.addEventListener('error', () => {
      if (this.track && this.audio.getAttribute('src')) emit('transport:error', { track: this.track });
    });
  }

  get playing() {
    return !this.audio.paused && !this.audio.ended;
  }

  get duration() {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  // currentTime only updates every few milliseconds in some browsers, so it is
  // interpolated and re-anchored whenever the two disagree.
  get time() {
    const actual = this.audio.currentTime;
    if (!this.playing || this.stalled || this.audio.seeking) return actual;
    const estimate = this.anchorMedia + ((performance.now() - this.anchorClock) / 1000) * this.audio.playbackRate;
    if (Math.abs(estimate - actual) > 0.05) {
      this.anchor();
      return actual;
    }
    return estimate;
  }

  anchor() {
    this.anchorMedia = this.audio.currentTime;
    this.anchorClock = performance.now();
  }

  // `track.source` is a function returning (a promise of) a playable address.
  async load(track) {
    const id = ++this.loadId;
    this.audio.pause();
    this.track = track;
    const source = track ? await track.source() : null;
    if (id !== this.loadId) return false;
    if (source) this.audio.src = source;
    else this.audio.removeAttribute('src');
    this.audio.load();
    emit('transport:track', { track });
    return true;
  }

  async play() {
    if (!this.track) return false;
    try {
      await this.audio.play();
      return true;
    } catch (error) {
      if (error.name !== 'AbortError') emit('transport:blocked', { track: this.track });
      return false;
    }
  }

  pause() {
    this.audio.pause();
  }

  seek(seconds) {
    if (!this.track) return;
    this.audio.currentTime = Math.max(0, Math.min(this.duration || seconds, seconds));
    this.anchor();
  }
}

export const transport = new Transport();

const subscribers = new Set();
let last = performance.now();
let running = false;

function frame(now) {
  if (!subscribers.size) {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
  const delta = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = transport.time;
  for (const subscriber of subscribers) subscriber(time, delta, now);
}

export function onFrame(subscriber) {
  subscribers.add(subscriber);
  if (!running) {
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  return () => subscribers.delete(subscriber);
}
