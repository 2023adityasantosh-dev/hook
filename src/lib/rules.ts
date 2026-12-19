/** Hook's business rules. No React and no storage in here, so each rule is easy to find and test. */
import type { Brand, Contact, Creator, Data, Deal, Ev, Lead, Mail, Task } from './types.ts';
import { dayOff, daysTo, digits, fmt, newId, norm, num, pl, today } from './format.ts';
import { FOUNDERS } from './constants.ts';

export const byId = <T extends { id: string }>(list: T[], id?: string | null) => list.find((x) => x.id === id);
export const other = (me: string) => (me === 'Prajkta' ? 'Keshav' : 'Prajkta');

/* ---- deals ---- */
type Money = Pick<Deal, 'value' | 'com' | 'cv' | 'cu' | 'mk' | 'mv' | 'mu'>;
/** Commission comes out of the deal value. Markup is added on top of it. */
export function calc(d: Money) {
  const part = (on: boolean, v: number, u: string) => (on ? (u === '%' ? (d.value * num(v)) / 100 : num(v)) : 0);
  const com = part(d.com, d.cv, d.cu), mk = part(d.mk, d.mv, d.mu);
  return { com, mk, bill: d.value + mk, earn: com + mk, creator: d.value - com };
}
export const badCommission = (d: Money) =>
  !d.com ? '' : d.cu === '%' && num(d.cv) > 100 ? "Commission can't be more than 100%" : d.cu !== '%' && num(d.cv) > d.value ? "Commission can't be more than the deal value" : '';
export const totals = (list: Deal[]) => list.reduce((t, d) => { const c = calc(d); t.bill += c.bill; t.com += c.com; t.mk += c.mk; t.earn += c.earn; return t; }, { bill: 0, com: 0, mk: 0, earn: 0 });
export const monthsOf = (D: Data) => [...new Set([...D.deals, ...D.payments].map((x) => x.date.slice(0, 7)))].sort().reverse();

/* ---- creators ---- */
/** Two creators are called Saba, so deals link to the creator's id and names show the handle when shared. */
export function creatorName(D: Data, id: string) {
  const c = byId(D.creators, id);
  if (!c) return id || 'No creator';
  return c.handle && D.creators.some((x) => x.id !== id && norm(x.n) === norm(c.n)) ? `${c.n} (${c.handle})` : c.n;
}
export const followers = (c: Creator) => c.fk || (c.f && c.f !== '—' ? c.f : '');

/* ---- brands and contacts ---- */
const key = (s: string) => norm(s).replace(/[^a-z0-9]/g, '');
/** "Masai" and "Masai School", or "Goibibo" and "GoIbibo", are the same brand. */
export const sameBrand = (a: string, b: string) => {
  const x = key(a), y = key(b), [s, l] = x.length < y.length ? [x, y] : [y, x];
  return !!s && (x === y || (s.length >= 5 && l.startsWith(s) && norm(a).split(' ')[0].replace(/\W.*$/, '') === norm(b).split(' ')[0].replace(/\W.*$/, '')));
};
export const findBrand = (list: Brand[], n: string) => list.find((b) => key(b.n) === key(n)) || list.find((b) => sameBrand(b.n, n));
/** Adds the brand if it's new, and returns the name to use. */
export function brandName(D: Data, name: string, owner: string, extra: Partial<Brand> = {}) {
  const n = name.trim(), b = D.brands.find((x) => key(x.n) === key(n));
  if (b || !n) return b?.n || n;
  D.brands.push({ id: newId(), n, cat: '', o: owner, st: 'Confirmed', last: today(), next: '', ...extra });
  return n;
}
export function findContact(list: Contact[], x: Partial<Contact>, skip?: string) {
  return list.find((c) => c.id !== skip && ((!!norm(x.email) && norm(x.email) === norm(c.email)) ||
    (norm(x.n) === norm(c.n) && (norm(x.org) === norm(c.org) || (digits(x.phone).length === 10 && digits(x.phone) === digits(c.phone))))));
}
/** Saves a contact, or fills the gaps in the one that already matches. */
export function linkContact(D: Data, x: Omit<Contact, 'id'>) {
  const v = { ...x, n: x.n.trim(), org: x.org.trim(), email: x.email.trim(), phone: x.phone.trim() };
  const c = findContact(D.contacts, v);
  if (c) { (['email', 'phone', 'notes'] as const).forEach((k) => { if (!c[k] && v[k]) c[k] = v[k]; }); return { c, isNew: false }; }
  const n = { id: newId(), ...v };
  D.contacts.push(n);
  return { c: n, isNew: true };
}

/* ---- tasks ---- */
export const dueIn = (t: Task) => daysTo(t.d);
export const isLate = (t: Task) => t.st !== 'done' && dueIn(t) < 0;
export function dueText(t: Task) {
  const n = dueIn(t);
  if (t.st === 'done') return 'Done';
  if (n < 0) return `${pl(-n, 'day')} late`;
  if (n === 0) return 'Today' + (t.time ? ', ' + t.time : '');
  if (n === 1) return 'Tomorrow';
  return fmt(new Date(t.d + 'T00:00'), { weekday: 'short', day: 'numeric', month: 'short' });
}
export const counts = (l: Task[]) => ({
  late: l.filter(isLate).length, review: l.filter((t) => t.st === 'review').length,
  today: l.filter((t) => dueIn(t) === 0 && t.st !== 'done').length, open: l.filter((t) => t.st !== 'done').length,
});
export const tomorrowTasks = (D: Data) => D.tasks.filter((t) => t.st !== 'done' && dueIn(t) === 1);

