// The player's controls: a small deck pinned to the bottom edge, with the
// playlist folding out above it.

import { transport, onFrame } from '../core/clock.js';
import { on } from '../core/bus.js';
import { h, icon, iconButton, fill, formatTime } from '../core/dom.js';
import { prefs } from '../core/store.js';
import { sfx } from '../core/sfx.js';
import { library, addUploads, removeTrack, moveTrack, setKeepUploads } from './library.js';
import { player } from './player.js';

let openDrawer = () => {};
export const showPlaylist = () => openDrawer(true);

export function buildDeck(root) {
  const text = library.text;
  const art = h('img', { class: 'deck-art', alt: '', width: 56, height: 56 });
  const title = h('strong', { class: 'deck-title' });
  const artist = h('span', { class: 'deck-artist' });
  const status = h('p', { class: 'deck-status', role: 'status' });

  const playButton = iconButton('play', text.play, () => player.toggle(), 'deck-play');
  const shuffleButton = iconButton('shuffle', text.shuffle, () => player.toggleShuffle());
  const repeatButton = iconButton('repeat', text.repeatAll, () => player.cycleRepeat());
  const muteButton = iconButton('volume', text.mute, () => player.setMuted(!prefs.get('muted', false)));
  const listButton = iconButton('list', text.open, () => openDrawer(drawer.hidden), 'deck-list');
  listButton.setAttribute('aria-expanded', 'false');

  let scrubbing = false;
  const seek = h('input', { type: 'range', class: 'deck-seek', min: 0, max: 1000, value: 0, 'aria-label': text.seek });
  seek.addEventListener('input', () => {
    scrubbing = true;
    transport.seek((seek.value / 1000) * transport.duration);
  });
  seek.addEventListener('change', () => (scrubbing = false));
  const elapsed = h('span', { class: 'deck-time' }, '0:00');
  const length = h('span', { class: 'deck-time' }, '0:00');
  const volume = h('input', { type: 'range', class: 'deck-volume', min: 0, max: 1, step: 0.01, value: player.volume, 'aria-label': text.volume });
  volume.addEventListener('input', () => {
    player.setMuted(false);
    player.setVolume(Number(volume.value));
  });

  const rows = h('ol', { class: 'deck-tracks' });
  const empty = h('p', { class: 'deck-empty', text: text.empty });
  const file = h('input', { type: 'file', accept: '.mp3,audio/mpeg', multiple: true, class: 'visually-hidden', id: 'deck-upload' });
  file.addEventListener('change', async () => {
    const { added, rejected } = await addUploads([...file.files]);
    file.value = '';
    status.textContent = rejected.join(' ');
    sfx(rejected.length ? 'error' : 'upload-ok');
    if (added.length) player.playTrack(added[0].id);
  });
  const keep = h('input', { type: 'checkbox' });
  keep.checked = prefs.get('keepUploads', false);
  keep.addEventListener('change', () => setKeepUploads(keep.checked));

  const drawer = h(
    'section',
    { class: 'deck-drawer', hidden: true, 'aria-label': text.playlist },
    h('h2', { text: text.playlist }),
    empty,
    rows,
    h('label', { class: 'deck-upload', for: 'deck-upload' }, icon('upload'), text.upload),
    file,
    h('label', { class: 'deck-keep' }, keep, text.keep),
    h('p', { class: 'deck-note', text: `${text.uploadNote} ${text.keys}` }),
  );

  openDrawer = (open) => {
    drawer.hidden = !open;
    listButton.setAttribute('aria-expanded', String(open));
    listButton.setAttribute('aria-label', open ? text.close : text.open);
    if (open) drawer.querySelector('button, label')?.focus?.();
  };
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      openDrawer(false);
      listButton.focus();
    }
  });

  root.setAttribute('aria-label', text.title);
  root.append(
    drawer,
    h(
      'div',
      { class: 'deck-body' },
      art,
      h('p', { class: 'deck-now' }, title, artist),
      h('div', { class: 'deck-buttons' }, iconButton('previous', text.previous, () => player.step(-1)), playButton, iconButton('next', text.next, () => player.step(1)), shuffleButton, repeatButton),
      h('div', { class: 'deck-progress' }, elapsed, seek, length),
      h('div', { class: 'deck-loudness' }, muteButton, volume),
      listButton,
    ),
    status,
  );

  const setIcon = (button, name, label) => {
    button.replaceChildren(icon(name));
    button.setAttribute('aria-label', label);
    button.title = label;
  };

  function showTrack() {
    const track = transport.track;
    title.textContent = track?.title ?? text.nothing;
    artist.textContent = track?.artist ?? '';
    art.src = track?.art ?? new URL(library.config.defaultArt, new URL('../../', import.meta.url)).href;
    art.alt = track ? fill(text.art, { name: track.title }) : '';
    root.classList.toggle('has-track', Boolean(track));
    for (const row of rows.children) row.toggleAttribute('data-current', row.dataset.id === track?.id);
  }

  function showState() {
    setIcon(playButton, transport.playing ? 'pause' : 'play', transport.playing ? text.pause : text.play);
    root.classList.toggle('playing', transport.playing);
  }

  function showModes() {
    shuffleButton.setAttribute('aria-pressed', String(player.shuffle));
    const label = { off: text.repeatOff, all: text.repeatAll, one: text.repeatOne }[player.repeat];
    repeatButton.setAttribute('aria-label', label);
    repeatButton.title = label;
    repeatButton.dataset.mode = player.repeat;
  }

  function showVolume() {
    const muted = prefs.get('muted', false);
    setIcon(muteButton, muted ? 'muted' : 'volume', muted ? text.unmute : text.mute);
    volume.value = player.volume;
  }

  function showList() {
    empty.hidden = library.tracks.length > 0;
    rows.replaceChildren(
      ...library.tracks.map((track) => {
        const named = (label) => fill(label, { name: track.title });
        const pick = h(
          'button',
          { type: 'button', class: 'deck-pick', disabled: !track.playable, onclick: () => player.playTrack(track.id) },
          h('span', { text: track.title }),
          h('small', { text: track.playable ? track.artist : fill(text.unsupported, { ext: track.ext }) }),
        );
        return h(
          'li',
          { 'data-id': track.id },
          pick,
          h('button', { type: 'button', class: 'deck-nudge', 'aria-label': named(text.moveUp), onclick: () => moveTrack(track.id, -1) }, '↑'),
          h('button', { type: 'button', class: 'deck-nudge', 'aria-label': named(text.moveDown), onclick: () => moveTrack(track.id, 1) }, '↓'),
          iconButton('close', named(text.remove), () => removeTrack(track.id), 'deck-nudge'),
        );
      }),
    );
    showTrack();
  }

  on('library:change', showList);
  on('transport:track', showTrack);
  on('transport:play', showState);
  on('transport:pause', showState);
  on('player:mode', showModes);
  on('player:volume', showVolume);
  on('player:failed', ({ track }) => (status.textContent = fill(text.failed, { name: track.title })));

  onFrame((time) => {
    const duration = transport.duration;
    const clock = formatTime(time);
    if (elapsed.textContent !== clock) elapsed.textContent = clock;
    const total = formatTime(duration);
    if (length.textContent !== total) length.textContent = total;
    if (!scrubbing) {
      const position = duration ? Math.round((time / duration) * 1000) : 0;
      if (Number(seek.value) !== position) {
        seek.value = position;
        seek.setAttribute('aria-valuetext', `${clock} / ${total}`);
      }
    }
  });

  showList();
  showState();
  showModes();
  showVolume();
}
