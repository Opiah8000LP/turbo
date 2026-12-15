// Reads a LyricForge project (validated by LyricForge's own normalizeProject)
// and answers "what is being sung at time t". Nothing is retimed; answers come
// straight from each word's start and end, so seeking cannot cause drift.

import { loadJSON } from '../core/config.js';
import { normalizeProject, isTimed, wordsToText } from '../lyricforge/model.js';

const LOOKAHEAD = 0.12; // same early line switch as LyricForge's renderer

export class LyricTrack {
  constructor(project) {
    this.project = project;
    this.lines = [];
    this.words = [];
    project.lines.forEach((line, index) => {
      const timed = line.words.filter(isTimed);
      if (!timed.length) return;
      const entry = {
        index,
        background: line.background,
        words: line.words,
        text: wordsToText(line.words),
        start: Math.min(...timed.map((word) => word.start)),
        end: Math.max(...timed.map((word) => word.end)),
      };
      this.lines.push(entry);
      for (const word of timed) this.words.push({ word, line: entry });
    });
    this.lines.sort((a, b) => a.start - b.start);
    this.words.sort((a, b) => a.word.start - b.word.start);
    this.longest = this.words.reduce((most, { word }) => Math.max(most, word.end - word.start), 0);
  }

  // Index of the last item whose start is at or before `time`.
  static before(items, time, startOf) {
    let low = 0;
    let high = items.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (startOf(items[middle]) <= time) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return found;
  }

  // Every word being sung, including background vocals that overlap the lead.
  wordsAt(time) {
    const active = [];
    for (let i = LyricTrack.before(this.words, time, (item) => item.word.start); i >= 0; i--) {
      const item = this.words[i];
      if (item.word.start < time - this.longest) break;
      if (time < item.word.end) active.unshift(item);
    }
    return active;
  }

  // The lead line on screen: the latest one that has started.
  lineAt(time) {
    for (let i = LyricTrack.before(this.lines, time + LOOKAHEAD, (line) => line.start); i >= 0; i--) {
      if (!this.lines[i].background) return this.lines[i];
    }
    return null;
  }

  // An instrumental break, using the project's own minimum gap.
  gapAt(time) {
    const next = LyricTrack.before(this.lines, time, (line) => line.start) + 1;
    const upcoming = this.lines[next];
    if (!upcoming) return null;
    let from = 0;
    for (let i = 0; i < next; i++) from = Math.max(from, this.lines[i].end);
    if (time < from || upcoming.start - from < this.project.style.interludeMinGap) return null;
    return { start: from, end: upcoming.start };
  }
}

const loaded = new Map();

// Resolves to a LyricTrack, or { error: 'none' | 'broken' }.
export function lyricsFor(track) {
  if (!track?.lyricsPath) return Promise.resolve({ error: 'none' });
  if (!loaded.has(track.lyricsPath)) {
    loaded.set(
      track.lyricsPath,
      loadJSON(track.lyricsPath).then((data) => {
        if (!data) return { error: 'broken' };
        const parsed = new LyricTrack(normalizeProject(data.project ?? data));
        return parsed.words.length ? parsed : { error: 'broken' };
      }),
    );
  }
  return loaded.get(track.lyricsPath);
}