/* ---- approvals: one record per founder, so two people approving at once can't overwrite each other ---- */
export const approved = (D: Data, k: string, who: string) => D.approvals.some((a) => a.key === k && a.who === who);
export const approvers = (D: Data, k: string) => FOUNDERS.filter((f) => approved(D, k, f));
export function approve(D: Data, k: string, who: string) { if (!approved(D, k, who)) D.approvals.push({ id: `${k}:${who}`, key: k, who, at: Date.now() }); }
/** Returns true when there was an approval to clear. */
export function resetApproval(D: Data, k: string) { const had = D.approvals.some((a) => a.key === k); D.approvals = D.approvals.filter((a) => a.key !== k); return had; }
export const tomorrowKey = () => dayOff(1);

/* ---- calendar ---- */
/** What to show: a meeting both founders have, or one that's here and in Google, appears once. */
export function calendarOf(list: Ev[]): Ev[] {
  const out = new Map<string, Ev>(), title = (e: Ev) => `${norm(e.t)}|${e.d}|${e.s}|${e.e}`;
  const add = (k: string, e: Ev) => { const o = out.get(k); out.set(k, !o ? e : o.who === e.who ? o : { ...o, who: 'Both', ...(!e.free && { free: undefined }) }); };
  for (const e of list) if (!e.src) out.set(e.id, e);
  const ours = new Map([...out.values()].map((e) => [title(e), e.id]));
  for (const e of list) if (e.src) add(ours.get(title(e)) || (e.uid ? `${e.uid}|${e.d}|${e.s}` : e.id), e);
  return [...out.values()];
}
export const times = (e: Ev) => (e.s ? `${e.s} to ${e.e}` : 'All day');
const overlap = (a: Ev, b: Ev) => a.id !== b.id && !a.free && !b.free && a.d === b.d && a.s < b.e && b.s < a.e;
export const clash = (l: Ev[], e: Ev) => l.find((x) => overlap(x, e) && (x.who === e.who || x.who === 'Both' || e.who === 'Both'));
export const sameTime = (l: Ev[], e: Ev) => l.find((x) => overlap(x, e) && x.who !== e.who && x.who !== 'Both' && e.who !== 'Both');

/* ---- mail ---- */
/** Newsletters and automatic emails don't need an answer. */
export const needsReply = (m: Mail) => !m.rep && !m.auto;

/* ---- sales ---- */
export const isOpenLead = (l: Lead) => !['Won', 'Lost'].includes(l.stage);
export const eodOf = (D: Data, rep: string, d: string) => D.eod.find((e) => e.rep === rep && e.date === d);
export const doneToday = (D: Data, rep: string) => D.rtasks.filter((x) => x.rep === rep && x.done === today()).map((x) => x.t);

/** What the founder needs to act on, most urgent first. */
export interface Todo { tone: string; icon: string; title: string; text: string; act: 'approve' | 'task' | 'mail' | 'myday'; id?: string; label?: string }
export function todos(D: Data, me: string, sales: boolean): Todo[] {
  if (sales) return D.rtasks.filter((x) => x.rep === me && !x.done).map((x) => ({ tone: '', icon: 'list', title: x.t, text: 'Your task', act: 'myday' }));
  const a: Todo[] = [], n = tomorrowTasks(D).length, k = tomorrowKey();
  if (n && !approved(D, k, me)) a.push({ tone: 'hold', icon: 'list', title: "Tomorrow's task list", text: `${pl(n, 'task')}. ${approved(D, k, other(me)) ? other(me) + ' has approved.' : 'Neither founder has approved yet.'}`, act: 'approve', label: 'Approve' });
  D.tasks.filter((t) => t.st === 'review').forEach((t) => a.push({ tone: 'hold', icon: 'clock', title: t.t, text: `${t.who} sent it for review.`, act: 'task', id: t.id, label: 'Review' }));
  D.tasks.filter((t) => t.st === 'blocked').forEach((t) => a.push({ tone: 'late', icon: 'flag', title: t.t, text: `${t.who} is blocked. ${t.block || ''}`, act: 'task', id: t.id }));
  D.tasks.filter((t) => isLate(t) && t.st !== 'blocked' && t.st !== 'review').forEach((t) => a.push({ tone: 'late', icon: 'alert', title: t.t, text: `${t.who}, ${dueText(t)}.`, act: 'task', id: t.id }));
  const mail = D.mails.filter((m) => m.to === me && needsReply(m));
  if (mail.length > 3) a.push({ tone: '', icon: 'mail', title: `${mail.length} emails need a reply`, text: 'From the creator inboxes assigned to you.', act: 'mail' });
  else mail.forEach((m) => a.push({ tone: '', icon: 'mail', title: m.sub, text: `${m.from} is waiting for a reply.`, act: 'mail', id: m.id }));
  return a;
}
