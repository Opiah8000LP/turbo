import { h, img, icon } from '../core/dom.js';
import { url } from '../core/base.js';
import { block, heading } from './shared.js';

export function render(view, content) {
  const frames = (content.showcase ?? []).map((work, i) =>
    h(
      'figure',
      { class: 'frame' },
      work.image ? img(work.image, work.alt) : h('div', { class: 'frame-empty', role: 'img', 'aria-label': work.alt }, h('span', { text: content.emptyFrame })),
      h('figcaption', {}, h('b', { text: work.title }), h('span', { text: work.note }), /^https:/.test(work.url) ? h('a', { href: work.url, rel: 'noopener', target: '_blank' }, content.open, icon('link')) : null),
      h('i', { 'aria-hidden': 'true', text: String(i + 1).padStart(2, '0') }),
    ),
  );
  const unfinished = content.unfinished;
  view.append(
    heading(content),
    h('section', { class: 'strip' }, h('h2', { text: content.showcaseHeading }), h('div', { class: 'frames' }, frames)),
    h('div', { class: 'notes' }, content.sections.map((section) => block(section, `note note-${section.id}`))),
    h(
      'section',
      { class: 'unfinished' },
      h('h2', { text: unfinished.heading }),
      (unfinished.items ?? []).map((item) => h('article', {}, h('h3', { text: item.title }), h('p', { text: item.note }), h('strong', { class: 'stamp', text: unfinished.stamp }))),
    ),
  );
}
