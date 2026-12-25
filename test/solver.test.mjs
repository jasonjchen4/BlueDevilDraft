import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sections, initial } from '../src/demo.mjs';
import { repair, overlaps, compatible, explainBlock } from '../src/solver.mjs';

const get = id => sections.find(s => s.id === id);
const current = initial.map(get);
const swap = (id, settings) => repair(sections, current, get(id), settings);

test('an open replacement may leave full held sections alone', () => {
  assert.equal(swap('W2', { openOnly: true }), null);
  assert.equal(swap('A2', { openOnly: true }).moves, 0);
  assert.equal(swap('S4').moves, 0);
});

test('S2 has a one-move repair, or a three-move cascade with open seats only', () => {
  assert.deepEqual(swap('S2').plan.map(s => s.id), ['S2','L3','A1','W1','D1','R1']);
  const plan = swap('S2', { openOnly: true });
  assert.equal(plan.moves, 3);
  assert.deepEqual(plan.plan.map(s => s.id), ['S2','L2','A2','W1','D2','R1']);
  assert.equal(swap('S2', { locked: new Set(['Design lab']) }), null);
  assert.equal(swap('S2', { excluded: new Set(['L2','L3']) }), null);
  assert.equal(swap('S2', { locked: new Set(['Studio']) }), null);
});

test('adjacent meetings are allowed, including a second weekday', () => {
  assert.equal(overlaps(get('S5'),get('W2')),false);
  assert.equal(overlaps(get('S3'),get('W1')),true);
});

// Independent oracle checks every complete choice with a minute-by-minute timetable.
function reference(target, openOnly, locked) {
  let min = Infinity;
  function visit(i, plan) {
    if (i === current.length) {
      for (const s of plan) {
        for (const [group, permitted] of Object.entries(s.requires ?? {})) {
          if (!plan.some(other => other.group === group && permitted.includes(other.id))) return;
        }
      }
      const occupied = new Set();
      for (const s of plan) for (const m of s.meetings) {
        for (let t = m.start; t < m.end; t++) {
          const key = m.day + t;
          if (occupied.has(key)) return;
          occupied.add(key);
        }
      }
      min = Math.min(min, plan.filter((s, j) => s !== current[j] && s !== target).length);
      return;
    }
    const old = current[i];
    for (const s of sections) {
      if (s.group !== old.group || (s.group === target.group && s !== target)) continue;
      if (s !== old && (locked.has(s.group) || (openOnly && !s.seats))) continue;
      visit(i + 1, [...plan, s]);
    }
  }
  visit(0, []);
  return min;
}

test('every alternative matches exhaustive search with each lock and availability filter', () => {
  for (const target of sections.filter(s => !current.includes(s))) {
    for (const openOnly of [false,true]) {
      for (const group of [null,...current.map(s => s.group)]) {
        const locked = new Set(group ? [group] : []);
        const actual = swap(target.id, { openOnly, locked });
        assert.equal(actual?.moves ?? Infinity, reference(target, openOnly, locked), target.id);
      }
    }
  }
});

test('a lab can require a lecture even when meeting times do not overlap', () => {
  assert.equal(overlaps(get('L2'), get('D1')), false);
  assert.equal(compatible(get('D1'), get('L2')), false);
  assert.equal(compatible(get('L2'), get('D1')), false);
  assert.equal(compatible(get('L2'), get('D2')), true);
  assert.equal(swap('L2', { locked: new Set(['Design']) }), null);
  assert.equal(swap('S2', { openOnly: true, locked: new Set(['Design']) }), null);
});

test('unavailable or missing required partners cannot silently pass', () => {
  const target = { ...get('S4'), requires: { Missing: ['Z'] } };
  assert.equal(repair(sections, current, target), null);
  assert.equal(swap('L2', { excluded: new Set(['D2']) }), null);
  assert.equal(swap('L2', { favorites: new Set(['D1']) }).plan.includes(get('D2')), true);
});

test('a flexible lab keeps a locked lecture when that lecture is allowed', () => {
  const locked = new Set(['Design']);
  for (const requires of [undefined, { Design: ['D2', 'D1'] }]) {
    const lab = { ...get('L2'), requires };
    const result = repair(sections, current, lab, { locked });
    assert.ok(result.plan.includes(get('D1')));
    assert.equal(result.moves, 1); // Only Algorithms conflicts with L2.
  }
});

test('blocked swaps give actionable advice for direct and cascading conflicts', () => {
  const why = (id, ...groups) => {
    const options = {openOnly: true, locked: new Set(groups)};
    assert.equal(swap(id, options), null);
    return explainBlock(sections, current, get(id), options);
  };
  assert.match(why('S2', 'Design lab'), /Unlock Design lab/);
  assert.match(why('S2', 'Design'), /Unlock Design to/);
  assert.match(why('S3'), /full section/);
  assert.match(why('S2', 'Design', 'Algorithms'), /full section/);
  assert.match(why('S3', 'Writing'), /other constraints/);
});

test('every suggested unlock or filter change actually unblocks the demo swap', () => {
  let suggestions = 0;
  for (let mask = 0; mask < 2 ** current.length; mask++) {
    const locked = new Set(current.filter((_, i) => mask & (1 << i)).map(s => s.group));
    for (const target of sections) {
      if (current.includes(target) || locked.has(target.group)) continue;
      for (const openOnly of [false, true]) {
        if (openOnly && !target.seats) continue;
        const options = { locked, openOnly };
        if (swap(target.id, options)) continue;
        const reason = explainBlock(sections, current, target, options);
        const unlock = reason.match(/^Unlock (.+) to make/);
        if (unlock) {
          const remaining = new Set(locked);
          assert.ok(remaining.delete(unlock[1]));
          assert.ok(swap(target.id, { locked: remaining, openOnly }));
          suggestions++;
        } else if (reason.includes('Turn off')) {
          assert.ok(openOnly && swap(target.id, { locked }));
          suggestions++;
        }
      }
    }
  }
  assert.ok(suggestions > 0);
});

test('equal-cost plans still compete on favorite sections', () => {
  const alternative = { ...get('L3'), id: 'L4', seats: 0 };
  const result = repair([...sections, alternative], current, get('S2'), {
    favorites: new Set(['L4'])
  });
  assert.equal(result.moves, 1);
  assert.equal(result.preferred, 1);
  assert.ok(result.plan.includes(alternative));
});

test('a component name inherited from Object is not a pairing rule', () => {
  assert.equal(compatible(get('L2'), { ...get('D2'), group: 'constructor' }), true);
});
