// Allocate independent lanes within each connected cluster of overlapping meetings.
// Meetings that touch at an endpoint can reuse the same lane.
export function layoutDay(entries) {
  const ordered = [...entries].sort((a,b) => a.start - b.start || a.end - b.end);
  const output = [];
  let ends = [], boundary = -1, first = 0;
  function finish() {
    for (let i = first; i < output.length; i++) output[i].count = ends.length;
    first = output.length;
    ends = [];
  }
  for (const entry of ordered) {
    if (entry.start >= boundary) finish();
    let lane = ends.findIndex(end => end <= entry.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = entry.end;
    boundary = Math.max(boundary, entry.end);
    output.push({ ...entry, lane });
  }
  finish();
  return output;
}

export function describe(result, current) {
  if (!result) return { status: 'Blocked', tone: 'blocked' };
  const full = result.plan.some(s => !current.includes(s) && !s.seats);
  const cost = result.moves ? '+' + result.moves + (result.moves === 1 ? ' move' : ' moves') : 'Fits';
  return { status: full ? 'Full · ' + cost : cost,
    tone: full ? 'full' : result.moves ? 'indirect' : 'direct' };
}

export function rank(results, current, preference) {
  const keyed = results.map(entry => {
    const { result, section } = entry;
    const moves = result?.moves ?? Infinity;
    const full = Number(describe(result, current).tone === 'full');
    const start = Math.min(...section.meetings.map(m => m.start));
    const priority = preference === 'early' ? start : preference === 'late' ? -start : 0;
    return {entry, moves, full, priority};
  });
  keyed.sort((a,b) => a.moves - b.moves || a.full - b.full || a.priority - b.priority);
  return keyed.map(item => item.entry);
}
