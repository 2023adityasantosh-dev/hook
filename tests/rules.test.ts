import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approve, approved, badCommission, calc, clash, creatorName, resetApproval, sameTime } from '../src/lib/rules.ts';
import { emptyData, type Ev } from '../src/lib/types.ts';

const deal = { value: 100000, com: true, cv: 20, cu: '%' as const, mk: true, mv: 5000, mu: '₹' as const };
test('commission comes out of the deal and markup goes on top', () => {
  const c = calc(deal); assert.deepEqual([c.com, c.mk, c.bill, c.creator, c.earn], [20000, 5000, 105000, 80000, 25000]);
});
test('commission cannot pass 100% or the deal value', () => {
  assert.ok(badCommission({ ...deal, cv: 101 })); assert.ok(badCommission({ ...deal, cu: '₹', cv: 100001 })); assert.ok(!badCommission(deal));
});
test('a list is ready once both founders approve, and a reset clears both', () => {
  const D = emptyData(); approve(D, 'k', 'Prajkta'); assert.ok(!approved(D, 'k', 'Keshav')); approve(D, 'k', 'Keshav'); approve(D, 'k', 'Keshav');
  assert.equal(D.approvals.length, 2); resetApproval(D, 'k'); assert.equal(D.approvals.length, 0);
});
test('double-booked means the same person twice', () => {
  const ev = (id: string, who: string, s: string, e: string) => ({ id, t: id, who, d: '2026-01-01', s, e }) as Ev, l = [ev('a', 'Keshav', '10:00', '11:00'), ev('b', 'Keshav', '10:30', '11:30'), ev('c', 'Prajkta', '11:00', '12:00')];
  assert.equal(clash(l, l[0])?.id, 'b'); assert.ok(!clash(l, l[2])); assert.equal(sameTime(l, l[2])?.id, 'b');
});
test('creators who share a name show their handle', () => {
  const D = emptyData(); D.creators.push({ id: '1', n: 'Saba', handle: '@one' } as never, { id: '2', n: 'Saba', handle: '@two' } as never, { id: '3', n: 'Ritu', handle: '@r' } as never);
  assert.match(creatorName(D, '1'), /@one/); assert.equal(creatorName(D, '3'), 'Ritu');
});
