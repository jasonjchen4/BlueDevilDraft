import { parseSections } from './import.mjs';
import { buildPlan } from './plan.mjs';
import { days } from './demo.mjs';

const key = 'blueDevilDraft.plan.v1';
const el = id => document.getElementById(id);
const time = n => [Math.floor(n/60), n%60].map(v => String(v).padStart(2,'0')).join(':');
const newRow = () => ({ id: crypto.randomUUID(), code: '', days: [], start: 540, end: 615, full: false, link: '' });
function newGroup() {
  const row = newRow();
  return { name: '', rows: [row], selected: row.id };
}

export function setupEditor(load) {
  let saved, draft;
  const dialog = el('editor');
  const courses = el('courses');

  function persist(groups) {
    try {
      localStorage.setItem(key, JSON.stringify(groups));
    } catch {
      throw Error('Browser storage unavailable. Enable storage to save your schedule.');
    }
    saved = groups;
  }

  function links() {
    for (const select of courses.querySelectorAll('select')) {
      const group = draft[select.dataset.group];
      const row = group.rows[select.dataset.row];
      select.replaceChildren(new Option('Any section', ''));
      for (const other of draft) if (other !== group) {
        for (const r of other.rows) {
          select.add(new Option((other.name || 'Unnamed') + ' · ' + (r.code || '?'), r.id));
        }
      }
      if (row.link && !Array.from(select.options).some(o => o.value === row.link)) {
        select.add(new Option('Removed — choose again', row.link));
      }
      select.value = row.link;
      select.onchange = () => { row.link = select.value; };
    }
  }

  function draw() {
    courses.replaceChildren();
    el('issue').textContent = '';
    draft.forEach((group,i) => {
      const card = document.createElement('fieldset');
      card.innerHTML = '<nav><input required maxlength="40" aria-label="Course or component" placeholder="e.g. ECE 110L lab"><button type="button">Remove course</button></nav>';
      const name = card.querySelector('input');
      name.value = group.name;
      name.oninput = () => { group.name = name.value; links(); };
      card.querySelector('button').onclick = () => { draft.splice(i,1); draw(); };
      courses.append(card);
      group.rows.forEach((row,j) => {
        const line = document.createElement('div');
        line.className = 'entry';
        line.innerHTML = `
          <label><input type="radio" name="primary${i}">Primary</label>
          <input type="text" required maxlength="12" aria-label="Section" placeholder="001">
          <div class="days"></div>
          <label>From <input type="time" required></label>
          <label>To <input type="time" required></label>
          <label><input class="full" type="checkbox">Full</label>
          <label>Requires <select data-group="${i}" data-row="${j}"></select></label>
          <button type="button">Remove section</button>`;
        card.append(line);
        const [primary,code,start,end,full] = line.querySelectorAll('input');
        primary.checked = group.selected === row.id;
        primary.onchange = () => { group.selected = row.id; };
        code.value = row.code;
        code.oninput = () => { row.code = code.value; links(); };
        for (const day of days) {
          const label = document.createElement('label');
          const box = document.createElement('input');
          box.type = 'checkbox';
          box.checked = row.days.includes(day);
          box.onchange = () => {
            row.days = days.filter(d => d === day ? box.checked : row.days.includes(d));
          };
          label.append(box, day);
          line.querySelector('.days').append(label);
        }
        for (const [field, input] of [['start',start],['end',end]]) {
          input.value = time(row[field]);
          input.oninput = () => { row[field] = input.valueAsNumber / 60000; };
        }
        full.checked = row.full;
        full.onchange = () => { row.full = full.checked; };
        const remove = line.querySelector('button');
        remove.disabled = group.rows.length === 1;
        remove.onclick = () => {
          group.rows.splice(j,1);
          if (primary.checked) group.selected = group.rows[0].id;
          draw();
        };
      });
      const add = document.createElement('button');
      add.type = 'button';
      add.textContent = '+ Add backup';
      add.onclick = () => {
        group.rows.push(newRow());
        draw();
        courses.children[i].querySelectorAll('[type=text]')[group.rows.length-1].focus();
      };
      card.append(add);
    });
    links();
  }

  function clearPaste() {
    el('rows').value = '';
    el('courseName').value = '';
    el('pasteError').textContent = '';
    el('paste').open = false;
  }
  dialog.onclose = clearPaste;
  el('importRows').onclick = () => {
    try {
      const name = el('courseName').value.trim();
      if (!name) throw Error('Enter the course name first.');
      const parsed = parseSections(el('rows').value);
      const additions = new Map();
      for (const { component, ...fields } of parsed) {
        const title = name + ' ' + component;
        if (draft.some(group => group.name.trim().toLowerCase() === title.toLowerCase())) {
          throw Error(title + ' is already in your draft. Edit or remove it before importing again.');
        }
        const row = { ...newRow(), ...fields };
        if (!additions.has(title)) additions.set(title, { name: title, selected: row.id, rows: [] });
        additions.get(title).rows.push(row);
      }
      const first = draft[0];
      const row = first?.rows[0];
      if (draft.length === 1 && !first.name && first.rows.length === 1 && !row.code &&
          !row.days.length && !row.full && row.start === 540 && row.end === 615) draft.pop();
      draft.push(...additions.values());
      clearPaste();
      draw();
      el('imported').textContent = 'Added ' + parsed.length + ' sections for ' + name +
        '. The first in each group is primary. Check times, availability and links before saving.';
    } catch (error) {
      el('pasteError').textContent = error.message;
    }
  };
  el('edit').onclick = () => {
    el('imported').textContent = '';
    draft = saved ? structuredClone(saved) : [newGroup()];
    draw();
    dialog.showModal();
  };
  el('cancel').onclick = () => dialog.close();
  el('addCourse').onclick = () => {
    draft.push(newGroup());
    draw();
    courses.lastElementChild.querySelector('input').focus();
  };
  el('schedule').onsubmit = event => {
    event.preventDefault();
    try {
      if (el('rows').value.trim()) throw Error('Add the pasted rows to the draft or clear the pasted text before saving.');
      const plan = buildPlan(draft);
      persist(draft);
      load(plan);
      dialog.close();
    } catch (error) { el('issue').textContent = error.message; }
  };
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const groups = JSON.parse(raw);
      load(buildPlan(groups));
      saved = groups;
    }
  } catch {
    el('source').textContent = 'Could not load local schedule · Showing demo';
  }
  return {
    update(plan) {
      if (!saved) return;
      const groups = saved.map((g,i) => ({ ...g, selected: plan[i].id }));
      try { persist(groups); }
      catch (error) { el('source').textContent = error.message; }
    },
    clear() {
      if (saved && !confirm('Delete your saved schedule from this browser and return to the demo?')) return;
      if (saved) localStorage.removeItem(key);
      location.reload();
    }
  };
}
