import { repair } from './solver.mjs';

// Simulate losing each current section separately. A lock on that section
// cannot preserve a lost seat, but every other lock must still hold.
export function coverage(sections, current, locked) {
  return current.map(held => {
    const remaining = new Set(locked);
    remaining.delete(held.group);
    const alternatives = sections.filter(s => s.group === held.group && s.id !== held.id);
    const open = alternatives.filter(s => s.seats > 0);
    const feasible = open.map(section => ({
      section, result: repair(sections, current, section, { locked: remaining, openOnly: true })
    })).filter(item => item.result).sort((a,b) => a.result.moves - b.result.moves);
    const count = feasible.length;
    const moves = feasible[0]?.result.moves;
    let summary;
    if (!alternatives.length) summary = 'No backups entered';
    else if (!open.length) summary = 'All backups full';
    else if (!count) summary = 'Open backups blocked';
    else summary = count + ' viable · ' + (moves ? 'Move ' + moves + ' more' : 'Direct fit');
    return { held, summary, count, moves };
  }).sort((a,b) => a.count - b.count || (b.moves ?? 0) - (a.moves ?? 0));
}
