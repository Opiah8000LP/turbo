import { h, fill } from '../core/dom.js';
import { block, heading } from './shared.js';

export function render(view, content) {
  const working = content.working;
  view.append(
    heading(content),
    h('p', { class: 'stamped' }, `${content.updatedLabel}: `, h('b', { text: content.updated })),
    h(
      'section',
      { class: 'working' },
      h('h2', { text: working.heading }),
      (working.items ?? []).map((item) =>
        h('article', {}, h('h3', { text: item.name }), h('p', { text: item.body }), h('progress', { max: 100, value: item.progress, 'aria-label': item.name }), h('b', { text: fill(content.progressLabel, { value: item.progress }) })),
      ),
    ),
    ...content.slots.map((slot, i) => block(slot, `slot slot-${i + 1}`)),
  );
}
