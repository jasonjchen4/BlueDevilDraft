import { repair } from './solver.mjs';
import { sections, initial, days } from './demo.mjs';

const el = id => document.getElementById(id);
const get = id => sections.find(s => s.id === id);
const clock = minutes => Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0');
const slot = s => s.meetings.map(m => m.day).join('/') + ' ' + clock(s.meetings[0].start);

function add(parent, tag, text, action) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (action) node.onclick = action;
  parent.append(node);
  return node;
}

let current = initial.map(get);
let active = 'Studio';
let target = 'S2';
let before = false;
const undo = [];
const locked = new Set();

function select(group) {
  active = group;
  target = null;
  before = false;
  render();
}

function calendar(plan) {
  const week = el('week');
  week.replaceChildren();
  add(week, 'div', '');
  for (const day of days) add(week, 'b', day);
  const hours = add(week, 'div', '');
  for (let h = 8; h < 18; h++) add(hours, 'small', h + ':00');
  for (const day of days) {
    const col = add(week, 'div', '');
    col.className = 'day';
    plan.forEach((section, i) => {
      for (const m of section.meetings.filter(m => m.day === day)) {
        const text = section.group + ' ' + section.id + '\n' + clock(m.start) + '–' + clock(m.end);
        const block = add(col, 'button', text, () => select(section.group));
        block.style.top = (m.start - 480) / 6 + '%';
        block.style.height = (m.end - m.start) / 6 + '%';
        if (section !== current[i]) block.className = section.id === target ? 'new' : 'moved';
        if (locked.has(section.group)) block.textContent += ' •';
      }
    });
  }
}

function render() {
  el('undo').disabled = !undo.length;
  el('group').replaceChildren();
  el('locks').replaceChildren();
  for (const s of current) {
    const option = add(el('group'), 'option', s.group + ' · ' + s.id);
    option.value = s.group;
    option.selected = active === s.group;
    const button = add(el('locks'), 'button', s.group, () => {
      if (locked.has(s.group)) locked.delete(s.group);
      else locked.add(s.group);
      before = false;
      render();
    });
    button.setAttribute('aria-pressed', String(locked.has(s.group)));
    button.setAttribute('aria-label', 'Lock ' + s.group);
  }
  const openOnly = el('open').checked;
  const candidates = sections.filter(s => s.group === active && !current.includes(s)
    && (!openOnly || s.seats > 0));
  const results = candidates.map(s => ({
    section: s, result: repair(sections, current, s, { locked, openOnly })
  })).sort((a,b) => (a.result?.moves ?? Infinity) - (b.result?.moves ?? Infinity));
  const list = el('results');
  list.replaceChildren();
  if (locked.has(active)) add(list, 'p', 'Unlock this class to replace it.');
  else if (!results.length) add(list, 'p', 'No other sections match these filters.');
  else for (const { section, result } of results) {
    const row = add(list, 'button', section.id + ' · ' + slot(section), () => {
      target = section.id;
      before = false;
      render();
    });
    row.disabled = !result;
    row.setAttribute('aria-pressed', String(target === section.id && !!result));
    const cost = !result ? 'Blocked' : result.moves ? 'Move ' + result.moves + ' more' : 'Fits directly';
    add(row, 'small', cost + ' · ' + (section.seats ? section.seats + ' open' : 'Full'));
  }
  const choice = results.find(item => item.section.id === target)?.result;
  el('title').textContent = choice && !before ? 'Swap preview' : 'Current week';
  el('compare').disabled = !choice;
  el('compare').textContent = before ? 'Show preview' : 'Before swap';
  calendar(choice && !before ? choice.plan : current);
  el('changes').replaceChildren();
  const changed = new Set();
  if (choice) choice.plan.forEach((s, i) => {
    if (s === current[i]) return;
    changed.add(s.group);
    add(el('changes'), 'div', s.group + ' ' + current[i].id + ' → ' + s.id);
  });
  for (const s of choice?.plan ?? []) {
    for (const [partner, ids] of Object.entries(s.requires ?? {})) {
      if (!changed.has(s.group) && !changed.has(partner)) continue;
      add(el('changes'), 'small', s.id + ' requires ' + partner + ' ' + ids.join(' or ') + '.');
    }
  }
  el('apply').disabled = !choice || before;
  el('apply').onclick = () => {
    undo.push(current);
    current = choice.plan;
    select(active);
  };
}

el('group').onchange = event => select(event.target.value);
el('open').onchange = () => { before = false; render(); };
el('compare').onclick = () => { before = !before; render(); };
el('undo').onclick = () => { current = undo.pop(); select(active); };
el('reset').onclick = () => location.reload();
render();
