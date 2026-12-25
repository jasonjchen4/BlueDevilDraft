import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../src/plan.mjs';
import { repair } from '../src/solver.mjs';

const row = (id,code,start,link) => ({id,code,start,end:start+60,days:['Mon','Wed'],link});
const sample = () => [
  {name:'Lecture',selected:'a',rows:[row('a','001',540),row('b','002',600)]},
  {name:'Lab',selected:'c',rows:[row('c','001',660),row('d','002',720,'b')]}
];

test('repeated section codes are independent and links survive renaming', () => {
  const groups = sample();
  groups[0].name = 'New lecture';
  const {sections,current} = buildPlan(groups);
  assert.deepEqual(repair(sections,current,sections[3]).plan.map(s=>s.id),['b','d']);
  assert.equal(repair(sections,current,sections[3],{locked:new Set(['New lecture'])}),null);
});

test('invalid primary schedules and broken backups are rejected', () => {
  for (const change of [
    g => g[0].rows.pop(),
    g => g[1].selected = 'd',
    g => g[1].rows[0].start = 550,
    g => g[0].rows[1].days = [],
    g => g[0].rows[1].code = '001',
    g => g[1].name = ' lecture ',
    g => g[1].rows[1].end = 500
  ]) {
    const groups = sample();
    change(groups);
    assert.throws(() => buildPlan(groups));
  }
});
