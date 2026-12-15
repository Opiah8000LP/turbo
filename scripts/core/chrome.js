// What stays on screen on every page: the map, system settings and the skip link.

import { h, img, icon, iconButton } from './dom.js';
import { url } from './base.js';
import { sfx } from './sfx.js';
import { go } from './router.js';
import { on } from './bus.js';
import { prefs, eraseEverything } from './store.js';
import { isLite, setLite } from './perf.js';
import { player } from '../music/player.js';

function toggle(label, checked, onchange) {
  const box = h('input', { type: 'checkbox' });
  box.checked = checked;
  box.addEventListener('change', () => {
    sfx('toggle');
    onchange(box.checked);
  });
  return { box, node: h('label', { class: 'switch' }, box, label) };
}

export function buildChrome(site, pages) {
  const text = site.chrome;
  const map = h('dialog', { class: 'map', 'aria-label': text.mapTitle });
  const links = pages.map((page, i) =>
    h(
      'li',
      { style: `--x:${page.x};--y:${page.y}` },
      h(
        'a',
        { href: url(page.path), 'data-id': page.id, onpointerenter: () => sfx('nav-hover'), onclick: () => map.close() },
        h('kbd', { text: String(i + 1) }),
        h('b', { text: page.label }),
        h('small', { text: page.note }),
      ),
    ),
  );
  map.append(
    img('assets/backgrounds/rings.svg', '', { class: 'map-rings' }),
    iconButton('close', text.closeMap, () => map.close(), 'map-close'),
    h('h2', { text: text.mapTitle }),
    h('nav', { 'aria-label': text.mapTitle }, h('ul', {}, links)),
    h('p', { class: 'map-hint', text: text.mapHint }),
  );
  map.addEventListener('close', () => sfx('map-close'));

  const openMap = () => {
    if (map.open) return map.close();
    map.showModal();
    sfx('map-open');
    map.querySelector('[aria-current="page"]')?.focus();
  };
  const mapButton = h('button', { type: 'button', class: 'map-button', 'aria-label': text.openMap, onclick: openMap }, img('assets/illustrations/sigil.svg', '', { loading: 'eager' }), h('span', { class: 'map-where' }));

  const system = site.system;
  const mute = toggle(system.mute, prefs.get('muted', false), (value) => player.setMuted(value));
  const effects = toggle(system.sfx, prefs.get('sfx', true), (value) => prefs.set('sfx', value));
  const lite = toggle(system.lite, isLite(), (value) => {
    prefs.set('keepEffects', !value);
    setLite(value);
  });
  const level = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: prefs.get('sfxVolume', 0.8), id: 'sfx-volume' });
  level.addEventListener('input', () => prefs.set('sfxVolume', Number(level.value)));
  level.addEventListener('change', () => sfx('button'));

  const links2 = (site.links ?? []).filter((link) => /^(https:|mailto:)/.test(link.url));
  const settings = h(
    'dialog',
    { class: 'system', 'aria-label': system.title },
    iconButton('close', text.close, () => settings.close(), 'system-close'),
    h('h2', { text: system.title }),
    mute.node,
    effects.node,
    h('label', { class: 'system-volume', for: 'sfx-volume' }, system.sfxVolume),
    level,
    lite.node,
    links2.length ? h('ul', { class: 'system-links' }, links2.map((link) => h('li', {}, h('a', { href: link.url, rel: 'noopener me', target: '_blank' }, icon('link'), link.label)))) : null,
    h('p', { class: 'system-note', text: system.clearNote }),
    h('button', {
      type: 'button',
      class: 'system-clear',
      async onclick() {
        if (!window.confirm(system.clearConfirm)) return;
        sfx('clear-data');
        await eraseEverything();
        this.textContent = system.cleared;
        setTimeout(() => location.reload(), 700);
      },
    }, icon('trash'), system.clear),
  );
  const systemButton = iconButton('settings', text.openSystem, () => {
    mute.box.checked = prefs.get('muted', false);
    lite.box.checked = isLite();
    settings.showModal();
  }, 'system-button');

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select, [role="application"]')) return;
    if (document.querySelector('dialog[open]:not(.map)')) return;
    if (event.code === 'KeyM') return openMap();
    const index = /^(Digit|Numpad)([1-9])$/.exec(event.code)?.[2];
    const page = index && pages[index - 1];
    if (page) {
      if (map.open) map.close();
      go(page.id);
    }
  });

  on('page:show', ({ id, label }) => {
    for (const link of map.querySelectorAll('a[data-id]')) {
      if (link.dataset.id === id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    mapButton.querySelector('.map-where').textContent = label;
  });

  const skip = h('a', { class: 'skip', href: '#main', text: text.skipLink, onclick: (event) => { event.preventDefault(); document.getElementById('main').focus(); } });
  document.body.prepend(skip, mapButton, systemButton);
  document.body.append(map, settings);
}
