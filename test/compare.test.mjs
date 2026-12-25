import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutDay, rank, describe } from '../src/compare.mjs';

test('connected overlaps reuse lanes and an adjacent cluster gets full width', () => {
  const entries = [[9,12],[9,10],[10,11],[10,12],[12,13]].map(([start,end]) => ({ start,end }));
  const blocks = layoutDay(entries);
  assert.deepEqual(blocks.map(b=>b.count), [3,3,3,3,1]);
  for (const a of blocks) for (const b of blocks) {
    if (a !== b && a.start < b.end && b.start < a.end) assert.notEqual(a.lane,b.lane);
  }
});

test('time preference breaks ties after extra moves and full sections', () => {
  const held = { seats: 0 };
  const item = (start, moves, seats=1) => {
    const section = { meetings: [{start}], seats };
    return { section, result: moves === null ? null : { moves, plan: [section,held] } };
  };
  const options = [item(12,1),item(11,0),item(9,0),item(13,0,0),item(15,null)];
  const starts = pref => rank(options,[held],pref).map(r=>r.section.meetings[0].start);
  assert.deepEqual(starts('early'),[9,11,13,12,15]);
  assert.deepEqual(starts('late'),[11,9,13,12,15]);
  assert.equal(describe(options[0].result,[held]).tone,'indirect');
  assert.equal(describe(options[0].result,[]).tone,'full');
  assert.equal(describe(null,[]).tone,'blocked');
});
