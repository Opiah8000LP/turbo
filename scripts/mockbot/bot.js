// MOCK BOT: an animated sprite with a speech bubble. It lives in the corner,
// and can also perform in a second place (the rhyme game stage).

import { onFrame, transport } from '../core/clock.js';
import { on, emit } from '../core/bus.js';
import { h } from '../core/dom.js';
import { url } from '../core/base.js';
import { loadJSON } from '../core/config.js';
import { isStill } from '../core/perf.js';
import { prefs } from '../core/store.js';
import { sfx } from '../core/sfx.js';
import { lyricsFor } from '../lyrics/engine.js';
import { censor, initCensor } from './censor.js';
import { Brain } from './brain.js';

class View {
  constructor(animations, text) {
    this.animations = animations;
    this.sprite = h('img', { class: 'bot-sprite', alt: '', width: 128, height: 144, draggable: 'false' });
    this.bubble = h('p', { class: 'bot-bubble', hidden: true });
    this.button = h('button', { type: 'button', class: 'bot-body', 'aria-label': text.poke }, this.sprite);
    this.node = h('div', { class: 'bot' }, this.bubble, this.button);
    this.mood = '';
    this.frame = -1;
  }

  pose(mood, now) {
    const animation = this.animations[mood] ?? this.animations.idle;
    const frame = isStill() ? 0 : Math.floor((now / 1000) * animation.fps) % animation.frames;
    if (mood === this.mood && frame === this.frame) return;
    this.mood = mood;
    this.frame = frame;
    this.sprite.src = url(`assets/animations/mockbot/${mood}/${String(frame).padStart(2, '0')}.png`);
  }
}

class MockBot {
  async init(animations) {
    const config = (await loadJSON('config/mockbot.json')) ?? {};
    this.text = config.text ?? {};
    this.name = config.name ?? '';
    this.timing = { minGapSeconds: 6, holdSeconds: 5.5, idleSeconds: 45, singChance: 0.14, singWordsMin: 2, singWordsMax: 6, lyricCommentChance: 0.06, comboMilestones: [], ...config.timing };
    this.animations = { idle: { frames: 1, fps: 1 }, ...animations };
    this.brain = new Brain(config);
    initCensor(config.censor, this.text.censored);

    this.dock = this.createView();
    this.views = [this.dock];
    this.quiet = prefs.get('hush', false);
    this.speaking = 0;
    this.holding = 0;
    this.lastSaid = 0;
    this.lastActivity = performance.now();
    this.pokes = 0;
    this.lyrics = null;
    this.line = null;
    this.snippet = null;
    this.visited = new Set();

    const hush = h('button', { type: 'button', class: 'bot-hush', onclick: () => this.setQuiet(!this.quiet) });
    this.hushButton = hush;
    this.dock.node.append(hush);
    this.dock.node.setAttribute('aria-label', this.name);
    this.dock.node.setAttribute('role', 'complementary');
    document.body.append(this.dock.node);
    this.setQuiet(this.quiet);
    this.listen();
    onFrame((time, delta, now) => this.tick(time, now));
  }

  createView() {
    const view = new View(this.animations, this.text);
    view.button.addEventListener('click', () => this.poke());
    view.bubble.setAttribute('aria-live', 'polite');
    return view;
  }

  // The newest view does the talking and singing.
  addView() {
    const view = this.createView();
    this.views.push(view);
    this.clear();
    return {
      node: view.node,
      remove: () => {
        this.views = this.views.filter((item) => item !== view);
        view.node.remove();
        this.snippet = null;
      },
    };
  }

  get view() {
    return this.views.at(-1);
  }

  get onStage() {
    return this.views.length > 1;
  }

  setQuiet(quiet) {
    this.quiet = quiet;
    if (quiet || prefs.get('hush') !== undefined) prefs.set('hush', quiet);
    this.hushButton.textContent = quiet ? this.text.unhush : this.text.hush;
    this.dock.node.classList.toggle('hushed', quiet);
    if (quiet) this.clear();
  }

