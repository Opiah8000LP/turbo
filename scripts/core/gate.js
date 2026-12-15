// The front door: click, download everything, play intro.mp4, fade in.

import { h, fill, img } from './dom.js';
import { url } from './base.js';
import { onFrame } from './clock.js';
import { sfx } from './sfx.js';
import { isStill } from './perf.js';
import * as assets from './assets.js';
import { prefs } from './store.js';

const SEEN = 'rdweeb.entered';

function seen() {
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}

const megabytes = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

export function openGate(site) {
  if (seen()) return Promise.resolve();
  const text = site.gate;

  return new Promise((resolve) => {
    const eye = h('img', { class: 'gate-eye', alt: '', src: url('assets/animations/introduction/00.png') });
    const status = h('p', { class: 'gate-status', role: 'status' });
    const detail = h('p', { class: 'gate-bytes' });
    const bar = h('progress', { max: 1, value: 0, 'aria-label': text.preparing, hidden: true });
    const video = h('video', { class: 'gate-video', playsinline: true, preload: 'none', hidden: true });
    const enter = h('button', { type: 'button', class: 'gate-enter' }, text.enter);
    const gate = h('div', { class: 'gate', role: 'dialog', 'aria-modal': 'true', 'aria-label': text.title }, img('assets/illustrations/splinter-ultra.svg', '', { class: 'gate-shard', loading: 'eager' }), h('h1', { text: text.title }), eye, enter, h('p', { class: 'gate-warning', text: text.warning }), bar, status, detail, video);
    document.body.append(gate);
    const behind = [...document.body.children].filter((node) => node !== gate && node.id !== 'faults');
    for (const node of behind) node.inert = true;
    enter.focus();

    const finish = () => {
      try {
        sessionStorage.setItem(SEEN, '1');
      } catch {
        /* without session storage the gate simply shows again next load */
      }
      for (const node of behind) node.inert = false;
      video.pause();
      gate.classList.add('leaving');
      setTimeout(() => {
        gate.remove();
        resolve();
      }, isStill() ? 0 : 900);
    };

    const button = (label, onclick) => h('button', { type: 'button', class: 'gate-button', text: label, onclick });

    async function intro() {
      const path = site.intro?.video;
      bar.hidden = true;
      detail.textContent = '';
      status.textContent = text.done;
      if (!path || !assets.has(path)) return finish();
      const skipIntro = button(text.skipIntro, finish);
      video.src = await assets.mediaUrl(path);
      video.volume = prefs.get('volume', 0.8);
      video.muted = prefs.get('muted', false);
      video.addEventListener('ended', finish, { once: true });
      video.addEventListener('error', finish, { once: true });
      gate.classList.add('playing');
      video.hidden = false;
      gate.append(skipIntro);
      skipIntro.focus();
      try {
        await video.play();
      } catch {
        // The browser wants a fresh press before it will play sound.
        const press = button(text.playIntro, () => {
          press.remove();
          video.play().catch(finish);
        });
        gate.append(press);
        press.focus();
      }
    }

    enter.addEventListener('click', async () => {
      sfx('enter');
      enter.remove();
      bar.hidden = false;
      status.textContent = text.preparing;
      const controller = new AbortController();
      const skip = button(text.skip, () => controller.abort());
      gate.append(skip);
      skip.focus();

      let frame = 0;
      const animate = isStill() ? () => {} : onFrame((time, delta, now) => {
        const next = Math.floor(now / 110) % 12;
        if (next === frame) return;
        frame = next;
        eye.src = url(`assets/animations/introduction/${String(next).padStart(2, '0')}.png`);
      });
      const result = await assets.downloadAll({
        skipFolders: site.preload?.skipFolders,
        signal: controller.signal,
        onProgress({ done, total, loaded, size, failed }) {
          bar.value = size ? loaded / size : 0;
          status.textContent = fill(text.progress, { done, total });
          detail.textContent = fill(text.bytes, { loaded: megabytes(loaded), size: megabytes(size) });
          if (failed.length) detail.textContent += ` / ${fill(text.failed, { count: failed.length })}`;
        },
      });
      animate();
      skip.remove();
      if (controller.signal.aborted) return finish();
      if (result.failed.length) await new Promise((wait) => setTimeout(wait, 1800));
      intro();
    });
  });
}
