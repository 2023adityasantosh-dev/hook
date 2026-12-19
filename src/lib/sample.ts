/* Sample data for illustration. Not real records. Every row is marked `demo`, shown as "Sample" and can be cleared in Settings. */
import { emptyData, type Creator, type Data, type Deal, type List, type Op, type Row, type Task, type Tpl } from './types';
import { dayOff } from './format';
import { CAMP_STAGES } from './constants';

const tag = <T extends { id: string }>(l: T[]) => l.map((x) => ({ ...x, id: `demo-${x.id}`, demo: true }));

/** Hook's real onboarding steps, from the requirements document. */
export const TEMPLATE: Tpl[] = ([
  ['Onboard creator, create WhatsApp group, send confirmation email', 'Prajkta', 1],
  ['Design exclusive announcement post', 'Pranav', 2],
  ['Publish exclusive post and record the link', 'Sai', 2],
  ['Collect media kit information', 'Ashish', 4],
  ['Prepare and send media kit', 'Pranav', 4],
] as const).map(([n, o, days], i) => ({ id: `step-${i + 1}`, n, o, days, ord: i }));

/** Areas with no real data yet: tasks, meetings, expenses, sales and email. */
export function sampleWork(): Partial<Data> {
  const T = (id: string, t: string, who: string, off: number, pri: string, st: string, link: string, dod: string, by: string, x: Partial<Task> = {}): Task =>
    ({ id, t, who, d: dayOff(off), time: '', block: '', pri, st, link, dod, by, hist: [{ x: `Created by ${by}`, at: Date.now() - 6 * 864e5 }], ...x });
  const done = (id: string, t: string, who: string, off: number) => T(id, t, who, off, 'Medium', 'done', 'Internal', 'Delivered.', 'Keshav', { doneOn: dayOff(off) });
  return {
    tasks: tag([
      T('t1', 'Design exclusive announcement post', 'Pranav', 0, 'Urgent', 'progress', 'Onboarding', "Square and story versions in Hook's template, creator handle tagged, approved before 6 PM.", 'Prajkta', { time: '18:00' }),
      T('t2', 'Weekly carousel, first draft', 'Pranav', 1, 'High', 'todo', 'Weekly carousel', '7 to 9 slides, first draft shared a day early for review.', 'Keshav'),
      T('t3', 'Update media kit template', 'Pranav', 0, 'Medium', 'review', 'Internal', 'New template with audience and rate sections, with the editable Figma file linked.', 'Keshav'),
      T('t4', 'Research 20 qualified prospects', 'Ashish', 0, 'High', 'progress', 'Outreach', '20 brands added to the lead sheet with contact, category and a short note.', 'Keshav', { time: '17:00' }),
      T('t5', 'Collect media kit information', 'Ashish', -1, 'High', 'todo', 'Onboarding', 'Audience split, top posts, past brands and rates handed to Pranav.', 'Prajkta'),
      T('t6', 'Follow up with 6 agency leads', 'Ashish', -2, 'Medium', 'blocked', 'Outreach', 'Replies logged against each lead.', 'Keshav', { block: 'Waiting on rate card from Keshav' }),
      T('t7', 'Publish the exclusive post', 'Sai', 0, 'High', 'todo', 'Onboarding', "Post live on Hook's page, with the link saved on the creator record.", 'Prajkta'),
      T('t8', 'Review the carousel', 'Sai', 2, 'Medium', 'todo', 'Weekly carousel', 'Feedback recorded, then approved or sent back.', 'Prajkta'),
      T('t9', 'Brand deck refresh', 'Pranav', 4, 'Low', 'changes', 'Internal', 'Updated case studies and logos.', 'Keshav'),
      T('t10', 'Prepare a creator shortlist', 'Ashish', 1, 'High', 'todo', 'Brand brief', 'Five creators with rates.', 'Prajkta'),
      done('t11', 'Weekly carousel', 'Pranav', -1), done('t12', 'Reel captions', 'Pranav', -1), done('t13', 'Send creator contract', 'Sai', -2),
      done('t14', 'Clean up the lead sheet', 'Ashish', -3), done('t15', 'Creator media kit', 'Pranav', -3), done('t16', 'Agency shortlist', 'Ashish', -5),
    ]),
    expenses: tag([
      { id: 'x1', n: 'Claude subscription', cat: 'Software', amt: 8500, date: dayOff(-3) }, { id: 'x2', n: 'Team salaries', cat: 'Salaries', amt: 120000, date: dayOff(-12) },
      { id: 'x3', n: 'Reel editing, 4 videos', cat: 'Freelancers', amt: 14000, date: dayOff(-8) }, { id: 'x4', n: 'Studio rent', cat: 'Operations', amt: 18000, date: dayOff(-35) },
      { id: 'x5', n: 'Courier', cat: 'Miscellaneous', amt: 900, date: dayOff(-1) },
    ]),
    events: tag([
      { id: 'e1', who: 'Prajkta', t: 'Brand review call', d: dayOff(0), s: '11:00', e: '11:30' }, { id: 'e2', who: 'Keshav', t: 'Rate talk', d: dayOff(0), s: '11:00', e: '12:00' },
      { id: 'e3', who: 'Both', t: "Founders' weekly", d: dayOff(1), s: '17:00', e: '18:00' }, { id: 'e4', who: 'Keshav', t: 'Agency intro', d: dayOff(2), s: '15:00', e: '15:45' },
      { id: 'e5', who: 'Prajkta', t: 'New creator call', d: dayOff(-1), s: '16:00', e: '16:30' },
    ]),
    reps: tag([{ id: 'r1', n: 'Riya' }, { id: 'r2', n: 'Arjun' }]),
    rtasks: tag([
      { id: 's1', rep: 'Riya', t: 'Call 5 skincare brands', done: dayOff(0) }, { id: 's2', rep: 'Riya', t: 'Send the creator list', done: '' },
      { id: 's3', rep: 'Arjun', t: 'Follow up with 3 agency leads', done: '' }, { id: 's4', rep: 'Arjun', t: 'Update the lead list', done: dayOff(-1) },
    ]),
    leads: tag([
      { id: 'l1', rep: 'Riya', brand: 'D2C skincare', stage: 'In talks', value: 70000, next: 'Send rates tomorrow' }, { id: 'l2', rep: 'Riya', brand: 'Coffee brand', stage: 'New', value: 30000, next: 'First call' },
      { id: 'l3', rep: 'Arjun', brand: 'Edtech platform', stage: 'Won', value: 90000, next: 'Share brief' }, { id: 'l4', rep: 'Arjun', brand: 'Travel app', stage: 'Contacted', value: 40000, next: 'Waiting for a reply' },
    ]),
    eod: tag([
      { id: 'o1', rep: 'Riya', date: dayOff(0), worked: 'Spoke to 5 skincare brands. Two want to see creators.', follow: 'Send rates to the D2C skincare brand.', hard: '', done: ['Call 5 skincare brands'] },
      { id: 'o2', rep: 'Arjun', date: dayOff(-1), worked: 'Closed the edtech deal and cleaned up the lead list.', follow: 'Share the brief with the edtech team.', hard: "The travel app hasn't replied in a week.", done: ['Update the lead list'] },
    ]),
    mails: tag([
      { id: 'm1', acc: '', from: 'Neha Rao', email: 'neha@futureence.example', sub: 'Second reel', txt: 'Hi team,\n\nThe first reel did well for us. Could we do a second one next month?\n\nNeha', when: '10:20 AM', to: 'Prajkta', read: false, rep: false },
      { id: 'm2', acc: '', from: 'Ishita Menon', email: 'ishita@bluebird.example', sub: 'Rates for one reel', txt: 'Hi,\n\nPlease share your rate for one reel and a month of ad rights.\n\nIshita', when: '9:05 AM', to: 'Keshav', read: false, rep: false },
      { id: 'm3', acc: '', from: 'Kabir Shah', email: 'kabir@gadgets.example', sub: 'Phone review: final file', txt: 'Got the final video, thank you. Posting on Friday works for us.\n\nKabir', when: 'Yesterday', to: 'Prajkta', read: true, rep: true },
    ]),
  };
}