  clear() {
    for (const view of this.views) view.bubble.hidden = true;
    this.holding = 0;
    this.speaking = 0;
  }

  show(content, { mood = 'talk', hold = this.timing.holdSeconds } = {}) {
    const { nodes, count } = censor(content);
    const view = this.view;
    view.bubble.classList.remove('singing');
    view.bubble.replaceChildren(...nodes);
    const popped = view.bubble.hidden;
    view.bubble.hidden = false;
    const now = performance.now();
    this.speaking = now + Math.min(2600, 300 + content.length * 35);
    // Narrow screens get shorter visits from the bubble.
    this.holding = now + hold * (window.innerWidth <= 760 ? 650 : 1000);
    this.lastSaid = now;
    this.mood = mood;
    sfx(count ? 'censor' : popped ? 'bot-pop' : 'bot-talk');
  }

  // `urgent` lines answer something the visitor did; others are rate limited.
  say(event, values = {}, { urgent = false, mood } = {}) {
    if (this.quiet && !urgent) return false;
    const now = performance.now();
    if (!urgent && now - this.lastSaid < this.timing.minGapSeconds * 1000) return false;
    const line = this.brain.line(event, values);
    if (!line) return false;
    this.snippet = null;
    this.show(line, { mood });
    return true;
  }

  poke() {
    this.pokes += 1;
    sfx('bot-poke');
    this.say(this.pokes % 7 === 0 ? 'pokeALot' : 'poke', {}, { urgent: true, mood: 'annoyed' });
  }

  answer(message, page) {
    const reply = this.brain.answer(message, { song: transport.playing ? transport.track?.title : '', page });
    if (!reply.plain) sfx('bot-talk');
    return reply;
  }

  arrive(page, label) {
    this.page = label;
    const again = this.visited.has(page) && this.say('return', {}, { urgent: true, mood: 'annoyed' });
    if (!again) this.say(`page:${page}`, {}, { urgent: true });
    this.visited.add(page);
  }

  async follow(track) {
    this.lyrics = null;
    this.line = null;
    this.snippet = null;
    const result = await lyricsFor(track);
    if (track !== transport.track || result.error) return;
    this.lyrics = result;
  }

  listen() {
    let announced = null;
    on('transport:track', ({ track }) => {
      announced = null;
      this.follow(track);
    });
    on('transport:play', ({ track }) => {
      if (this.onStage || !track || announced === track) return;
      announced = track;
      const event = track.upload ? 'music:startUpload' : !track.lyricsPath ? 'music:noLyrics' : 'music:start';
      this.say(event, { song: track.title }, { urgent: true });
    });
    on('transport:pause', () => {
      if (!this.onStage && !transport.audio.ended) this.say('music:pause', {}, { mood: 'annoyed' });
    });
    on('transport:ended', () => !this.onStage && this.say('music:ended'));
    on('transport:seek', () => {
      this.snippet = null;
      if (!this.onStage && transport.playing) this.say('music:seek', {}, { mood: 'annoyed' });
    });
    on('game:start', () => this.say('game:start', {}, { urgent: true }));
    on('game:combo', ({ combo }) => this.timing.comboMilestones.includes(combo) && this.flash('game:combo', { combo }));
    on('game:miss', ({ misses }) => misses % 6 === 1 && this.flash('game:miss', {}, 'annoyed'));
    on('game:break', () => this.flash('game:break', {}, 'annoyed'));
    on('game:pause', () => this.say('game:pause', {}, { urgent: true }));
    on('game:end', ({ ratio, grade }) => this.say(ratio >= 0.75 ? 'game:good' : 'game:bad', { grade }, { urgent: true }));
    on('upload:added', () => this.say('upload', {}, { urgent: true }));
    on('sticker:drop', () => this.say('sticker'));
    on('perf:lite', () => this.say('lite', {}, { urgent: true }));
    const stir = () => (this.lastActivity = performance.now());
    for (const type of ['pointerdown', 'keydown', 'scroll', 'pointermove']) window.addEventListener(type, stir, { passive: true });
  }

