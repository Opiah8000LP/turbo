// Chooses lines. Each pool is shuffled and used up before any line repeats.

import { fill } from '../core/dom.js';

export class Brain {
  constructor(config) {
    this.events = config.events ?? {};
    this.tickets = config.tickets ?? { rules: [], fallback: [] };
    this.bags = new Map();
  }

  draw(key, pool) {
    if (!pool?.length) return null;
    let bag = this.bags.get(key);
    if (!bag?.length) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag.at(-1) === this.bags.get(`${key}:last`)) bag.unshift(bag.pop());
      this.bags.set(key, bag);
    }
    const line = bag.pop();
    this.bags.set(`${key}:last`, line);
    return line;
  }

  line(event, values) {
    const line = this.draw(event, this.events[event]);
    return line === null ? null : fill(line, values);
  }

  // First matching rule wins. A rule marked "plain" is checked before all others
  // and is delivered without the act.
  answer(message, values) {
    const words = ` ${message.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    const rules = [...this.tickets.rules].sort((a, b) => Boolean(b.plain) - Boolean(a.plain));
    const index = rules.findIndex(
      (rule) => (rule.when !== 'playing' || values.song) && rule.match.some((term) => words.includes(` ${term.replace(/[’']/g, '')} `)),
    );
    const rule = rules[index];
    const line = rule ? this.draw(`ticket:${index}`, rule.replies) : this.draw('ticket:fallback', this.tickets.fallback);
    return { text: fill(line ?? '', values), plain: Boolean(rule?.plain) };
  }
}
