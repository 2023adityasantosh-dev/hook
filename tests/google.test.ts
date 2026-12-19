import { test } from 'node:test';
import assert from 'node:assert/strict';
import { address, letters, plain, toEvents, toMail, type GMessage } from '../src/lib/google.ts';
import { calendarOf, clash, needsReply, todos } from '../src/lib/rules.ts';
import { emptyData, type Ev } from '../src/lib/types.ts';

const at = (s: string, e: string) => ({ start: { dateTime: `${s}:00+05:30` }, end: { dateTime: `${e}:00+05:30` } });
const read = (x: object, who = 'Keshav') => toEvents(who, [{ id: 'a', summary: 'Call', ...x }], '2026-12-01', '2026-12-31');

test('a timed event keeps its day and times', () => {
  const [e] = read(at('2026-12-21T10:00', '2026-12-21T10:30'));
  assert.deepEqual([e.d, e.s, e.e, e.t, e.who], ['2026-12-21', '10:00', '10:30', 'Call', 'Keshav']);
});
test('events over midnight and all-day events cover each day once', () => {
  assert.deepEqual(read(at('2026-12-21T23:00', '2026-12-22T01:00')).map((e) => [e.d, e.s, e.e]), [['2026-12-21', '23:00', '23:59'], ['2026-12-22', '00:00', '01:00']]);
  assert.deepEqual(read(at('2026-12-21T22:00', '2026-12-22T00:00')).map((e) => [e.d, e.s, e.e]), [['2026-12-21', '22:00', '23:59']]);
  assert.deepEqual(read({ start: { date: '2026-12-24' }, end: { date: '2026-12-26' } }).map((e) => [e.d, e.s, e.free]), [['2026-12-24', '', true], ['2026-12-25', '', true]]);
  assert.equal(read({ start: { date: '2026-11-01' }, end: { date: '2027-02-01' } }).length, 31);
});
test('declined and cancelled events are left out, and private ones say Busy', () => {
  const t = at('2026-12-21T10:00', '2026-12-21T10:30');
  assert.equal(read({ ...t, attendees: [{ self: true, responseStatus: 'declined' }] }).length, 0);
  assert.equal(read({ ...t, status: 'cancelled' }).length, 0);
  assert.equal(read({ ...t, visibility: 'private', summary: 'Doctor' })[0].t, 'Busy');
});
test('one shared meeting shows once, for both, and is not a clash', () => {
  const t = { iCalUID: 'u', ...at('2026-12-21T10:00', '2026-12-21T10:30') }, ours: Ev = { id: 'x', t: 'call', who: 'Keshav', d: '2026-12-21', s: '10:00', e: '10:30' };
  const both = calendarOf([...read(t), ...read(t, 'Prajkta')]);
  assert.equal(both.length, 1); assert.equal(both[0].who, 'Both');
  const l = calendarOf([ours, ...read(t)]);
  assert.equal(l.length, 1); assert.equal(l[0].id, 'x'); assert.ok(!clash(l, l[0]));
  assert.equal(calendarOf([...read(at('2026-12-21T10:00', '2026-12-21T10:30')), ...read(at('2026-12-21T10:00', '2026-12-21T10:30'), 'Prajkta')]).length, 2);
});

const acc = { id: 'k', c: 'Krishna', email: 'krishna@example.com', to: 'Keshav' };
const msg = (id: string, from: string, labelIds: string[], extra: { name: string; value: string }[] = []): GMessage => ({ id, labelIds, snippet: 'Tom &amp; co', internalDate: '1000', payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: 'Collab' }, ...extra] } });
test('a new email needs a reply from whoever the inbox goes to', () => {
  const m = toMail(acc, { id: 't', historyId: '1', messages: [msg('1', '"Asha, Brand" <asha@brand.in>', ['INBOX', 'UNREAD'])] })!;
  assert.deepEqual([m.from, m.email, m.to, m.read, m.rep, m.txt], ['Asha, Brand', 'asha@brand.in', 'Keshav', false, false, 'Tom & co']); assert.ok(needsReply(m));
});
test('replying in Gmail clears it, a newer email brings it back, and the owner stays', () => {
  const one = msg('1', 'Asha <asha@brand.in>', ['INBOX']), two = msg('2', 'Krishna <krishna@example.com>', ['SENT']), three = msg('3', 'Asha <asha@brand.in>', ['INBOX', 'UNREAD']);
  const a = { ...toMail(acc, { id: 't', messages: [one] })!, to: 'Prajkta', rep: true };
  assert.ok(toMail(acc, { id: 't', historyId: '2', messages: [one] }, a)!.rep, 'a label change keeps it marked');
  const b = toMail(acc, { id: 't', messages: [one, two] }, a)!; assert.ok(b.rep); assert.equal(b.from, 'Asha');
  const c = toMail(acc, { id: 't', messages: [one, two, three] }, b)!; assert.deepEqual([c.rep, c.read, c.to], [false, false, 'Prajkta']);
});
test('newsletters do not ask for a reply', () => {
  assert.ok(!needsReply(toMail(acc, { id: 't', messages: [msg('1', 'News <hi@news.com>', ['INBOX'], [{ name: 'List-Unsubscribe', value: '<x>' }])] })!));
  assert.ok(!needsReply(toMail(acc, { id: 't', messages: [msg('1', 'no-reply@bank.com', ['INBOX'])] })!));
});
test('many emails become one reminder', () => {
  const D = emptyData(); for (let i = 0; i < 5; i++) D.mails.push(toMail(acc, { id: `t${i}`, messages: [msg('1', 'a@b.in', ['INBOX'])] })!);
  const l = todos(D, 'Keshav', false); assert.equal(l.length, 1); assert.match(l[0].title, /^5 emails/);
});
test('email text is plain, with no scripts, and attachments are named', () => {
  assert.equal(plain('<style>a{}</style><p>Hi&nbsp;there</p><script>alert(1)</script>Rate: &#8377;5').trim(), 'Hi there\nRate: ₹5');
  const b64 = (s: string) => Buffer.from(s).toString('base64url');
  const [l] = letters({ id: 't', messages: [{ id: '1', payload: { mimeType: 'multipart/mixed', parts: [{ mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/html', body: { data: b64('<b>no</b>') } }, { mimeType: 'text/plain', body: { data: b64('Namaste ₹') } }] }, { mimeType: 'application/pdf', filename: 'brief.pdf' }] } }] });
  assert.equal(l.text, 'Namaste ₹'); assert.deepEqual(l.files, ['brief.pdf']);
  assert.equal(address('plain@x.in').email, 'plain@x.in');
});
