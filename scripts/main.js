import { loadJSON, check, useErrorMessages, report } from './core/config.js';
import { loadManifest } from './core/assets.js';
import { initSfx } from './core/sfx.js';
import { initPerformance } from './core/perf.js';
import { initAnalytics } from './core/analytics.js';
import { buildChrome } from './core/chrome.js';
import { initRouter } from './core/router.js';
import { openGate } from './core/gate.js';
import { on } from './core/bus.js';
import { h } from './core/dom.js';
import { initLibrary } from './music/library.js';
import { initPlayer } from './music/player.js';
import { buildDeck } from './music/deck.js';
import { bot } from './mockbot/bot.js';
import { initPulse } from './fx/pulse.js';
import { initBackdrop } from './fx/backdrop.js';
import { initCollage } from './fx/collage.js';
import { initCut } from './fx/cut.js';

const SITE_SHAPE = { name: 's', titleSeparator: 's', chrome: {}, system: {}, errors: {}, gate: {}, perf: {}, counter: {} };

// Each feature starts on its own, so one failing leaves the rest working.
async function attempt(name, task) {
  try {
    await task();
  } catch (error) {
    console.error(`${name} failed to start`, error);
  }
}

async function start() {
  const raw = await loadJSON('config/site.json');
  if (raw?.errors) useErrorMessages(raw.errors);
  const site = check(raw, SITE_SHAPE, 'config/site.json');
  const navigation = check(await loadJSON('config/navigation.json'), { pages: 'a' }, 'config/navigation.json');
  const hasManifest = await loadManifest();
  const main = document.getElementById('main');

  await attempt('sound effects', initSfx);
  await attempt('analytics', async () => initAnalytics(site, await loadJSON('config/privacy.json')));
  await attempt('performance monitor', () => initPerformance(site.perf));
  await attempt('map', () => buildChrome(site, navigation.pages));
  await attempt('beat tracking', initPulse);
  await attempt('backdrop', initBackdrop);
  await attempt('collage', initCollage);
  await attempt('page cuts', initCut);
  const gate = openGate(site);

  await attempt('music', async () => {
    await initLibrary(hasManifest);
    await initPlayer();
    const deck = h('aside', { class: 'deck' });
    buildDeck(deck);
    document.body.append(deck);
  });
  await attempt('MOCK BOT', async () => {
    const animations = await loadJSON('config/animations.json');
    await bot.init(animations?.mockbot);
    on('page:show', ({ id, label }) => bot.arrive(id, label));
  });

  await gate;
  await attempt('pages', () => initRouter({ site, pages: navigation.pages, main }));
}

start().catch((error) => {
  console.error(error);
  report(error.message);
});
