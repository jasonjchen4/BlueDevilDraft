import { repair, explainBlock } from './solver.mjs';
import { setupEditor } from './editor.mjs';
import { sections as demo, initial, days } from './demo.mjs';

let sections = demo;
let editor;
const label = s => s.code ?? s.id;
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
  const times = sections.flatMap(s => s.meetings);
  const first = Math.min(8, ...times.map(m => Math.floor(m.start / 60)));
  const last = Math.max(18, ...times.map(m => Math.ceil(m.end / 60)));
  for (let h = first; h < last; h++) add(hours, 'small', h + ':00');
  for (const day of days) {
    const col = add(week, 'div', '');
    col.className = 'day';
    col.style.height = (last - first) * 52 + 'px';
    plan.forEach((section, i) => {
      for (const m of section.meetings.filter(m => m.day === day)) {
        const text = section.group + ' ' + label(section) + '\n' + clock(m.start) + '–' + clock(m.end);
        const block = add(col, 'button', text, () => select(section.group));
        block.title = text;
        block.style.top = (m.start - first * 60) * 100 / ((last - first) * 60) + '%';
        block.style.height = (m.end - m.start) * 100 / ((last - first) * 60) + '%';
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
    const option = add(el('group'), 'option', s.group + ' · ' + label(s));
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
    const row = add(list, 'button', label(section) + ' · ' + slot(section), () => {
      target = section.id;
      before = false;
      render();
    });
    row.disabled = !result;
    row.setAttribute('aria-pressed', String(target === section.id && !!result));
    const cost = !result ? 'Blocked' : result.moves ? 'Move ' + result.moves + ' more' : 'Fits directly';
    add(row, 'small', cost + ' · ' + (section.seats ? (section.code ? 'Open' : section.seats + ' open') : 'Full'));
    if (!result) {
      const reason = add(row, 'span', explainBlock(sections, current, section, { locked, openOnly }));
      reason.className = 'reason';
    }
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
    add(el('changes'), 'div', s.group + ' ' + label(current[i]) + ' → ' + label(s));
  });
  for (const s of choice?.plan ?? []) {
    for (const [partner, ids] of Object.entries(s.requires ?? {})) {
      if (!changed.has(s.group) && !changed.has(partner)) continue;
      add(el('changes'), 'small', (s.code ? s.group + ' ' : '') + label(s) + ' requires ' + partner + ' ' + ids.map(id => label(get(id))).join(' or ') + '.');
    }
  }
  for (const section of choice?.plan ?? []) {
    if (!current.includes(section) && !section.seats) {
      const warning = add(el('changes'), 'div', section.group + ' ' + label(section) + ' is full. This is a what-if plan.');
      warning.className = 'warning';
    }
  }
  el('apply').disabled = !choice || before;
  el('apply').onclick = () => {
    undo.push(current);
    current = choice.plan;
    editor?.update(current);
    select(active);
  };
}

el('group').onchange = event => select(event.target.value);
el('open').onchange = () => { before = false; render(); };
el('compare').onclick = () => { before = !before; render(); };
el('undo').onclick = () => { current = undo.pop(); editor?.update(current); select(active); };
if (el('editor')?.showModal) {
  editor = setupEditor(plan => {
    sections = plan.sections;
    current = plan.current;
    locked.clear();
    undo.length = 0;
    el('source').textContent = 'My schedule · Saved in this browser';
    el('edit').textContent = 'Edit schedule';
    el('reset').textContent = 'Delete schedule';
    el('open').checked = false;
    select(current[0].group);
  });
  el('reset').onclick = editor.clear;
}
render();