  // During the game, reactions share the bubble with the singing for a moment.
  flash(event, values, mood) {
    const line = this.brain.line(event, values);
    if (!line) return;
    this.show(line, { mood, hold: 1.8 });
    this.interrupt = this.holding;
  }

  sing(time, now) {
    if (!this.lyrics || !transport.playing || (this.quiet && !this.onStage)) return false;
    const line = this.lyrics.lineAt(time);
    if (line !== this.line) {
      this.line = line;
      this.snippet = null;
      if (line && !this.onStage) this.considerLine(line, now);
      if (line && this.onStage) this.snippet = { words: line.words, line };
    } else if (line && this.onStage && !this.snippet) {
      this.snippet = { words: line.words, line };
    }
    if (this.onStage && now < (this.interrupt ?? 0)) return false;
    if (!this.snippet) return false;

    const { words } = this.snippet;
    const timed = words.filter((word) => word.start != null);
    const first = timed[0];
    const last = timed.at(-1);
    if (!first || time < first.start - 0.05 || time > last.end + 0.35) {
      if (this.view.bubble.classList.contains('singing')) this.view.bubble.hidden = true;
      return false;
    }
    const sung = timed.filter((word) => time >= word.start).length;
    const active = this.lyrics.wordsAt(time);
    const signature = `${this.snippet.line.index}:${first.start}:${sung}:${active.length}`;
    const view = this.view;
    if (view.bubble.dataset.sung !== signature || view.bubble.hidden || !view.bubble.classList.contains('singing')) {
      view.bubble.dataset.sung = signature;
      view.bubble.classList.add('singing');
      view.bubble.replaceChildren(
        ...words.flatMap((word, i) => {
          const state = word.start == null || time < word.start ? 'waiting' : time < word.end ? 'now' : 'done';
          return [i && !word.joined ? ' ' : '', h('span', { class: `sung ${state}` }, censor(word.text).nodes)];
        }),
      );
      // Background vocals overlapping the lead get their own small row.
      const echo = active.filter((item) => item.line.background && item.line !== this.snippet.line);
      if (echo.length) view.bubble.append(h('small', {}, censor(`(${echo.map((item) => item.word.text).join(' ')})`).nodes));
      view.bubble.hidden = false;
    }
    this.holding = 0;
    return active.length > 0;
  }

  // Outside the game it only joins in now and then, for a few words.
  considerLine(line, now) {
    const { singChance, singWordsMin, singWordsMax, lyricCommentChance } = this.timing;
    if (now < this.holding) return;
    if (Math.random() < singChance) {
      const span = singWordsMin + Math.floor(Math.random() * Math.max(1, singWordsMax - singWordsMin + 1));
      const start = Math.floor(Math.random() * Math.max(1, line.words.length - span + 1));
      this.snippet = { words: line.words.slice(start, start + span), line };
    } else if (Math.random() < lyricCommentChance) {
      this.say('lyric', { line: line.text });
    }
  }

  tick(time, now) {
    const singing = this.sing(time, now);
    if (this.holding && now > this.holding) {
      for (const view of this.views) view.bubble.hidden = true;
      this.holding = 0;
    }
    if (!this.onStage && !transport.playing && now - this.lastActivity > this.timing.idleSeconds * 1000 && !document.hidden) {
      this.lastActivity = now;
      this.say('idle');
    }
    const blinking = now % 4200 < 180;
    const mood = singing ? 'sing' : now < this.speaking ? (this.mood === 'annoyed' ? 'annoyed' : 'talk') : blinking && !isStill() ? 'blink' : 'idle';
    this.view.pose(mood, now);
    if (this.onStage) this.dock.pose('idle', 0);
    this.view.node.classList.toggle('singing', singing);
    if (singing !== this.wasSinging) {
      this.wasSinging = singing;
      emit('bot:singing', { singing });
    }
  }
}

export const bot = new MockBot();
