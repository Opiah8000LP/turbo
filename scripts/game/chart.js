// Turns onsets into a playable note chart for one difficulty.

export function buildChart(onsets, difficulty, duration = Infinity) {
  const { lanes, minGap, keep, chords } = difficulty;
  const usable = onsets.filter((onset) => onset.time > 0.6 && onset.time < duration - 0.1);
  const ranked = [...usable].sort((a, b) => b.strength - a.strength || a.time - b.time);
  const wanted = Math.ceil(ranked.length * keep);

  // Strongest first, skipping any that crowd one already taken.
  const taken = [];
  for (const onset of ranked) {
    if (taken.length >= wanted) break;
    let low = 0;
    let high = taken.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (taken[middle].time < onset.time) low = middle + 1;
      else high = middle;
    }
    const crowded = (taken[low] && taken[low].time - onset.time < minGap) || (taken[low - 1] && onset.time - taken[low - 1].time < minGap);
    if (!crowded) taken.splice(low, 0, onset);
  }

  // Lanes follow pitch: the darkest sounds sit left, the brightest right.
  // Ranking (rather than raw frequency) keeps every lane in use.
  const order = taken.map((onset, i) => i).sort((a, b) => taken[a].centroid - taken[b].centroid || a - b);
  const laneFor = new Array(taken.length);
  order.forEach((index, position) => (laneFor[index] = Math.floor((position * lanes) / taken.length)));

  const strengths = taken.map((onset) => onset.strength).sort((a, b) => b - a);
  const chordFloor = chords ? strengths[Math.floor(strengths.length * chords)] ?? Infinity : Infinity;

  const notes = [];
  let previous = { lane: -1, time: -1 };
  taken.forEach((onset, i) => {
    let lane = laneFor[i];
    // No impossible same-key repeats in quick succession.
    if (lane === previous.lane && onset.time - previous.time < 0.22) lane = (lane + 1) % lanes;
    notes.push({ time: onset.time, lane });
    if (onset.strength > chordFloor) {
      let partner = lanes - 1 - lane;
      if (partner === lane) partner = (lane + 1) % lanes;
      notes.push({ time: onset.time, lane: partner });
    }
    previous = { lane, time: onset.time };
  });
  return notes;
}
