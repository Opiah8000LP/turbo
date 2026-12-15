// Queue behaviour on top of the shared transport: order, repeat, shuffle,
// resume after a reload, media keys and keyboard shortcuts.

import { transport } from '../core/clock.js';
import { emit, on } from '../core/bus.js';
import { prefs } from '../core/store.js';
import { library } from './library.js';

const REPEATS = ['off', 'all', 'one'];
let shuffled = [];
let failures = 0;

export const player = {
  get repeat() {
    return prefs.get('repeat', 'all');
  },
  get shuffle() {
    return prefs.get('shuffle', false);
  },
  cycleRepeat() {
    prefs.set('repeat', REPEATS[(REPEATS.indexOf(this.repeat) + 1) % REPEATS.length]);
    emit('player:mode');
  },
  toggleShuffle() {
    prefs.set('shuffle', !this.shuffle);
    shuffled = [];
    emit('player:mode');
  },
  get volume() {
    return prefs.get('volume', 0.8);
  },
  setVolume(value) {
    prefs.set('volume', Math.max(0, Math.min(1, value)));
    applyVolume();
  },
  setMuted(muted) {
    prefs.set('muted', muted);
    applyVolume();
  },

  async playTrack(id) {
    const track = library.tracks.find((item) => item.id === id);
    if (!track || !track.playable) return false;
    if (transport.track?.id !== id && !(await transport.load(track))) return false;
    return transport.play();
  },

  async toggle() {
    if (transport.playing) return transport.pause();
    if (transport.track) return transport.play();
    const first = library.tracks.find((track) => track.playable);
    return first && this.playTrack(first.id);
  },

  step(direction, automatic = false) {
    if (direction < 0 && !automatic && transport.time > 3) return transport.seek(0);
    const playable = library.tracks.filter((track) => track.playable);
    if (!playable.length) return undefined;
    const current = playable.findIndex((track) => track.id === transport.track?.id);
    if (this.shuffle) {
      // A shuffled pass visits every song once before any repeats.
      shuffled = shuffled.filter((id) => playable.some((track) => track.id === id) && id !== transport.track?.id);
      if (!shuffled.length) {
        if (automatic && this.repeat === 'off' && current >= 0 && this.passed) return undefined;
        shuffled = playable.map((track) => track.id).filter((id) => id !== transport.track?.id);
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        this.passed = true;
      }
      return this.playTrack(shuffled.pop() ?? playable[0].id);
    }
    const next = current + direction;
    if (automatic && this.repeat === 'off' && next >= playable.length) return undefined;
    return this.playTrack(playable[(next + playable.length) % playable.length].id);
  },
};

function applyVolume() {
  transport.audio.volume = player.volume;
  transport.audio.muted = prefs.get('muted', false);
  emit('player:volume');
}

function remember() {
  if (transport.track && !transport.track.oneOff) {
    prefs.set('resume', { id: transport.track.id, time: transport.audio.currentTime });
  }
}

async function restore() {
  const saved = prefs.get('resume', null);
  const track = saved && library.tracks.find((item) => item.id === saved.id && item.playable);
  if (!track || !(await transport.load(track))) return;
  transport.audio.addEventListener('loadedmetadata', () => transport.seek(saved.time), { once: true });
}

function typingIn(target) {
  return target.closest('input, textarea, select, button, a, [contenteditable], dialog, [role="application"]');
}

export async function initPlayer() {
  applyVolume();
  on('transport:ended', () => {
    if (transport.locked || transport.track?.oneOff) return;
    if (player.repeat === 'one') {
      transport.seek(0);
      transport.play();
    } else {
      player.step(1, true);
    }
  });
  on('transport:play', () => {
    failures = 0;
    updateMediaSession();
  });
  on('transport:error', ({ track }) => {
    emit('player:failed', { track });
    failures += 1;
    if (!transport.locked && !track.oneOff && failures < library.tracks.length) player.step(1, true);
  });
  on('transport:pause', remember);
  window.addEventListener('pagehide', remember);
  on('library:change', () => {
    if (transport.track && !transport.track.oneOff && !library.tracks.includes(transport.track)) transport.load(null);
  });

  document.addEventListener('keydown', (event) => {
    if (transport.locked || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (typingIn(event.target)) return;
    const actions = {
      KeyK: () => player.toggle(),
      Space: () => transport.track && player.toggle(),
      KeyJ: () => transport.seek(transport.time - 10),
      KeyL: () => transport.seek(transport.time + 10),
      KeyN: () => player.step(1),
      KeyP: () => player.step(-1),
    };
    // Space keeps scrolling the page until there is a song to control.
    if (!actions[event.code] || (event.code === 'Space' && !transport.track)) return;
    event.preventDefault();
    actions[event.code]();
  });

  await restore();
}

function updateMediaSession() {
  if (!('mediaSession' in navigator) || !transport.track) return;
  const { title, artist, album, art } = transport.track;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album, artwork: [{ src: art }] });
  navigator.mediaSession.setActionHandler('play', () => transport.play());
  navigator.mediaSession.setActionHandler('pause', () => transport.pause());
  navigator.mediaSession.setActionHandler('nexttrack', () => player.step(1));
  navigator.mediaSession.setActionHandler('previoustrack', () => player.step(-1));
}
