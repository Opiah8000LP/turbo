import { h, img } from '../core/dom.js';
import { block, heading } from './shared.js';

export function render(view, content) {
  const values = content.values;
  const label = h(
    'section',
    { class: 'composition' },
    h('h2', { text: values.heading }),
    h('table', {}, h('caption', { text: values.unit }), h('tbody', {}, (values.rows ?? []).map((row) => h('tr', {}, h('th', { scope: 'row', text: row.name }), h('td', {}, h('meter', { min: 0, max: 100, value: row.amount }), ` ${row.amount}%`))))),
    h('p', { text: values.footnote }),
  );
  view.append(
    img('assets/backgrounds/grid-curved.svg', '', { class: 'crt-grid' }),
    heading(content),
    h('figure', { class: 'specimen' }, img('assets/illustrations/ink-eye.webp', content.eyeAlt), img('assets/illustrations/pixel-cross.png', '', { class: 'cross' }), img('assets/illustrations/cursor.png', '', { class: 'pointer' })),
    block(content.personality, 'personality'),
    label,
    block(content.curiosities, 'curiosities'),
    block(content.philosophy, 'philosophy'),
    block(content.likes, 'verdict likes'),
    block(content.dislikes, 'verdict dislikes'),
    block(content.creativity, 'creativity'),
  );
}
