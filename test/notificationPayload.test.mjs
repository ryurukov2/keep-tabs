import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeResponse, parseAction } from '../src/notificationPayload.js';

const DEF = 'expo.modules.notifications.actions.DEFAULT';

test('raw Android background payload parses dataString', () => {
  const raw = { actionIdentifier: 'file:7', notification: { date: 123, request: { identifier: 'inbox-5', content: { title: 'x', dataString: '{"inboxId":5}' } } } };
  assert.deepEqual(normalizeResponse(raw), { action: 'file:7', identifier: 'inbox-5', key: 'inbox-5|123|file:7', data: { inboxId: 5 } });
});

test('mapped app payload keeps data', () => {
  const r = normalizeResponse({ actionIdentifier: DEF, notification: { date: 1, request: { identifier: 'note-1', content: { data: { noteId: 1 } } } } });
  assert.deepEqual(r.data, { noteId: 1 });
});

test('nested and odd shapes', () => {
  assert.equal(normalizeResponse({ data: { actionIdentifier: 'later', notification: {} } }).action, 'later');
  assert.equal(normalizeResponse({ actionId: 'later' }).key, 'null||later');
  assert.deepEqual(normalizeResponse({ actionIdentifier: 'later', notification: { request: { content: { dataString: 'bad' } } } }).data, {});
  assert.equal(normalizeResponse({ notification: {} }), null);
  assert.equal(normalizeResponse(null), null);
});

test('parseAction', () => {
  assert.deepEqual(parseAction('file:12', DEF), { type: 'file', categoryId: 12 });
  assert.deepEqual(parseAction('later', DEF), { type: 'later' });
  assert.deepEqual(parseAction(DEF, DEF), { type: 'open' });
  assert.deepEqual(parseAction('file:x', DEF), { type: 'unknown' });
});
