// Small pieces several pages use. Layout stays in each page's own module.

import { h } from '../core/dom.js';
import { url } from '../core/base.js';

export const heading = (content, extra = '') => h('header', { class: `page-head ${extra}`.trim() }, h('h1', { class: 'glitch', 'data-text': content.heading, text: content.heading }), content.kicker ? h('p', { text: content.kicker }) : null);

export const block = (data, className, level = 'h2') => h('section', { class: className }, h(level, { text: data?.heading ?? '' }), data?.body ? h('p', { text: data.body }) : null, data?.items ? h('ul', {}, data.items.map((item) => h('li', { text: typeof item === 'string' ? item : item.name }))) : null);

export function exits(ids, context) {
  const chosen = ids.map((id) => context.pages.find((page) => page.id === id)).filter(Boolean);
  return h('nav', { class: 'exits', 'aria-label': context.site.chrome.nextPages }, chosen.map((page) => h('a', { href: url(page.path), text: page.label })));
}
