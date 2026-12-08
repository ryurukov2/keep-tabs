import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addItem, checklistProgress, moveItem, parseChecklist, progressLabel, removeItem, serializeChecklist, toggleItem } from '../src/checklist.js';

test('parseChecklist cleans input', () => {
  assert.deepEqual(parseChecklist('[{"text":" Oil ","done":1},{"text":""},5,{"x":1}]'), [{ text: 'Oil', done: true }]);
  assert.deepEqual(parseChecklist('not json'), []);
  assert.deepEqual(parseChecklist(null), []);
  assert.deepEqual(parseChecklist('{}'), []);
});

test('edit helpers', () => {
  let l = addItem([], 'Filter');
  l = addItem(l, '  ');
  l = addItem(l, 'Oil');
  assert.equal(l.length, 2);
  l = toggleItem(l, 1);
  assert.deepEqual(l[1], { text: 'Oil', done: true });
  assert.deepEqual(moveItem(l, 1, -1).map((i) => i.text), ['Oil', 'Filter']);
  assert.equal(moveItem(l, 0, -1), l);
  assert.deepEqual(removeItem(l, 0).map((i) => i.text), ['Oil']);
  assert.equal(serializeChecklist(l), '[{"text":"Filter","done":false},{"text":"Oil","done":true}]');
});

test('progress', () => {
  assert.deepEqual(checklistProgress('[{"text":"a","done":true},{"text":"b"}]'), { done: 1, total: 2 });
  assert.equal(progressLabel([{ text: 'a', done: true }, { text: 'b' }, { text: 'c' }]), '1/3');
  assert.equal(progressLabel('[]'), '');
});
