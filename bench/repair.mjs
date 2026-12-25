import { repair } from '../src/solver.mjs';
import assert from 'node:assert/strict';

// A long replacement forces seven current sections out of their morning slots.
// Six choices per affected group. In the impossible variant the last two groups
// have only mutually conflicting alternatives.
function fixture(blocked) {
  const make = (group,id,start,end) => ({group,id,seats:1,meetings:[{day:'Mon',start,end}]});
  const target = make('A','new',480,690);
  const current = [make('A','old',1200,1230)];
  const sections = [target];
  for (let i=0;i<7;i++) {
    const name = 'G'+i;
    current.push(make(name,name,480+i*30,510+i*30));
    for (let j=0;j<6;j++) {
      const start = 720 + (blocked && i===6 ? 5 : i)*60 + j*5;
      sections.push(make(name,name+'-'+j,start,start+30));
    }
  }
  return [...current,...sections];
}

for (const blocked of [false,true]) {
  const sections = fixture(blocked);
  const current = sections.slice(0,8);
  const times = [];
  for (let i=0;i<7;i++) {
    const start = performance.now();
    const result = repair(sections,current,sections[8]);
    times.push(performance.now()-start);
    assert.equal(result?.moves ?? null, blocked ? null : 7);
  }
  console.log(blocked ? 'Impossible' : 'Seven moves', times.sort((a,b)=>a-b)[3].toFixed(3), 'ms median');
}
