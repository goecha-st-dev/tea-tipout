import test from 'node:test';
import assert from 'node:assert/strict';
import { shareFile, sharePlainText } from '../src/lib/share-export.ts';

const withNavigator = async (value, run) => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value });
  try { await run(); }
  finally {
    if (saved) Object.defineProperty(globalThis, 'navigator', saved);
    else delete globalThis.navigator;
  }
};

test('files use native share when the browser supports the file type', async () => {
  const sent = [];
  await withNavigator({
    canShare: ({ files }) => files[0].name.endsWith('.csv'),
    share: async payload => { sent.push(payload); },
  }, async () => {
    const outcome = await shareFile('checkout.csv', 'a,b\n1,2', 'text/csv');
    assert.equal(outcome, 'shared');
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].files[0].name, 'checkout.csv');
  assert.equal(sent[0].files[0].type, 'text/csv');
  assert.equal(await sent[0].files[0].text(), 'a,b\n1,2');
});

test('canceling the share sheet does not create a download', async () => {
  await withNavigator({
    canShare: () => true,
    share: async () => { throw new DOMException('User cancelled', 'AbortError'); },
  }, async () => {
    assert.equal(await shareFile('settlement.pdf', new Blob(['pdf']), 'application/pdf'), 'cancelled');
  });
});

test('plain text can share directly to Messages or fall back to copying', async () => {
  let shared;
  await withNavigator({
    share: async payload => { shared = payload; },
  }, async () => {
    assert.equal(await sharePlainText('Settlement', 'Server A $20'), 'shared');
  });
  assert.equal(shared.text, 'Server A $20');
  let copied = '';
  await withNavigator({
    clipboard: { writeText: async value => { copied = value; } },
  }, async () => {
    assert.equal(await sharePlainText('Settlement', 'Server B $30'), 'copied');
  });
  assert.equal(copied, 'Server B $30');
});
