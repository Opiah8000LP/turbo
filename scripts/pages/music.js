import { h, img, icon } from '../core/dom.js';
import { transport } from '../core/clock.js';
import { isStill } from '../core/perf.js';
import { player } from '../music/player.js';
import { showPlaylist } from '../music/deck.js';
import { library } from '../music/library.js';
import { lyricScreen } from '../lyrics/screen.js';
import { block, heading } from './shared.js';

export function render(view, content, context) {
  const disc = img('assets/illustrations/disc.webp', content.discAlt, { class: 'disc' });
  const sleeve = h('img', { class: 'sleeve', alt: '' });
  const cover = () => {
    sleeve.hidden = !transport.track;
    if (transport.track) sleeve.src = transport.track.art;
  };
  cover();
  context.on('transport:track', cover);

  const screen = lyricScreen({ allowRemoteFonts: context.site.allowRemoteLyricFonts });
  context.onLeave(screen.destroy);

  const play = h('button', { type: 'button', class: 'big-play', onclick: () => (library.tracks.length ? player.toggle() : showPlaylist()) }, icon('play'), content.play);

  view.append(
    img('assets/backgrounds/lens.webp', '', { class: 'lens' }),
    heading(content),
    h('div', { class: 'jewel' }, sleeve, disc, play),
    h('section', { class: 'booth' }, h('h2', { text: content.lyricsHeading }), screen.node),
    block(content.taste, 'taste'),
    block(content.artists, 'artists'),
    h('div', { class: 'inlay' }, block(content.songs, 'songs'), block(content.albums, 'albums')),
    block(content.influences, 'influences'),
    block(content.projects, 'projects'),
  );

  let angle = 0;
  context.frame((time, delta) => {
    if (!transport.playing || isStill()) return;
    angle = (angle + delta * 120) % 360;
    disc.style.rotate = `${angle}deg`;
  });
}
