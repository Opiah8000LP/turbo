// The cut-and-paste layer, described page by page in config/collage.json:
// huge type, tape, cut-outs, ring text and labels. It is decoration only, so
// it is hidden from screen readers and never takes clicks.

import { loadJSON } from '../core/config.js';
import { on } from '../core/bus.js';
import { h, img } from '../core/dom.js';
import { isStill } from '../core/perf.js';

const place = (item) => `--x:${item.x ?? 0};--y:${item.y ?? 0};--w:${item.w ?? 20};--r:${item.r ?? 0}deg;--delay:${item.delay ?? 0}s`;

const BUILD = {
  image: (item) => img(item.src, '', { loading: 'eager' }),
  giant: (item) => h('span', { text: item.text, 'data-text': item.text }),
  vertical: (item) => h('span', { text: item.text, lang: item.lang }),
  label: (item) => [h('b', { text: item.text }), ...(item.lines ?? []).map((line) => h('span', { text: line }))],
  tape: (item) => h('div', {}, h('span', { text: `${item.text}  `.repeat(8) }), h('span', { text: `${item.text}  `.repeat(8) })),
  orbit: (item) => {
    const letters = [...item.text];
    return letters.map((letter, i) => h('span', { style: `--a:${(i / letters.length) * 360}deg`, text: letter }));
  },
};

export async function initCollage() {
  const config = await loadJSON('config/collage.json');
  if (!config) return;
  const back = h('div', { class: 'collage collage-back', 'aria-hidden': 'true' });
  const front = h('div', { class: 'collage collage-front', 'aria-hidden': 'true' });
  document.body.append(back, front);

  on('page:show', ({ id }) => {
    const items = config.pages?.[id] ?? [];
    back.replaceChildren();
    front.replaceChildren();
    for (const item of items) {
      if (!BUILD[item.type]) continue;
      const node = h(
        'div',
        { class: `bit bit-${item.type}${item.motion ? ` move-${item.motion}` : ''}${item.tone ? ` tone-${item.tone}` : ''}${item.phone ? '' : ' wide-only'}`, style: place(item) },
        BUILD[item.type](item),
      );
      (item.front ? front : back).append(node);
    }
    back.style.height = `${document.getElementById('main').scrollHeight}px`;
  });
  new ResizeObserver(() => (back.style.height = `${document.getElementById('main').scrollHeight}px`)).observe(document.getElementById('main'));

  trail();
}

// A short tail of old cursors behind a fast-moving pointer.
function trail() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const ghosts = Array.from({ length: 6 }, () => img('assets/icons/pointer.png', '', { class: 'ghost', loading: 'eager' }));
  document.body.append(...ghosts);
  let previous = null;
  let next = 0;
  window.addEventListener('pointermove', (event) => {
    if (isStill()) return;
    if (previous && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 38) return;
    previous = { x: event.clientX, y: event.clientY };
    const ghost = ghosts[(next = (next + 1) % ghosts.length)];
    ghost.style.translate = `${event.clientX}px ${event.clientY}px`;
    ghost.getAnimations().forEach((animation) => animation.cancel());
    ghost.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 420, easing: 'steps(5)' });
  }, { passive: true });
}
