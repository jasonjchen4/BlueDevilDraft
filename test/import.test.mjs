import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSections } from '../src/import.mjs';

const lecture = '001 - LEC (1001) MoWe 9:30 am 9:30 am 10:45 am 10:45 am 01/08 - 04/24 Waitlisted 5/5 Open 0/30 Waitlist, 5 of 5 waitlist seats available. 0 of 30 seats available';
const lab = '02L – LAB (1002) Fr 12:00 pm 1:20 pm 01/08 - 04/24 Open 4/20';

test('pasted rows separate components, deduplicate times and ignore waitlist seats', () => {
  assert.deepEqual(parseSections(lecture + '\n' + lab), [
    {component:'Lecture',code:'001',days:['Mon','Wed'],start:570,end:645,full:true},
    {component:'Lab',code:'02L',days:['Fri'],start:720,end:800,full:false}
  ]);
});

test('fail the entire paste when a detected row cannot be interpreted safely', () => {
  for (const invalid of [lecture,lab.replace('LAB','SEM'),lab.replace('Fr','Sa'),
    lab.replace('Fr','Fr Tu'),lab.replace('1:20','1:61'),lab.replace('01/08','03/08'),
    lab.replace('Open','Waitlisted'),lab.replace('4/20','21/20'),lab+' 0 of 20 seats available']) {
    assert.throws(() => parseSections(lecture + '\n' + invalid));
  }
  assert.throws(() => parseSections('just a course title'));
});
