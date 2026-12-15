// Swaps listed words for black blocks of coloured symbols.

import { h } from '../core/dom.js';

let rules = null;
let pattern = null;
let label = '';

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function initCensor(config, accessibleLabel) {
  rules = config;
  label = accessibleLabel;
  if (!rules?.words?.length) return;
  const words = rules.words.map(escape).join('|');
  const suffixes = rules.suffixes.map(escape).join('|');
  pattern = new RegExp(`\\b(?:${words})(?:${suffixes})\\b`, 'gi');
}

function block(word, seed) {
  const size = Math.max(rules.minBlock, Math.min(rules.maxBlock, word.length));
  let state = seed;
  for (const letter of word.toLowerCase()) state = (state * 31 + letter.charCodeAt(0)) >>> 0;
  const symbols = [];
  let previous = -1;
  for (let i = 0; i < size; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    let index = (state >>> 16) % rules.symbols.length;
    if (index === previous) index = (index + 1) % rules.symbols.length;
    previous = index;
    const symbol = rules.symbols[index];
    symbols.push(h('i', { style: `color:${rules.colours[symbol] ?? '#fff'}`, text: symbol, 'aria-hidden': 'true' }));
  }
  return h('span', { class: 'censor', role: 'img', 'aria-label': label }, symbols);
}

// Returns DOM nodes and a count of how many words were covered.
export function censor(text) {
  const nodes = [];
  let from = 0;
  let count = 0;
  if (pattern) {
    for (const match of String(text).matchAll(pattern)) {
      nodes.push(String(text).slice(from, match.index), block(match[0], match.index));
      from = match.index + match[0].length;
      count += 1;
    }
  }
  nodes.push(String(text).slice(from));
  return { nodes, count };
}
