// The hard cut between pages: slabs slam across with the next page's name.

import { h } from '../core/dom.js';
import { on } from '../core/bus.js';
import { isStill } from '../core/perf.js';

export function initCut() {
  let first = true;
  on('page:show', ({ label }) => {
    if (first || isStill()) {
      first = false;
      return;
    }
    const layer = h('div', { class: 'cut', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('b', { text: label }));
    document.body.append(layer);
    setTimeout(() => layer.remove(), 520);
  });
}
