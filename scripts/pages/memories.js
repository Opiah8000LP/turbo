import { h, img, fill, iconButton } from '../core/dom.js';
import * as assets from '../core/assets.js';
import { heading } from './shared.js';

const BLOCKS = 8;
const stem = (path) => path.split('/').pop().replace(/\.[^.]+$/, '');

export function render(view, content, context) {
  const text = content.cards;
  const shots = assets.list('assets/memories/thumbs/').reverse();
  const cards = Math.max(1, Math.ceil(shots.length / BLOCKS));
  let card = 0;

  const viewer = h('dialog', { class: 'viewer' });
  const open = (index) => {
    const path = shots[index];
    const name = path.split('/').pop();
    const full = `assets/memories/full/${name}`;
    const caption = content.captions?.[stem(path)] ?? fill(text.alt, { number: shots.length - index });
    viewer.setAttribute('aria-label', caption);
    viewer.replaceChildren(iconButton('close', text.close, () => viewer.close()), img(assets.has(full) ? full : path, caption), h('p', { text: caption }));
    viewer.showModal();
  };

  const slots = h('ol', { class: 'blocks' });
  const label = h('p', { class: 'card-label', role: 'status' });
  const previous = iconButton('previous', text.previous, () => turn(-1));
  const next = iconButton('next', text.next, () => turn(1));
  function turn(step) {
    card = Math.max(0, Math.min(cards - 1, card + step));
    previous.disabled = card === 0;
    next.disabled = card === cards - 1;
    label.textContent = fill(text.card, { number: card + 1 });
    slots.replaceChildren(
      ...Array.from({ length: BLOCKS }, (_, i) => {
        const index = card * BLOCKS + i;
        const path = shots[index];
        if (!path) return h('li', { class: 'vacant' }, h('span', { text: text.empty }));
        const number = shots.length - index;
        return h('li', {}, h('button', { type: 'button', 'aria-label': fill(text.open, { number }), onclick: () => open(index) }, img(path, content.captions?.[stem(path)] ?? '')));
      }),
    );
  }
  turn(0);

  const gone = content.abandoned;
  view.append(
    heading(content),
    h('section', { class: 'memory-card' }, h('h2', { text: text.heading }), h('p', { text: shots.length ? text.help : text.none }), slots, h('div', { class: 'card-turn' }, previous, label, next)),
    h(
      'section',
      { class: 'graveyard' },
      h('h2', { text: gone.heading }),
      h('ul', {}, (gone.items ?? []).map((item) => h('li', {}, h('h3', { text: item.name }), h('dl', {}, h('dt', { text: gone.born }), h('dd', { text: item.born }), h('dt', { text: gone.died }), h('dd', { text: item.died })), h('p', { text: item.body })))),
    ),
    viewer,
  );
  context.onLeave(() => viewer.open && viewer.close());
}
