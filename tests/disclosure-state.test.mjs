import test from 'node:test';
import assert from 'node:assert/strict';
import { toggleDisclosure, allDisclosuresExpanded, anyDisclosureExpanded, bulkDisclosureAvailability, nestedDisclosureScope } from '../src/lib/disclosure-state.ts';

test('expand all makes every checkout visible and close all returns to collapsed view', () => {
  const ids = ['server-a', 'server-b', 'server-c'];
  const all = new Set(ids);
  assert.equal(allDisclosuresExpanded(ids, all), true);
  assert.equal(allDisclosuresExpanded(ids, new Set()), false);
  assert.equal(allDisclosuresExpanded([], new Set()), false);
  assert.equal(new Set().size, 0);
});

test('individual server detail toggles without closing other expanded checkouts', () => {
  const original = new Set(['server-a', 'server-b', 'server-c']);
  const oneClosed = toggleDisclosure(original, 'server-b');
  assert.deepEqual([...oneClosed], ['server-a', 'server-c']);
  assert.equal(original.has('server-b'), true);
  assert.equal(allDisclosuresExpanded([...original], oneClosed), false);
  const reopened = toggleDisclosure(oneClosed, 'server-b');
  assert.equal(allDisclosuresExpanded([...original], reopened), true);
  const another = toggleDisclosure(new Set(), 'server-c');
  assert.deepEqual([...another], ['server-c']);
});

test('expanding all responds to changed server roster without preserving phantom expansion', () => {
  const current = new Set(['server-a', 'server-b']);
  assert.equal(allDisclosuresExpanded(['server-a', 'server-b', 'server-c'], current), false);
  assert.equal(allDisclosuresExpanded(['server-b'], current), true);
});

test('roster and report expansion states stay independent and ignore removed sections', () => {
  const roster = new Set(['server','busser','bartender']);
  const reports = new Set(['a','b']);
  const closedRole = toggleDisclosure(roster,'bartender');
  assert.equal(allDisclosuresExpanded(['server','busser'],closedRole),true);
  assert.equal(anyDisclosureExpanded(['bartender'],closedRole),false);
  assert.equal(allDisclosuresExpanded(['a','b'],reports),true);
  assert.equal(anyDisclosureExpanded([],roster),false);
  assert.equal(anyDisclosureExpanded(['host'],roster),false);
});

test('settlement section expansion is independent of individual receipt details', () => {
  const ids = ['checkouts','transfers','payouts','daily'];
  const expanded = new Set(['checkouts']);
  const receipts = new Set(['server-a']);
  const withTransfers = toggleDisclosure(expanded,'transfers');
  assert.deepEqual([...withTransfers],['checkouts','transfers']);
  assert.deepEqual([...receipts],['server-a']);
  assert.equal(allDisclosuresExpanded(ids,new Set(ids)),true);
  assert.equal(anyDisclosureExpanded(ids,new Set()),false);
});

test('bulk action visibility reflects only current sections', () => {
  const ids = ['a', 'b'];
  assert.deepEqual(bulkDisclosureAvailability([], new Set(['a'])), {canExpand:false,canCollapse:false});
  assert.deepEqual(bulkDisclosureAvailability(ids, new Set(['removed'])), {canExpand:true,canCollapse:false});
  assert.deepEqual(bulkDisclosureAvailability(ids, new Set(['a'])), {canExpand:true,canCollapse:true});
  assert.deepEqual(bulkDisclosureAvailability(ids, new Set(ids)), {canExpand:false,canCollapse:true});
});

test('global settlement actions reflect visible sections and all nested receipts', () => {
  const sections = ['checkouts','transfers','payouts','daily'];
  const servers = ['a','b'];
  const availability = (open, receipts, ids = servers) => {
    const scope = nestedDisclosureScope(sections, new Set(open), 'checkouts', ids, new Set(receipts));
    return bulkDisclosureAvailability(scope.ids, scope.expanded);
  };
  assert.deepEqual(availability([], servers), {canExpand:true,canCollapse:false}); // hidden receipt state
  assert.deepEqual(availability(['checkouts'], []), {canExpand:true,canCollapse:true});
  assert.deepEqual(availability(sections, ['a']), {canExpand:true,canCollapse:true});
  assert.deepEqual(availability(sections, servers), {canExpand:false,canCollapse:true});
  assert.deepEqual(availability(sections, servers, ['a','b','c']), {canExpand:true,canCollapse:true});
  assert.deepEqual(availability(sections, [], []), {canExpand:false,canCollapse:true});
  const empty = nestedDisclosureScope([], new Set(['checkouts']), 'checkouts', servers, new Set(servers));
  assert.deepEqual(bulkDisclosureAvailability(empty.ids, empty.expanded), {canExpand:false,canCollapse:false});
});
