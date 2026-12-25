import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// A minimal DOM adapter exercises the demo's handlers without a browser dependency.
class Element {
  children = [];
  style = {};
  setAttribute(name, value) { this[name] = value; }
  append(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
}

test('preview, apply, undo and lock a cascading replacement', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ui = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], new Element()]));
  globalThis.document = { getElementById: id => ui[id], createElement: () => new Element() };
  try {
    await import('../src/app.mjs');
    assert.equal(ui.changes.children.length, 3);
    assert.match(ui.changes.children[2].textContent, /Design lab L3 is full/);
    ui.open.checked = true;
    ui.open.onchange();
    assert.deepEqual(ui.changes.children.map(node => node.textContent), [
      'Studio S1 → S2',
      'Design lab L1 → L2',
      'Algorithms A1 → A2',
      'Design D1 → D2',
      'L2 requires Design D2.'
    ]);
    ui.compare.onclick();
    assert.equal(ui.apply.disabled, true);
    ui.compare.onclick();
    ui.apply.onclick();
    assert.match(ui.group.children[0].textContent, /S2/);
    ui.results.children.find(row => row.textContent.startsWith('S4')).onclick();
    assert.deepEqual(ui.changes.children.map(node => node.textContent), ['Studio S2 → S4']);
    ui.undo.onclick();
    assert.match(ui.group.children[0].textContent, /S1/);
    ui.locks.children[1].onclick();
    const blocked = ui.results.children.find(row => row.textContent.startsWith('S2'));
    assert.equal(blocked.disabled, true);
    assert.match(blocked.children[1].textContent, /Unlock Design lab/);
  } finally {
    delete globalThis.document;
  }
});
