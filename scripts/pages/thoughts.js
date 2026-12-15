import { h, img, icon, fill } from '../core/dom.js';
import { url } from '../core/base.js';
import * as assets from '../core/assets.js';
import { transport } from '../core/clock.js';
import { block, heading } from './shared.js';

const PAGE = 5;

// content/journal/YYYY-MM-DD-title.txt: first line is the title, blank lines
// separate paragraphs, and an audio file of the same name is the spoken version.
function entries() {
  return assets
    .list('content/journal/')
    .filter((path) => path.endsWith('.txt'))
    .sort()
    .reverse();
}

async function entry(path, number, content) {
  const response = await fetch(url(path), { cache: 'no-cache' });
  if (!response.ok) return null;
  const [title = '', ...rest] = (await response.text()).trim().split(/\r?\n/);
  const stem = path.replace(/\.txt$/, '');
  const audio = ['mp3', 'm4a', 'ogg'].map((ext) => `${stem}.${ext}`).find(assets.has);
  const date = /(\d{4}-\d{2}-\d{2})/.exec(path)?.[1] ?? '';
  return h(
    'article',
    { class: 'entry' },
    h('p', { class: 'entry-stamp' }, h('time', { datetime: date, text: date }), h('span', { text: fill(content.entry, { number }) })),
    h('h3', { text: title }),
    rest.join('\n').split(/\n\s*\n/).filter((part) => part.trim()).map((part) => h('p', { text: part.trim() })),
    audio
      ? h('button', {
          type: 'button',
          class: 'listen',
          async onclick() {
            const track = { id: audio, title, artist: '', art: url('assets/albums/_default.webp'), lyricsPath: null, oneOff: true, source: () => assets.mediaUrl(audio) };
            if (await transport.load(track)) transport.play();
          },
        }, icon('play'), content.listen)
      : null,
  );
}

export async function render(view, content) {
  const paths = entries();
  const list = h('div', { class: 'entries' });
  let shown = 0;
  const older = h('button', { type: 'button', class: 'older', text: content.older, onclick: () => more() });
  async function more() {
    const batch = paths.slice(shown, shown + PAGE);
    const nodes = await Promise.all(batch.map((path, i) => entry(path, paths.length - shown - i, content)));
    shown += batch.length;
    list.append(...nodes.filter(Boolean));
    older.hidden = shown >= paths.length;
  }
  await more();

  view.append(
    heading(content),
    h('section', { class: 'log' }, h('h2', { text: content.journalHeading }), paths.length ? list : h('p', { text: content.empty }), older),
    h('aside', { class: 'margin' }, block(content.opinions, 'opinions'), img('assets/illustrations/splinter-flare.svg', '', { class: 'mark' }), block(content.observations, 'observations'), block(content.ideas, 'ideas'), block(content.questions, 'questions'), block(content.understand, 'understand')),
  );
}
