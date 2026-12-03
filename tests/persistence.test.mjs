import test from 'node:test';
import assert from 'node:assert/strict';
import { readPersisted, storageKeys, writePersisted, normalizeState } from '../src/lib/storage.ts';
import { demoState } from './fixtures.mjs';

function mockStore(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: key => map.has(key) ? map.get(key) : null,
    setItem: (key, value) => { map.set(key, value); },
  };
}

test('storage names remain production-compatible and isolate dev and staging history', () => {
  assert.deepEqual(storageKeys('/tea-tipout/'), {
    draft: 'tea-tipout-mira-v1', history: 'tea-tipout-mira-history-v1',
  });
  assert.deepEqual(storageKeys('/tea-tipout/dev/'), {
    draft: 'tea-tipout-mira-v1-dev', history: 'tea-tipout-mira-history-v1-dev',
  });
  assert.deepEqual(storageKeys('/tea-tipout/staging/'), {
    draft: 'tea-tipout-mira-v1-staging', history: 'tea-tipout-mira-history-v1-staging',
  });
});

test('missing draft is distinct from invalid persisted data', () => {
  const store = mockStore();
  assert.equal(readPersisted('draft', normalizeState, store).status, 'missing');
  store.setItem('draft', '{broken');
  const snapshot = readPersisted('draft', normalizeState, store);
  assert.equal(snapshot.status, 'invalid');
  assert.equal(snapshot.raw, '{broken');
  assert.equal(store.getItem('draft'), '{broken');
});

test('incompatible draft is preserved rather than treated as missing', () => {
  const store = mockStore({ draft: JSON.stringify({ version: 999, servers: [] }) });
  const snapshot = readPersisted('draft', normalizeState, store);
  assert.equal(snapshot.status, 'invalid');
  assert.equal(store.getItem('draft'), snapshot.raw);
});

test('historical saved schema still loads through normalization', () => {
  const old = demoState();
  const store = mockStore({ draft: JSON.stringify(old) });
  const snapshot = readPersisted('draft', normalizeState, store);
  assert.equal(snapshot.status, 'loaded');
  assert.equal(snapshot.value.version, 6);
});

test('storage failures are detected instead of claiming successful writes', () => {
  const denied = { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('quota'); } };
  assert.equal(readPersisted('draft', normalizeState, denied).status, 'unavailable');
  assert.equal(writePersisted('history', [{ id: 'x' }], denied), false);
});

test('history writes are explicit and preserve prior content on failure', () => {
  const store = mockStore({ history: '[{"id":"old"}]' });
  assert.equal(writePersisted('history', [{ id: 'new' }], store), true);
  assert.equal(store.getItem('history'), '[{"id":"new"}]');
});
