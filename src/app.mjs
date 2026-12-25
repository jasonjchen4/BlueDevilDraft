import { coverage } from './coverage.mjs';
import { layoutDay, describe, rank } from './compare.mjs';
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
let overview = false;
const undo = [];
const locked = new Set();

function select(group) {
  active = group;
  target = null;
  before = false;
  render();
}

function preview(section) {
  target = section.id;
  overview = false;
  before = false;
  render();
}

function calendar(plan, alternatives) {
  const week = el('week');
  week.replaceChildren();
  add(week, 'div', '');
  for (const day of days) add(week, 'b', day);
  const hours = add(week, 'div', '');
  const times = sections.flatMap(s => s.meetings);
  const first = Math.min(8, ...times.map(m => Math.floor(m.start / 60)));
  const last = Math.max(18, ...times.map(m => Math.ceil(m.end / 60)));
  for (let h = first; h < last; h++) add(hours, 'small', h + ':00');
  const widths = ['45px'];
  let minWidth = 45;
  for (const day of days) {
    const col = add(week, 'div', '');
    col.className = 'day';
    col.style.height = (last - first) * 52 + 'px';
    const entries = plan.map(section => ({ section }));
    if (overview) entries.push(...alternatives.map(item => ({ ...item, backup: true })));
    const meetings = entries.flatMap(entry => entry.section.meetings
      .filter(m => m.day === day).map(m => ({ ...entry, ...m })));
    const blocks = layoutDay(meetings);
    const lanes = Math.max(1, ...blocks.map(m => m.count));
    minWidth += Math.max(115, lanes * 90);
    widths.push('minmax(' + Math.max(115, lanes * 90) + 'px, 1fr)');
    for (const m of blocks) {
      const { section, backup, result, lane, count } = m;
      const { status, tone } = backup ? describe(result, current) : {};
      const range = clock(m.start) + '–' + clock(m.end);
      const name = section.group + ' ' + label(section);
      const text = backup ? label(section) + '\n' + status : name + '\n' + range;
      const block = add(col, 'button', text, () => backup ? preview(section) : select(section.group));
      block.title = name + ' · ' + day + ' ' + range + (backup ? ' · ' + status : '');
      block.setAttribute('aria-label', block.title);
      block.style.left = 'calc(' + lane * 100 / count + '% + 2px)';
      block.style.width = 'calc(' + 100 / count + '% - 4px)';
      block.style.top = (m.start - first * 60) * 100 / ((last - first) * 60) + '%';
      block.style.height = (m.end - m.start) * 100 / ((last - first) * 60) + '%';
      if (backup) {
        block.className = 'backup ' + tone;
        block.disabled = !result;
      } else if (!current.includes(section)) {
        block.className = section.id === target ? 'new' : 'moved';
      } else if (overview && section.group === active) block.className = 'original';
      if (!backup && !block.className) block.className = 'held';
      if (!backup && locked.has(section.group)) {
        block.setAttribute('data-locked', 'true');
        block.setAttribute('aria-label', block.title + ' · Locked');
      }
    }
  }
  week.style.minWidth = minWidth + 'px';
  week.style.gridTemplateColumns = widths.join(' ');
}

// Reuse the report across preview changes. Applied swaps and edits replace current.
let lastReport;
function reportCoverage() {
  const lockKey = JSON.stringify([...locked]);
  if (lastReport?.plan === current && lastReport.lockKey === lockKey) return;
  lastReport = { plan: current, lockKey };
  const report = el('report');
  report.replaceChildren();
  for (const { held, summary, count } of coverage(sections, current, locked)) {
    const fixed = locked.has(held.group);
    const row = add(report, 'button', held.group + ' ' + label(held), () => {
      el('open').checked = true;
      overview = true;
      select(held.group);
      el('title').scrollIntoView({block: 'start'});
    });
    row.disabled = fixed;
    add(row, 'span', summary + (fixed ? ' · Locked' : '')).className = count ? 'viable' : 'gap';
  }
}

el('coverage').ontoggle = () => {
  if (el('coverage').open) reportCoverage();
};

function render() {
  if (el('coverage').open) reportCoverage();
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
  const results = rank(candidates.map(s => ({
    section: s, result: repair(sections, current, s, { locked, openOnly })
  })), current, el('preference').value);
  const viable = results.filter(item => item.result).length;
  el('count').textContent = locked.has(active) ? 'Section locked' :
    viable + ' of ' + results.length + ' backups fit';
  const list = el('results');
  list.replaceChildren();
  if (locked.has(active)) add(list, 'p', 'Unlock this class to replace it.');
  else if (!results.length) add(list, 'p', 'No other sections match these filters.');
  else for (const { section, result } of results) {
    const row = add(list, 'button', label(section) + ' · ' + slot(section), () => preview(section));
    row.disabled = !result;
    row.setAttribute('aria-pressed', String(target === section.id && !!result));
    const cost = !result ? 'Blocked' : result.moves ? 'Move ' + result.moves + ' more' : 'Fits directly';
    add(row, 'small', cost + ' · ' + (section.seats ? (section.code ? 'Open' : section.seats + ' open') : 'Full'));
    if (result && section.seats && describe(result, current).tone === 'full') {
      add(row, 'span', 'Requires a full section').className = 'reason';
    }
    if (!result) {
      const reason = add(row, 'span', explainBlock(sections, current, section, { locked, openOnly }));
      reason.className = 'reason';
    }
  }
  const showAll = el('overview');
  showAll.disabled = locked.has(active) || !results.length;
  if (showAll.disabled) overview = false;
  showAll.setAttribute('aria-pressed', String(overview));
  showAll.textContent = overview ? 'Show current week' : 'See all backups';
  el('legend').textContent = overview
    ? 'Choose a backup to preview it. +1 move means one other section changes. Full means the swap needs a full section.'
    : 'Solid blue indicates the replacement. Dashed outlines mark other moves.';
  const choice = results.find(item => item.section.id === target)?.result;
  el('title').textContent = overview ? active + ' backups' : choice && !before ? 'Swap preview' : 'Current week';
  el('compare').hidden = overview || !choice;
  if (!overview && (!choice || before)) {
    el('legend').textContent = 'Select a class to see its backups. A lock marks a section that must stay in place.';
  }
  el('compare').disabled = !choice;
  el('compare').textContent = before ? 'Show preview' : 'Before swap';
  calendar(choice && !before ? choice.plan : current, results);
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

el('overview').onclick = () => {
  overview = !overview;
  target = null;
  before = false;
  render();
};
el('preference').onchange = render;
el('group').onchange = event => select(event.target.value);
el('open').onchange = () => { before = false; render(); };
el('compare').onclick = () => { before = !before; render(); };
el('undo').onclick = () => { current = undo.pop(); editor?.update(current); select(active); };
if (el('editor')?.showModal) {
  editor = setupEditor(plan => {
    overview = false;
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
