import { compatible } from './solver.mjs';
import { days } from './demo.mjs';

export function buildPlan(groups) {
  if (!groups.length) throw Error('Add at least one course.');
  const sections = [], current = [], names = new Set(), ids = new Set();
  for (const item of groups) {
    const group = item.name.trim();
    if (!group || names.has(group.toLowerCase())) throw Error('Give each course or component a unique name.');
    names.add(group.toLowerCase());
    const codes = new Set();
    for (const row of item.rows) {
      const code = row.code.trim();
      if (!code || codes.has(code.toLowerCase())) throw Error(group + ' needs distinct section numbers.');
      codes.add(code.toLowerCase());
      if (!row.id || ids.has(row.id)) throw Error('Duplicate or missing section ID.');
      ids.add(row.id);
      const { start, end } = row;
      if (![start,end].every(Number.isInteger) || start < 0 || end > 1440 || start >= end ||
          !row.days.length || row.days.some(day => !days.includes(day))) {
        throw Error(group + ' ' + code + ' needs weekdays and an end time after its start.');
      }
      const section = { group, code, id: row.id, seats: row.full ? 0 : 1,
        meetings: row.days.map(day => ({day, start, end})) };
      if (row.link) {
        const partner = groups.find(g => g.rows.some(r => r.id === row.link));
        if (!partner || partner === item) throw Error('Update the linked section for ' + group + ' ' + code + '.');
        section.requires = { [partner.name.trim()]: [row.link] };
      }
      sections.push(section);
      if (item.selected === row.id) current.push(section);
    }
  }
  if (current.length !== groups.length) throw Error('Choose a primary section for every course.');
  for (const a of current) for (const b of current) {
    if (a !== b && !compatible(a,b)) throw Error(a.group + ' and ' + b.group +
      ' conflict. Check primary times and linked sections.');
  }
  return { sections, current };
}
