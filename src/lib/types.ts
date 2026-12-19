/** Every record has an id. `demo` marks invented sample rows, so they can be labelled and cleared. */
export interface Row { id: string; demo?: boolean }
export type Unit = '%' | '₹';
export interface Hist { x: string; at: number }
export interface Social { platform: 'instagram' | 'linkedin' | 'youtube' | 'twitter' | 'github'; url: string; handle: string; followers?: string }

export interface Creator extends Row {
  n: string; type: 'Exclusive' | 'Network' | 'UGC'; st: 'Prospect' | 'Onboarding' | 'Active' | 'Left';
  /* shown on the Hook website when onSite is true */
  onSite: boolean; ord: number; handle: string; photo: string; niche: string; niches: string[]; f: string;
  avgViews?: string; engagement?: string; country: string; tagline?: string; bio?: string; specialties?: string[]; socials?: Social[];
  /* internal only, never published */
  rate: number; loc: string; aud: string; note: string; fk?: string;
}
export interface Contact extends Row { n: string; org: string; kind: 'Brand' | 'Agency'; email: string; phone: string; notes: string }
export interface Deal extends Row {
  creator: string; brand: string; poc: string | null; value: number; date: string; monthOnly?: boolean; dir?: '' | 'Inbound' | 'Outbound';
  com: boolean; cv: number; cu: Unit; mk: boolean; mv: number; mu: Unit; note?: string;
}
export interface Payment extends Row { creator: string; amt: number; date: string; monthOnly?: boolean; note: string }
export interface Brand extends Row { n: string; cat: string; o: string; st: string; last: string; next: string; site?: boolean; ord?: number }
export interface Camp extends Row { n: string; brand: string; cr: string[]; stage: string; val?: number }
export interface Step { n: string; o: string; d: string; s: '' | 'd' | 'b'; x: string }
export interface Flow extends Row { c: string; start: string; steps: Step[]; hist: Hist[] }
export interface Task extends Row {
  t: string; who: string; d: string; time: string; pri: string; st: string; link: string; dod: string; block: string; by: string; hist: Hist[]; doneOn?: string;
}
export interface Ev extends Row { t: string; who: string; d: string; s: string; e: string }
export interface Account extends Row { c: string; email: string }
export interface Mail extends Row { acc: string; from: string; email: string; sub: string; txt: string; when: string; to: string; read: boolean; rep: boolean }
export interface Expense extends Row { n: string; cat: string; amt: number; date: string }
/** `login` says whether a password is set. The password itself never reaches the browser. */
export interface Rep extends Row { n: string; login?: boolean; pass?: string }
export interface Rtask extends Row { rep: string; t: string; done: string }
export interface Lead extends Row { rep: string; brand: string; stage: string; value: number; next: string }
export interface Eod extends Row { rep: string; date: string; worked: string; follow: string; hard: string; done: string[] }
export interface Approval extends Row { key: string; who: string; at: number }
export interface Report extends Row { notes: string }
export interface Tpl extends Row { n: string; o: string; days: number; ord: number }
export interface Meta extends Row { value: string }

export interface Data {
  creators: Creator[]; contacts: Contact[]; deals: Deal[]; payments: Payment[]; brands: Brand[]; camps: Camp[]; flows: Flow[]; tasks: Task[];
  events: Ev[]; accounts: Account[]; mails: Mail[]; expenses: Expense[]; reps: Rep[]; rtasks: Rtask[]; leads: Lead[]; eod: Eod[];
  approvals: Approval[]; reports: Report[]; tpl: Tpl[]; meta: Meta[];
}
export type List = keyof Data;
export const LISTS: List[] = ['creators', 'contacts', 'deals', 'payments', 'brands', 'camps', 'flows', 'tasks', 'events', 'accounts', 'mails', 'expenses', 'reps', 'rtasks', 'leads', 'eod', 'approvals', 'reports', 'tpl', 'meta'];
export const emptyData = () => Object.fromEntries(LISTS.map((l) => [l, []])) as unknown as Data;

/** One change to one record. A null row deletes it. */
export interface Op { list: List; id: string; row: Row | null }

/** demo: no database, sample data in this browser. local: a file on this computer. live: the shared database, with logins. */
export type Mode = 'demo' | 'local' | 'live';
export interface Session { mode: Mode; me: string; role: 'founder' | 'sales' }
