import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sections, initial } from '../src/demo.mjs';
import { coverage } from '../src/coverage.mjs';

const current = initial.map(id => sections.find(s => s.id === id));
const find = (rows,group) => rows.find(row => row.held.group === group);

test('distinguishes missing, full and blocked alternatives from an open fit', () => {
  const rows = coverage(sections,current,new Set(['Design']));
  assert.equal(find(rows,'Seminar').summary,'No backups entered');
  assert.equal(find(rows,'Writing').summary,'All backups full');
  assert.equal(find(rows,'Design lab').summary,'Open backups blocked');
  assert.equal(find(rows,'Studio').count,2);
  assert.equal(find(rows,'Studio').moves,0);
  assert.deepEqual(rows.map(r => r.count), rows.map(r => r.count).sort((a,b)=>a-b));
});

test('simulating loss ignores only the lost lock and preserves the original settings', () => {
  const locks = new Set(['Design lab']);
  const lab = find(coverage(sections,current,locks),'Design lab');
  assert.equal(lab.count,1);
  assert.equal(lab.moves,2);
  assert.deepEqual([...locks],['Design lab']);
  locks.add('Algorithms');
  assert.equal(find(coverage(sections,current,locks),'Design lab').count,0);
});
