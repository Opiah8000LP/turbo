import { h, img, fill, icon } from '../core/dom.js';
import { loadJSON } from '../core/config.js';
import { emit } from '../core/bus.js';
import { sfx } from '../core/sfx.js';
import { openGame } from '../game/game.js';
import { bot } from '../mockbot/bot.js';
import { censor } from '../mockbot/censor.js';
import { showPlaylist } from '../music/deck.js';
import { heading } from './shared.js';

const STICKERS = ['illustrations/splinter-teal.svg', 'illustrations/splinter-flare.svg', 'illustrations/pixel-cross.png', 'illustrations/cursor.png', 'illustrations/arrow-red.svg', 'illustrations/ink-eye.webp', 'illustrations/disc.webp', 'illustrations/tape-2.png', 'illustrations/sigil.svg'];
const RESTING = [[4, 8], [22, 48], [38, 6], [52, 44], [66, 12], [80, 46], [12, 62], [44, 66], [72, 68]];

function supportDesk(content, context) {
  const text = content.bot;
  let ticket = 0;
  const log = h('ol', { class: 'ticket-log', 'aria-live': 'polite' });
  const input = h('input', { type: 'text', id: 'ticket', maxlength: 200, placeholder: text.placeholder, autocomplete: 'off' });
  const file = (message) => {
    ticket += 1;
    const reply = bot.answer(message, context.pages.find((page) => page.id === 'interact')?.label);
    sfx('ticket-send');
    const said = reply.plain ? [reply.text] : censor(reply.text).nodes;
    log.append(h('li', {}, h('p', { class: 'ticket-no', text: fill(text.ticket, { number: String(ticket).padStart(4, '0') }) }), h('p', {}, h('b', { text: `${text.you}: ` }), message), h('p', { class: reply.plain ? 'reply plain' : 'reply' }, h('b', { text: `${text.it}: ` }), said)));
    log.scrollTop = log.scrollHeight;
  };
  const form = h('form', {}, h('label', { for: 'ticket', text: text.label }), input, h('button', { type: 'submit' }, icon('send'), text.send));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    file(message);
  });
  return h('section', { class: 'desk' }, h('h2', { text: text.heading }), h('p', { text: text.body }), log, form, h('div', { class: 'quick', role: 'group', 'aria-label': text.quickLabel }, (text.quick ?? []).map((line) => h('button', { type: 'button', text: line, onclick: () => file(line) }))));
}

function stickerTable(content) {
  const text = content.stickers;
  const table = h('div', { class: 'table' });
  let top = 1;
  let count = 0;

  const add = (path, x, y) => {
    count += 1;
    const sticker = h('button', { type: 'button', class: 'sticker', 'aria-label': fill(text.label, { number: count }), style: `left:${x}%;top:${y}%` }, img(`assets/${path}`));
    const move = (nextX, nextY) => {
      sticker.style.left = `${Math.max(0, Math.min(84, nextX))}%`;
      sticker.style.top = `${Math.max(0, Math.min(76, nextY))}%`;
    };
    let grab = null;
    sticker.addEventListener('pointerdown', (event) => {
      sticker.setPointerCapture(event.pointerId);
      grab = { x: event.clientX - sticker.offsetLeft, y: event.clientY - sticker.offsetTop };
      sticker.style.zIndex = ++top;
      sfx('sticker-drag');
    });
    sticker.addEventListener('pointermove', (event) => {
      if (grab) move(((event.clientX - grab.x) / table.clientWidth) * 100, ((event.clientY - grab.y) / table.clientHeight) * 100);
    });
    const drop = () => {
      if (!grab) return;
      grab = null;
      sfx('sticker-drop');
      emit('sticker:drop');
    };
    sticker.addEventListener('pointerup', drop);
    sticker.addEventListener('pointercancel', drop);
    sticker.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[event.key];
      if (!step) return;
      event.preventDefault();
      sticker.style.zIndex = ++top;
      move(parseFloat(sticker.style.left) + step[0], parseFloat(sticker.style.top) + step[1]);
    });
    table.append(sticker);
  };
  const reset = () => {
    table.replaceChildren();
    count = 0;
    STICKERS.forEach((path, i) => add(path, ...RESTING[i]));
  };
  reset();

  return h(
    'section',
    { class: 'stickers' },
    h('h2', { text: text.heading }),
    h('p', { text: text.body }),
    table,
    h('button', { type: 'button', text: text.add, onclick: () => count < 40 && add(STICKERS[count % STICKERS.length], 40, 34) }),
    h('button', { type: 'button', text: text.reset, onclick: reset }),
  );
}

function booth(content) {
  const text = content.censor;
  const output = h('output', { for: 'rude', 'aria-label': text.output });
  const input = h('input', { type: 'text', id: 'rude', maxlength: 160, placeholder: text.placeholder, autocomplete: 'off' });
  input.addEventListener('input', () => output.replaceChildren(...censor(input.value).nodes));
  input.addEventListener('change', () => output.querySelector('.censor') && sfx('censor'));
  return h('section', { class: 'booth-censor' }, h('h2', { text: text.heading }), h('p', { text: text.body }), h('label', { for: 'rude', text: text.label }), input, output);
}

export async function render(view, content, context) {
  const game = await loadJSON('config/game.json');
  view.append(
    heading(content),
    h(
      'section',
      { class: 'cartridge' },
      img('assets/illustrations/splinter-ultra.svg', '', { class: 'cartridge-art' }),
      h('h2', { text: content.gameHeading }),
      h('p', { text: game?.text?.intro }),
      h('button', { type: 'button', class: 'launch', onclick: openGame }, icon('play'), game?.text?.start),
    ),
    supportDesk(content, context),
    stickerTable(content),
    booth(content),
    h('section', { class: 'jack' }, h('h2', { text: content.player.heading }), h('p', { text: content.player.body }), h('button', { type: 'button', text: content.player.open, onclick: showPlaylist })),
  );
}
