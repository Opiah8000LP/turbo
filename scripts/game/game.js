// The rhyme game: menu, analysis, highway, scoring and results. Notes are timed
// against the shared transport, so what you hear is what is judged.

import { transport, onFrame } from '../core/clock.js';
import { on, emit } from '../core/bus.js';
import { h, img, fill, iconButton } from '../core/dom.js';
import { url } from '../core/base.js';
import { loadJSON, check } from '../core/config.js';
import { isStill } from '../core/perf.js';
import { prefs } from '../core/store.js';
import { sfx } from '../core/sfx.js';
import { library, addUploads } from '../music/library.js';
import { bot } from '../mockbot/bot.js';
import { analyseTrack } from './analyse.js';
import { buildChart } from './chart.js';

let open = false;

export async function openGame() {
  if (open) return;
  const config = check(await loadJSON('config/game.json'), { difficulties: 'a', text: {}, windows: {}, points: {}, laneColours: 'a', grades: 'a' }, 'config/game.json');
  if (!config.difficulties.length) return;
  open = true;
  new Game(config).showMenu();
}

class Game {
  constructor(config) {
    this.config = config;
    this.text = config.text;
    this.cleanups = [];
    this.stage = h('div', { class: 'game-stage', role: 'application', 'aria-label': this.text.title });
    this.panel = h('div', { class: 'game-panel' });
    this.dialog = h('dialog', { class: 'game', 'aria-label': this.text.title }, this.stage, this.panel);
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (this.state === 'playing' || this.state === 'count') this.pause();
      else if (this.state === 'paused') this.resume();
      else this.close();
    });
    document.body.append(this.dialog);
    this.dialog.showModal();
    this.previous = transport.track;
    transport.locked = true;
    transport.pause();
    this.botView = bot.addView();
    this.dialog.append(this.botView.node);
    this.state = 'menu';
  }

  close() {
    this.stopPlay();
    this.botView.remove();
    this.dialog.close();
    this.dialog.remove();
    transport.pause();
    transport.locked = false;
    open = false;
  }

  showPanel(...children) {
    this.panel.replaceChildren(...children);
    this.panel.hidden = false;
    this.panel.querySelector('[autofocus]')?.focus();
  }

  button(label, onclick, props = {}) {
    return h('button', { type: 'button', class: 'game-button', text: label, onclick: () => { sfx('button'); onclick(); }, ...props });
  }

  showMenu(message = '') {
    this.stopPlay();
    this.state = 'menu';
    const text = this.text;
    const songs = library.tracks.filter((track) => track.playable);
    const chosen = songs.find((track) => track.id === prefs.get('game.song')) ?? songs[0];

    const songList = h('select', { id: 'game-song' }, songs.map((track) => h('option', { value: track.id, selected: track === chosen, text: track.title })));
    const difficulty = prefs.get('game.difficulty', 'normal');
    const levels = h(
      'fieldset',
      { class: 'game-levels' },
      h('legend', { text: text.difficulty }),
      this.config.difficulties.map((level) => {
        const radio = h('input', { type: 'radio', name: 'level', value: level.id });
        radio.checked = level.id === difficulty;
        return h('label', {}, radio, h('b', { text: level.label }), h('small', { text: fill(text.lanes, { count: level.lanes }) }));
      }),
    );
    const file = h('input', { type: 'file', accept: '.mp3,audio/mpeg', id: 'game-upload', class: 'visually-hidden' });
    file.addEventListener('change', async () => {
      const { added, rejected } = await addUploads([...file.files]);
      if (added.length) {
        prefs.set('game.song', added[0].id);
        emit('upload:added');
      }
      this.showMenu(rejected.join(' '));
    });
    const offset = h('input', { type: 'range', id: 'game-offset', min: -200, max: 200, step: 5, value: prefs.get('game.offset', 0) });
    const offsetValue = h('output', { text: String(offset.value) });
    offset.addEventListener('input', () => {
      prefs.set('game.offset', Number(offset.value));
      offsetValue.textContent = offset.value;
    });

    const start = this.button(text.start, () => {
      const level = this.config.difficulties.find((item) => item.id === levels.querySelector(':checked')?.value) ?? this.config.difficulties[0];
      const track = songs.find((item) => item.id === songList.value);
      prefs.set('game.song', track.id);
      prefs.set('game.difficulty', level.id);
      this.prepare(track, level);
    }, { disabled: !songs.length, autofocus: songs.length > 0 });

    this.showPanel(
      iconButton('close', text.quit, () => this.close(), 'game-close'),
      h('h2', { text: text.title }),
      h('p', { text: text.intro }),
      songs.length ? h('p', { class: 'game-field' }, h('label', { for: 'game-song', text: text.song }), songList) : h('p', { text: text.noSongs }),
      levels,
      start,
      h('p', { class: 'game-field' }, h('label', { for: 'game-upload', class: 'game-button quiet', text: text.upload }), file),
      h('p', { class: 'game-field' }, h('label', { for: 'game-offset', text: text.offset }), offset, offsetValue),
      h('p', { class: 'game-fine', text: `${text.offsetHelp} ${text.estimate}` }),
      h('p', { class: 'game-fine', role: 'status', text: message }),
    );
  }

  async prepare(track, level) {
    this.state = 'loading';
    const bar = h('progress', { max: 1, value: 0, 'aria-label': this.text.analysing });
    this.showPanel(h('h2', { text: this.text.analysing }), h('p', { text: track.title }), bar, this.button(this.text.quit, () => this.showMenu(), { autofocus: true }));
    const ticket = (this.ticket = {});
    try {
      const analysis = await analyseTrack(track, (value) => (bar.value = value));
      if (ticket !== this.ticket || this.state !== 'loading' || !open) return;
      const notes = buildChart(analysis.onsets, level, analysis.duration);
      if (notes.length < 8) return this.showMenu(this.text.tooQuiet);
      await transport.load(track);
      this.run = { track, level, notes, bpm: analysis.bpm };
      this.start();
    } catch (error) {
      console.error(error);
      if (ticket === this.ticket && open) this.showMenu(this.text.failed);
    }
  }

  start() {
    this.stopPlay();
    const { notes, level } = this.run;
    for (const note of notes) note.state = null;
    Object.assign(this, { score: 0, combo: 0, maxCombo: 0, misses: 0, weight: 0, judged: 0, next: 0, flashes: [], judgement: '', judgedAt: 0 });
    this.pressed = new Array(level.lanes).fill(false);
    this.panel.hidden = true;

    const text = this.text;
    const canvas = h('canvas', { 'aria-label': text.canvas, role: 'img' });
    const score = h('b', { text: '0' });
    const combo = h('b', { text: '0' });
    const accuracy = h('b', { text: '100%' });
    const stat = (label, value) => h('p', {}, h('span', { text: label }), value);
    this.hud = { score, combo, accuracy };
    this.canvas = canvas;
    this.judgementNode = h('p', { class: 'game-judgement', 'aria-live': 'off' });
    this.stage.replaceChildren(
      canvas,
      h('div', { class: 'game-hud' }, stat(text.score, score), stat(text.combo, combo), stat(text.accuracy, accuracy)),
      this.judgementNode,
      iconButton('pause', text.pause, () => this.pause(), 'game-pause'),
    );

    const laneAt = (event) => {
      const box = canvas.getBoundingClientRect();
      return Math.max(0, Math.min(level.lanes - 1, Math.floor(((event.clientX - box.left) / box.width) * level.lanes)));
    };
    const touches = new Map();
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const lane = laneAt(event);
      touches.set(event.pointerId, lane);
      this.press(lane);
    });
    const lift = (event) => {
      if (touches.has(event.pointerId)) this.pressed[touches.get(event.pointerId)] = false;
      touches.delete(event.pointerId);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);

    const keydown = (event) => {
      const lane = level.keys.indexOf(event.code);
      if (lane >= 0) {
        event.preventDefault();
        if (!event.repeat) this.press(lane);
      }
    };
    const keyup = (event) => {
      const lane = level.keys.indexOf(event.code);
      if (lane >= 0) this.pressed[lane] = false;
    };
    const hidden = () => document.hidden && this.pause();
    this.dialog.addEventListener('keydown', keydown);
    this.dialog.addEventListener('keyup', keyup);
    document.addEventListener('visibilitychange', hidden);
    const resize = new ResizeObserver(() => {
      const density = Math.min(window.devicePixelRatio || 1, isStill() ? 1 : 1.75);
      canvas.width = Math.round(canvas.clientWidth * density);
      canvas.height = Math.round(canvas.clientHeight * density);
    });
    resize.observe(canvas);
    this.sprites = [0, 1, 2, 3, 4].map((i) => Object.assign(new Image(), { src: url(`assets/animations/effects/burst/0${i}.png`) }));

    this.cleanups = [
      () => this.dialog.removeEventListener('keydown', keydown),
      () => this.dialog.removeEventListener('keyup', keyup),
      () => document.removeEventListener('visibilitychange', hidden),
      () => resize.disconnect(),
      on('transport:ended', () => this.finish()),
      // A headset button or the OS pausing playback pauses the game too.
      on('transport:pause', () => this.state === 'playing' && !transport.audio.ended && this.pause()),
      onFrame((time, delta, now) => this.frame(time, now)),
    ];
    transport.seek(0);
    emit('game:start');
    this.dialog.focus();
    this.countIn();
  }

  countIn() {
    this.state = 'count';
    this.countEnd = performance.now() + 3000;
    this.lastCount = 0;
  }

  stopPlay() {
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups = [];
    this.stage.replaceChildren();
  }

  pause() {
    if (this.state !== 'playing' && this.state !== 'count') return;
    this.state = 'paused';
    transport.pause();
    this.pressed.fill(false);
    sfx('game-pause');
    emit('game:pause');
    this.showPanel(
      h('h2', { text: this.text.paused }),
      this.button(this.text.resume, () => this.resume(), { autofocus: true }),
      this.button(this.text.restart, () => this.start()),
      this.button(this.text.quit, () => this.showMenu()),
    );
  }

  resume() {
    this.panel.hidden = true;
    this.dialog.focus();
    this.countIn();
  }

  judge(kind, note) {
    const { points, comboStep, maxMultiplier } = this.config;
    note.state = kind;
    this.judged += 1;
    this.judgement = this.text[kind];
    this.judgedAt = performance.now();
    this.judgementNode.textContent = this.judgement;
    this.judgementNode.dataset.kind = kind;
    this.judgementNode.getAnimations().forEach((animation) => animation.cancel());
    if (kind === 'miss') {
      this.misses += 1;
      if (this.combo >= 10) {
        sfx('game-combo-break');
        emit('game:break');
      } else {
        sfx('game-miss');
        emit('game:miss', { misses: this.misses });
      }
      this.combo = 0;
    } else {
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const multiplier = Math.min(maxMultiplier, 1 + Math.floor(this.combo / comboStep));
      this.score += points[kind] * multiplier;
      this.weight += points[kind] / points.perfect;
      this.flashes.push({ lane: note.lane, at: performance.now() });
      sfx(this.combo % 50 === 0 ? 'game-combo' : `game-hit-${kind}`);
      emit('game:combo', { combo: this.combo });
    }
    this.hud.score.textContent = String(this.score);
    this.hud.combo.textContent = String(this.combo);
    this.hud.accuracy.textContent = `${Math.round((this.weight / this.judged) * 100)}%`;
  }

  songTime(time) {
    return time - prefs.get('game.offset', 0) / 1000;
  }

  press(lane) {
    this.pressed[lane] = true;
    if (this.state !== 'playing') return;
    const time = this.songTime(transport.time);
    const { windows } = this.config;
    let best = null;
    for (let i = this.next; i < this.run.notes.length; i++) {
      const note = this.run.notes[i];
      if (note.time - time > windows.ok) break;
      if (note.lane === lane && !note.state && Math.abs(note.time - time) <= windows.ok) {
        if (!best || Math.abs(note.time - time) < Math.abs(best.time - time)) best = note;
      }
    }
    if (!best) return;
    const error = Math.abs(best.time - time);
    this.judge(error <= windows.perfect ? 'perfect' : error <= windows.good ? 'good' : 'ok', best);
  }

  frame(time, now) {
    if (this.state === 'count') {
      const left = Math.ceil((this.countEnd - now) / 1000);
      if (left > 0 && left !== this.lastCount) {
        this.lastCount = left;
        this.judgementNode.textContent = String(left);
        this.judgementNode.dataset.kind = 'count';
        sfx('game-count');
      }
      if (now >= this.countEnd) {
        this.state = 'playing';
        this.judgementNode.textContent = '';
        transport.play();
      }
    }
    const songTime = this.songTime(time);
    if (this.state === 'playing') {
      const { notes } = this.run;
      while (this.next < notes.length && (notes[this.next].state || songTime - notes[this.next].time > this.config.windows.ok)) {
        if (!notes[this.next].state) this.judge('miss', notes[this.next]);
        this.next += 1;
      }
      if (this.next >= notes.length && time > notes.at(-1).time + 3) this.finish();
      if (now - this.judgedAt > 600 && this.judgementNode.textContent) this.judgementNode.textContent = '';
    }
    if (this.state !== 'results') this.draw(songTime, now);
  }

  draw(time, now) {
    const canvas = this.canvas;
    const { width, height } = canvas;
    if (!width) return;
    const context = canvas.getContext('2d');
    const { level, notes } = this.run;
    const { lanes, approach } = level;
    const colours = this.config.laneColours;
    const lineY = height * 0.84;
    const still = isStill();
    // The highway narrows towards the horizon; `depth` runs 0 (far) to 1 (line).
    const top = height * 0.06;
    const place = (lane, depth) => {
      const eased = depth * depth * 0.6 + depth * 0.4;
      const spread = 0.34 + 0.66 * eased;
      const laneWidth = (width * 0.98 * spread) / lanes;
      return { x: width / 2 + (lane + 0.5 - lanes / 2) * laneWidth, y: top + (lineY - top) * eased, w: laneWidth };
    };

    context.clearRect(0, 0, width, height);
    context.lineWidth = Math.max(1, width / 900);
    context.strokeStyle = 'rgba(238,238,232,.4)';
    for (let edge = 0; edge <= lanes; edge++) {
      context.beginPath();
      for (let step = 0; step <= 12; step++) {
        const point = place(edge - 0.5, step / 10);
        context[step ? 'lineTo' : 'moveTo'](point.x, point.y);
      }
      context.stroke();
    }
    // Beat lines, spaced from the estimated tempo.
    const beat = 60 / (this.run.bpm || 120);
    const phase = notes[0].time % beat;
    for (let t = Math.ceil((time - phase) / beat) * beat + phase; t < time + approach; t += beat) {
      const depth = 1 - (t - time) / approach;
      const left = place(-0.5, depth);
      const right = place(lanes - 0.5, depth);
      context.beginPath();
      context.moveTo(left.x, left.y);
      context.lineTo(right.x, right.y);
      context.stroke();
    }

    for (let lane = 0; lane < lanes; lane++) {
      const target = place(lane, 1);
      const colour = colours[lane % colours.length];
      const size = Math.min(target.w * 0.42, height * 0.05);
      context.strokeStyle = colour;
      context.fillStyle = colour;
      context.lineWidth = Math.max(2, width / 420);
      context.beginPath();
      context.arc(target.x, target.y, size, 0, Math.PI * 2);
      if (this.pressed[lane]) context.fill();
      else context.stroke();
      context.fillStyle = '#EEEEE8';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = `${Math.round(Math.min(target.w * 0.3, height * 0.032))}px DotGothic16, monospace`;
      context.fillText(level.labels[lane], target.x, lineY + size + height * 0.035);
    }

    // Notes are splinters: four uneven points, one colour per lane.
    for (let i = Math.max(0, this.next - lanes); i < notes.length; i++) {
      const note = notes[i];
      const ahead = note.time - time;
      if (ahead > approach) break;
      if (note.state && note.state !== 'miss') continue;
      if (ahead < -0.3) continue;
      const { x, y, w } = place(note.lane, 1 - ahead / approach);
      const half = Math.min(w * 0.46, height * 0.085);
      context.fillStyle = note.state === 'miss' ? '#55555c' : colours[note.lane % colours.length];
      context.beginPath();
      context.moveTo(x - half, y);
      context.lineTo(x - half * 0.18, y - half * 0.34);
      context.lineTo(x + half * 0.12, y - half * 0.6);
      context.lineTo(x + half * 0.3, y - half * 0.2);
      context.lineTo(x + half, y + half * 0.06);
      context.lineTo(x + half * 0.1, y + half * 0.42);
      context.closePath();
      context.fill();
    }

    this.flashes = this.flashes.filter((flash) => now - flash.at < 160);
    if (!still) {
      for (const flash of this.flashes) {
        const sprite = this.sprites[Math.max(0, Math.min(4, Math.floor((now - flash.at) / 32)))];
        const target = place(flash.lane, 1);
        const size = Math.min(target.w * 2, height * 0.26);
        if (sprite.complete && sprite.naturalWidth) context.drawImage(sprite, target.x - size / 2, target.y - size / 2, size, size);
      }
    }
  }

  finish() {
    if (this.state !== 'playing') return;
    for (const note of this.run.notes) if (!note.state) this.judge('miss', note);
    this.state = 'results';
    transport.pause();
    const { track, level, notes, bpm } = this.run;
    const ratio = notes.length ? this.weight / notes.length : 0;
    const grade = this.config.grades.find(([floor]) => ratio >= floor)?.[1] ?? '';
    const key = `game.best.${level.id}.${track.id}`;
    const best = prefs.get(key, 0);
    if (this.score > best) prefs.set(key, this.score);
    const text = this.text;
    const counts = { perfect: 0, good: 0, ok: 0, miss: 0 };
    for (const note of notes) counts[note.state] += 1;
    const row = (label, value) => [h('dt', { text: label }), h('dd', { text: String(value) })];
    this.stopPlay();
    sfx('game-results');
    emit('game:end', { ratio, grade });
    this.showPanel(
      h('h2', { text: text.results }),
      h('p', { class: 'game-grade', 'aria-label': `${text.grade} ${grade}`, text: grade }),
      h('p', { text: this.score > best ? text.newBest : fill(text.best, { score: best }) }),
      h('dl', {}, row(text.score, this.score), row(text.accuracy, `${Math.round(ratio * 100)}%`), row(text.maxCombo, this.maxCombo), Object.entries(counts).flatMap(([kind, count]) => row(text[kind], count))),
      h('p', { class: 'game-fine', text: `${track.title}. ${fill(text.notes, { count: notes.length, bpm: Math.round(bpm) })}` }),
      this.button(text.again, () => this.start(), { autofocus: true }),
      this.button(text.menu, () => this.showMenu()),
      this.button(text.quit, () => this.close()),
    );
  }
}
