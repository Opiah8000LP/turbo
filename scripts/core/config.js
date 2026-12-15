// Loads the JSON files, reports broken ones by name, and checks that each page
// has the pieces it expects.

import { url } from './base.js';
import { h, fill } from './dom.js';

const cache = new Map();
// Used only until config/site.json has loaded, or when it is the broken file.
let messages = {
  json: '{file} is broken: {reason}',
  missing: '{file} could not be loaded',
  key: 'Missing text: {key}',
};

export function useErrorMessages(errors) {
  messages = { ...messages, ...errors };
}

export function report(text) {
  console.error(text);
  let list = document.getElementById('faults');
  if (!list) {
    list = h('ul', { id: 'faults', role: 'alert' });
    document.body.append(list);
  }
  if ([...list.children].every((item) => item.textContent !== text)) list.append(h('li', { text }));
}

export async function loadJSON(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      (async () => {
        let source;
        try {
          const response = await fetch(url(path), { cache: 'no-cache' });
          if (!response.ok) throw new Error(String(response.status));
          source = await response.text();
        } catch {
          report(fill(messages.missing, { file: path }));
          return null;
        }
        try {
          return JSON.parse(source);
        } catch (error) {
          report(fill(messages.json, { file: path, reason: error.message }));
          return null;
        }
      })(),
    );
  }
  const data = await cache.get(path);
  return data === null ? null : structuredClone(data);
}

// `shape` mirrors the data: 's' string, 'a' array, or a nested object. Anything
// missing or of the wrong type is named on screen and replaced by an empty value.
export function check(data, shape, file, prefix = '') {
  const source = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const result = { ...source };
  for (const [key, type] of Object.entries(shape)) {
    const path = prefix + key;
    const value = source[key];
    if (typeof type === 'object') {
      result[key] = check(value, type, file, `${path}.`);
      continue;
    }
    const good = type === 'a' ? Array.isArray(value) : typeof value === 'string';
    if (good) continue;
    if (data !== null) report(`${file}: ${fill(messages.key, { key: path })}`);
    result[key] = type === 'a' ? [] : fill(messages.key, { key: path });
  }
  return result;
}