/** The whole made-up agency, for a site with no database. None of these people or brands are real. */
export function sampleAll(): Data {
  const creator = (id: string, n: string, type: Creator['type'], niche: string, f: string, loc: string, aud: string, rate: number, st: Creator['st'], ord: number): Creator =>
    ({ id, n, type, niche, niches: niche.split(', '), f, loc, aud, rate, st, ord, onSite: false, handle: '', photo: '', country: 'India', note: '' });
  const deal = (id: string, c: string, brand: string, poc: string, value: number, off: number, x: Partial<Deal> = {}): Deal =>
    ({ id, creator: `demo-${c}`, brand, poc: `demo-${poc}`, value, date: dayOff(off), dir: '', com: true, cv: 20, cu: '%', mk: false, mv: 0, mu: '%', ...x });
  const brand = (id: string, n: string, cat: string, o: string, st: string, off: number, next: string) => ({ id, n, cat, o, st, last: dayOff(off), next });
  const camp = (id: string, n: string, b: string, cr: string[], stage: number) => ({ id, n, brand: b, cr: cr.map((c) => `demo-${c}`), stage: CAMP_STAGES[stage] });
  return {
    ...emptyData(), ...sampleWork(), tpl: TEMPLATE,
    creators: tag([
      creator('c1', 'Asha', 'Exclusive', 'Tech', '48.2K', 'Pune', 'India 71%', 18000, 'Active', 0), creator('c2', 'Meera', 'Exclusive', 'Tech, Coding', '62.9K', 'Mumbai', 'India 68%', 25000, 'Active', 1),
      creator('c3', 'Dev', 'Network', 'Tech', '27.4K', 'Pune', 'India 80%', 12000, 'Active', 2), creator('c4', 'Rohan', 'Exclusive', 'Finance', '91.5K', 'Bengaluru', 'India 77%', 32000, 'Active', 3),
      creator('c5', 'Tara', 'Exclusive', 'Lifestyle', '33K', 'Pune', 'India 82%', 14000, 'Onboarding', 4), creator('c6', 'Kian', 'UGC', 'Lifestyle', '12.1K', 'Nagpur', 'India 74%', 6000, 'Prospect', 5),
    ]),
    contacts: tag([
      { id: 'p1', n: 'Neha Rao', org: 'Futureence', kind: 'Brand' as const, email: 'neha@futureence.example', phone: '', notes: 'Prefers email. Handles all creator briefs.' },
      { id: 'p2', n: 'Kabir Shah', org: 'Gadget retailer', kind: 'Brand' as const, email: 'kabir@gadgets.example', phone: '', notes: '' },
      { id: 'p3', n: 'Ishita Menon', org: 'Bluebird Media', kind: 'Agency' as const, email: 'ishita@bluebird.example', phone: '', notes: 'Works with several fintech brands.' },
    ]),
    deals: tag([
      deal('d1', 'c2', 'Futureence', 'p1', 60000, -6, { mk: true, mv: 10 }), deal('d2', 'c1', 'Gadget retailer', 'p2', 45000, -14),
      deal('d3', 'c4', 'Fintech app', 'p3', 80000, -21, { com: false, cv: 0, mk: true, mv: 12000, mu: '₹' }),
    ]),
    payments: tag([{ id: 'y1', creator: 'demo-c2', amt: 9000, date: dayOff(-2), note: '' }]),
    brands: tag([
      brand('b1', 'Futureence', 'Education', 'Prajkta', 'Confirmed', -1, 'Plan a second reel'), brand('b2', 'Gadget retailer', 'Electronics', 'Keshav', 'Confirmed', -6, 'Collect content brief'),
      brand('b3', 'Fintech app', 'Finance', 'Keshav', 'Negotiation', -1, 'Confirm rates'), brand('b4', 'D2C skincare', 'Beauty', 'Prajkta', 'Enquiry', 0, 'Reply to brief'), brand('b5', 'Edtech platform', 'Education', 'Ashish', 'Prospect', -5, 'First outreach'),
    ]),
    camps: tag([
      camp('k1', 'Skincare launch', 'D2C skincare', ['c5'], 0), camp('k2', 'Spring launch', 'Gadget retailer', ['c1', 'c2', 'c3'], 1), camp('k3', 'Card launch', 'Fintech app', ['c4'], 2),
      camp('k4', 'Phone review', 'Gadget retailer', ['c1'], 3), camp('k5', 'Coding course', 'Edtech platform', ['c2'], 4), camp('k6', 'Festive haul', 'D2C skincare', ['c5'], 5),
    ]),
    flows: tag([{
      id: 'f1', c: 'demo-c5', start: dayOff(-3), hist: [{ x: 'Onboarding started for Tara', at: Date.now() - 3 * 864e5 }],
      steps: TEMPLATE.map((p, i) => ({ n: p.n, o: p.o, d: dayOff(p.days - 3), s: (['d', 'b', '', 'd', ''] as const)[i], x: i === 1 ? 'Waiting for reference photos' : '' })),
    }]),
    accounts: tag([{ id: 'a1', c: 'Meera', email: 'meera@hook.example' }, { id: 'a2', c: 'Asha', email: 'asha@hook.example' }]),
  };
}
export const asOps = (d: Partial<Data>): Op[] => (Object.keys(d) as List[]).flatMap((list) => (d[list] as Row[]).map((row) => ({ list, id: row.id, row })));
