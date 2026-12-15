import { h, img } from '../core/dom.js';
import { heading } from './shared.js';

export function render(view, content) {
  const flyers = content.flyers.map((flyer, i) =>
    h(
      'article',
      { class: `flyer flyer-${flyer.id}` },
      img(`assets/illustrations/tape-${(i % 3) + 1}.png`, '', { class: 'tape' }),
      h('h2', { text: flyer.heading }),
      h('p', { text: flyer.body }),
      h('p', { class: 'flyer-tag', text: flyer.tag }),
    ),
  );
  view.append(heading(content), h('div', { class: 'wall' }, flyers), img('assets/illustrations/barcode.svg', '', { class: 'wall-code' }));
}
