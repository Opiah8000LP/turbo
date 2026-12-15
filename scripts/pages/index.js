// Page registry. Adding a page: a module here, a content file, an entry in
// config/navigation.json and a copy of one of the HTML files.

import * as introduction from './introduction.js';
import * as about from './about.js';
import * as interests from './interests.js';
import * as music from './music.js';
import * as creations from './creations.js';
import * as thoughts from './thoughts.js';
import * as memories from './memories.js';
import * as currently from './currently.js';
import * as interact from './interact.js';

export const pageRenderers = Object.fromEntries(
  Object.entries({ introduction, about, interests, music, creations, thoughts, memories, currently, interact }).map(([id, module]) => [id, module.render]),
);

const titled = { heading: 's' };

export const pageShapes = {
  introduction: { heading: 's', subheading: 's', who: titled, what: titled, expect: titled, personality: titled, known: { heading: 's', items: 'a' } },
  about: { heading: 's', personality: titled, values: { heading: 's', rows: 'a' }, curiosities: titled, philosophy: titled, likes: titled, dislikes: titled, creativity: titled },
  interests: { heading: 's', flyers: 'a' },
  music: { heading: 's', taste: titled, artists: titled, songs: titled, albums: titled, influences: titled, projects: titled, play: 's' },
  creations: { heading: 's', sections: 'a', showcase: 'a', unfinished: { heading: 's', items: 'a' } },
  thoughts: { heading: 's', opinions: titled, observations: titled, ideas: titled, questions: titled, understand: titled },
  memories: { heading: 's', cards: { heading: 's', card: 's' }, abandoned: { heading: 's', items: 'a' } },
  currently: { heading: 's', working: { heading: 's', items: 'a' }, slots: 'a' },
  interact: { heading: 's', bot: { heading: 's' }, stickers: { heading: 's' }, censor: { heading: 's' }, player: { heading: 's' } },
};
