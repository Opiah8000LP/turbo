import { h, img } from '../core/dom.js';
import { totalViews } from '../core/analytics.js';
import { isStill } from '../core/perf.js';
import { block, exits } from './shared.js';

function counter(context) {
  const text = context.site.counter;
  const digits = h('p', { class: 'odometer' });
  const note = h('p', { class: 'counter-note', text: text.note });
  totalViews().then((result) => {
    if (result.state === 'ok') {
      digits.setAttribute('aria-label', result.count);
      digits.setAttribute('role', 'img');
      digits.replaceChildren(...[...result.count].map((character) => h('span', { class: /\d/.test(character) ? 'wheel' : 'gap', 'aria-hidden': 'true', text: character })));
    } else {
      digits.classList.add('pending');
      digits.textContent = result.state === 'unset' ? text.unset : text.unavailable;
    }
  });
  return h('section', { class: 'counter' }, h('h2', { text: text.label }), digits, note);
}

// The heading letters sit unevenly, like cut-out type.
function ransom(word) {
  return h('h1', { 'aria-label': word }, [...word].map((letter, i) => h('span', { 'aria-hidden': 'true', style: `--i:${i}`, text: letter })));
}

export function render(view, content, context) {
  const shard = img('assets/illustrations/splinter-teal.svg', content.splinterAlt, { class: 'shard' });
  view.append(
    img('assets/backgrounds/drafting.svg', '', { class: 'intro-lines' }),
    h('header', { class: 'intro-head' }, h('p', { class: 'jp', lang: 'ja', text: content.kicker }), ransom(content.heading), h('p', { class: 'intro-sub', text: content.subheading })),
    h(
      'div',
      { class: 'plate' },
      img('assets/backgrounds/rings.svg', '', { class: 'rings' }),
      img('assets/backgrounds/clouds-a.webp', content.cloudAlt, { class: 'plate-cloud' }),
      shard,
    ),
    block(content.who, 'who'),
    block(content.what, 'what'),
    img('assets/illustrations/cursor-tower.png', content.towerAlt, { class: 'tower' }),
    block(content.expect, 'expect'),
    block(content.known, 'known'),
    block(content.personality, 'manners'),
    counter(context),
    img('assets/illustrations/arrow-red.svg', '', { class: 'arrow' }),
    exits(content.exits ?? [], context),
  );
  let last = -1;
  context.frame((time, delta, now) => {
    if (isStill()) return;
    // The shard ticks round in steps, like a hand-advanced animation.
    const step = Math.floor(now / 170) % 72;
    if (step !== last) shard.style.rotate = `${(last = step) * 5}deg`;
  });
}
