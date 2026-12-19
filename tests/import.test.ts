import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchCreator, monthOfTab, readSheets, type Cell, type SheetData } from '../src/lib/import.ts';
import { emptyData, type Creator, type Data, type Row } from '../src/lib/types.ts';
import { totals } from '../src/lib/rules.ts';

const row = (...v: (string | number | null)[]): Cell[] => v.map((x) => ({ v: x ?? '' }));
const creator = (id: string, n: string, handle = '') => ({ id, n, handle, type: 'Exclusive', st: 'Active', onSite: true, ord: 0, photo: '', niche: '', niches: [], f: '', country: 'India', rate: 0, loc: '', aud: '', note: '' }) as unknown as Creator;
const run = (D: Data, s: SheetData[]) => { const r = readSheets(D, s); for (const o of r.ops) { const l = D[o.list] as Row[], i = l.findIndex((x) => x.id === o.id); if (i < 0) l.push(o.row!); else l[i] = o.row!; } return r; };

const CONTACTS: SheetData = { name: 'Brand Contacts', rows: [row('Brand / Agency', 'Contact (email | phone)', 'POC name', 'Found in inbox'),
  row('Acme (agency, brand not named)', 'sales@acme.test | +91 98765 43210', 'Asha Rao', 'team@hook.test'),
  row('Orbit', 'ben.k@orbit.test; asha@orbit.test', 'Asha Iyer (Founder); Ben Kay', 'team@hook.test')] };
const HEAD = row('Creator', 'Instagram', 'Followers', 'Inbound', 'worth', 'Outbound', 'worth', 'Total', 'Payment received', '', 'Priority');
const OCT: SheetData = { name: 'Oct', rows: [HEAD,
  row('Meera', '', 40, 'Orbit', 10000, 'Nova - Advance cleared', 20000, null, 1000, '', 'Chilled'),
  row(null, '', null, 'Dune - 10k', 0, 'Orbit', ''),
  row(null, '', 40, null, null, null, null, 30000, 1000), row(null, null, null, null, null, null, null, 4500)] };

test('each person in a contact row gets their own contact and email', () => {
  const D = emptyData(); run(D, [CONTACTS]);
  assert.deepEqual(D.contacts.map((c) => [c.n, c.org, c.kind, c.email]), [['Asha Rao', 'Acme', 'Agency', 'sales@acme.test'], ['Asha Iyer', 'Orbit', 'Brand', 'asha@orbit.test'], ['Ben Kay', 'Orbit', 'Brand', 'ben.k@orbit.test']]);
  assert.match(D.contacts[1].notes, /Founder/);
});
test('a month brings in deals, payments and enquiries, with commission from the sheet', () => {
  const D = emptyData(); D.creators.push(creator('meera', 'Meera Shah')); run(D, [OCT]);
  const t = totals(D.deals);
  assert.equal(t.bill, 30000); assert.equal(t.com, 4500); // 15%, worked out from the sheet
  assert.equal(D.payments[0].amt, 1000);
  assert.deepEqual(D.camps.map((c) => [c.brand, c.val]), [['Dune', 10000], ['Orbit', 0]]);
  assert.equal(D.creators.length, 1); assert.equal(D.creators[0].note, 'Chilled');
});
test('importing the same files again changes nothing', () => {
  const D = emptyData(); run(D, [CONTACTS, OCT]);
  assert.equal(readSheets(D, [CONTACTS, OCT]).ops.length, 0);
});
test('the wrong file is refused', () => { assert.throws(() => readSheets(emptyData(), [{ name: 'x', rows: [row('Name', 'Age')] }]), /doesn't look like/); });
test('tabs without a year mean the latest such month', () => {
  assert.equal(monthOfTab('Oct', new Date(2026, 11, 1)), '2026-10'); assert.equal(monthOfTab('November', new Date(2026, 2, 1)), '2025-11'); assert.equal(monthOfTab('Sheet1'), '');
});
test('creators match by handle first, then a close name', () => {
  const l = [creator('a', 'Shubham Seth', '@x.y'), creator('b', 'Shubham Soni', '@s.s')];
  assert.equal(matchCreator(l, 'Someone', '@S.S')?.id, 'b'); assert.equal(matchCreator(l, 'Shumbham seth', '')?.id, 'a');
});
