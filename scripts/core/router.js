// Soft navigation between the real HTML files, so music and MOCK BOT carry on.
// Each file also loads correctly on its own.

import { ROOT, url } from './base.js';
import { loadJSON, check, report } from './config.js';
import { onFrame } from './clock.js';
import { emit, on } from './bus.js';
import { sfx } from './sfx.js';
import { settle, isStill } from './perf.js';
import { countView } from './analytics.js';
import { h } from './dom.js';
import { pageShapes, pageRenderers } from '../pages/index.js';

let site = null;
let pages = [];
let main = null;
let cleanups = [];
let current = null;
let token = 0;

export function pageByPath(address) {
  const relative = new URL(address).pathname.slice(ROOT.pathname.length) || 'index.html';
  return pages.find((page) => page.path === relative);
}

export function go(id) {
  const page = pages.find((item) => item.id === id);
  if (!page || page.id === current?.id) return;
  sfx('nav-go');
  if (url(page.path) !== location.href) history.pushState({}, '', url(page.path));
  show(page, true);
}

async function show(page, moved) {
  const mine = ++token;
  for (const cleanup of cleanups.splice(0)) cleanup();
  current = page ?? { id: 'notfound', label: site.errors.notFoundTitle };
  settle();
  if (moved) {
    sfx('page-transition');
    if (!isStill()) interrupt();
  }

  const view = h('div', { class: `page page-${current.id}` });
  const live = () => mine === token;
  const context = {
    site,
    pages,
    go,
    live,
    onLeave: (fn) => (live() ? cleanups.push(fn) : fn()),
    frame(fn) {
      this.onLeave(onFrame(fn));
    },
    on(name, fn) {
      this.onLeave(on(name, fn));
    },
  };

  try {
    if (!page) {
      view.append(h('h1', { text: site.errors.notFoundTitle }), h('p', { text: site.errors.notFound }), h('a', { href: url('index.html'), text: site.errors.home }));
    } else {
      const file = `content/${page.id}.json`;
      const content = check(await loadJSON(file), pageShapes[page.id] ?? {}, file);
      await pageRenderers[page.id](view, content, context);
    }
  } catch (error) {
    console.error(error);
    report(site.errors.page);
  }
  if (!live()) return;

  document.body.dataset.page = current.id;
  document.title = current.id === 'introduction' ? site.name : `${current.label}${site.titleSeparator}${site.name}`;
  main.replaceChildren(view);
  if (moved) {
    window.scrollTo(0, 0);
    const heading = view.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }
  countView(page ? `/${page.path}` : '/404');
  emit('page:show', { id: current.id, label: current.label });
}

// A few frames of torn signal between pages.
function interrupt() {
  const layer = h('img', { class: 'interrupt', alt: '' });
  document.body.append(layer);
  const start = performance.now();
  const stop = onFrame((time, delta, now) => {
    const frame = Math.max(0, Math.floor((now - start) / 60));
    if (frame >= 4) {
      layer.remove();
      stop();
      return;
    }
    const next = url(`assets/animations/effects/static/0${frame}.png`);
    if (layer.src !== next) layer.src = next;
  });
}

export function initRouter(options) {
  ({ site, pages, main } = options);
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || link.target) return;
    const page = link.origin === location.origin && pageByPath(link.href);
    if (!page) return;
    event.preventDefault();
    go(page.id);
  });
  window.addEventListener('popstate', () => show(pageByPath(location.href), true));
  return show(pageByPath(location.href), false);
}
