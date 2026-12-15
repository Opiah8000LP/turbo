import { url } from './base.js';

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'style') node.style.cssText = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

export function img(path, alt = '', props = {}) {
  return h('img', { src: url(path), alt, decoding: 'async', loading: 'lazy', draggable: 'false', ...props });
}

// Icons are single-colour files used as masks, so they take the text colour.
export function icon(name) {
  const node = h('span', { class: 'icon', 'aria-hidden': 'true' });
  node.style.setProperty('--icon', `url("${url(`assets/icons/${name}.svg`)}")`);
  return node;
}

export function iconButton(name, label, onclick, extra = '') {
  return h('button', { type: 'button', class: `icon-button ${extra}`.trim(), 'aria-label': label, title: label, onclick }, icon(name));
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function fill(template, values = {}) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}
