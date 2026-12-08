import test from 'node:test';
import assert from 'node:assert/strict';
import { shareFile, sharePlainText } from '../src/lib/share-export.ts';
import { versionedExportFilename } from '../src/lib/export-filename.ts';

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
  assert.match(sent[0].files[0].name, /^checkout-v\d{8}T\d{9}Z-[a-f0-9]{16}\.csv$/);
  assert.equal(sent[0].title, sent[0].files[0].name);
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

test('versioned filenames preserve the service date, extension and chronological order', () => {
  const first = new Date('2026-12-08T19:26:00.123Z');
  const second = new Date('2026-12-08T19:26:00.124Z');
  for (const extension of ['json','csv','pdf','png','txt']) {
    const base = 'tea-tipout-2026-12-04.'+extension;
    const names = Array.from({length:100},()=>versionedExportFilename(base,first));
    assert.equal(new Set(names).size,names.length);
    assert.ok(names.every(name=>name.startsWith('tea-tipout-2026-12-04-v20261208T192600123Z-') && name.endsWith('.'+extension)));
    assert.ok(names.every(name=>name<versionedExportFilename(base,second)));
  }
});

test('repeated native file exports of the same service never reuse the filename', async () => {
  const names=[];
  await withNavigator({canShare:()=>true,share:async ({files})=>names.push(files[0].name)},async()=>{
    for(const extension of ['json','csv','pdf','png']) {
      await shareFile('tea-tipout-2026-12-04.'+extension,'sample','application/octet-stream');
      await shareFile('tea-tipout-2026-12-04.'+extension,'sample','application/octet-stream');
    }
  });
  assert.equal(new Set(names).size,8);
});

test('native share failure and plain-text fallback download distinct versioned names', async () => {
  const names=[];
  const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  const fakeDocument={createElement:()=>({click(){names.push(this.download)},remove(){}}),body:{appendChild(){},append(){}}};
  Object.defineProperty(globalThis,'document',{configurable:true,value:fakeDocument});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{setTimeout:fn=>fn()}});
  try {
    await withNavigator({canShare:()=>true,share:async()=>{throw Error('Unavailable')}},async()=>{
      assert.equal(await shareFile('tea-tipout-2026-12-04.json','{}','application/json'),'downloaded');
      assert.equal(await shareFile('tea-tipout-2026-12-04.json','{}','application/json'),'downloaded');
      assert.equal(await sharePlainText('Settlement','summary','tea-tipout-2026-12-04-summary.txt'),'downloaded');
      assert.equal(await sharePlainText('Settlement','summary','tea-tipout-2026-12-04-summary.txt'),'downloaded');
    });
    assert.equal(new Set(names).size,4);
    assert.ok(names.slice(0,2).every(name=>name.startsWith('tea-tipout-2026-12-04-v')&&name.endsWith('.json')));
    assert.ok(names.slice(2).every(name=>name.startsWith('tea-tipout-2026-12-04-summary-v')&&name.endsWith('.txt')));
  } finally {
    if(oldDocument) Object.defineProperty(globalThis,'document',oldDocument); else delete globalThis.document;
    if(oldWindow) Object.defineProperty(globalThis,'window',oldWindow); else delete globalThis.window;
  }
});
