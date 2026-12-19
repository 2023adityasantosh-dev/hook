/** Turns Hook's two spreadsheets into records: Brand Contacts, and Brand Collabs (one tab per month). Safe to run again: anything already imported is skipped. */
import type { Account, Brand, Camp, Contact, Creator, Data, Deal, Op, Payment, Row } from './types.ts';
import { norm, num, slug } from './format.ts';
import { byId, findBrand, findContact } from './rules.ts';
import { COMMISSION } from './constants.ts';

export interface Cell { v: string | number; link?: string }
export interface SheetData { name: string; rows: Cell[][] }
export interface Result { ops: Op[]; lines: string[]; warnings: string[] }

const text = (c?: Cell) => String(c?.v ?? '').trim();
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Oct" with no year means the most recent October. */
export function monthOfTab(name: string, now = new Date()) {
  const m = MONTHS.findIndex((x) => x.toLowerCase() === name.trim().slice(0, 3).toLowerCase()), y = name.match(/20\d\d/);
  if (m < 0) return '';
  const year = y ? +y[0] : m > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
  return `${year}-${String(m + 1).padStart(2, '0')}`;
}

/** How many letters differ between two words. */
function distance(a: string, b: string) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i];
    for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = r;
  }
  return p[b.length];
}

/** The sheet uses short or misspelt names ("Riddhima", "Shumbham seth"), so match the Instagram handle first, then a close name. */
export function matchCreator(list: Creator[], name: string, handle: string) {
  const h = handle.toLowerCase(), n = norm(name.replace(/\(.*?\)/g, '')), full = n.includes(' ');
  const hit = h && list.find((c) => c.handle.toLowerCase() === h);
  if (hit) return hit;
  const close = (c: Creator) => { const x = norm(c.n); return distance(n, full ? x : x.split(' ')[0]) <= (n.length > 6 ? 1 : 0); };
  return list.filter(close).sort((a, b) => a.ord - b.ord)[0];
}

export function readContacts(D: Data, s: SheetData): Result {
  const ops: Op[] = [], list = [...D.contacts], rows = s.rows.slice(1);
  let had = 0;
  for (const r of rows) {
    const org = text(r[0]), info = text(r[1]), poc = text(r[2]), found = text(r[3]);
    if (!org && !poc) continue;
    const emails = info.match(/[^\s;|,]+@[^\s;|,]+/g) || [], phone = info.match(/\+?\d[\d\s-]{8,}\d/)?.[0] || '', inside = org.match(/\(([^)]*)\)/)?.[1] || '';
    const firm = org.replace(/\s*\(.*\)\s*$/, ''), people = (poc || firm).split(/\s*;\s*/).filter(Boolean);
    // One row can name several people. Each gets the address with their first name in it; a single leftover goes to the one person without.
    const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), spare = [...emails];
    const mail = people.map((n) => { const i = spare.findIndex((e) => plain(e.split('@')[0]).includes(plain(n).split(/[\s(]/)[0])); return i < 0 ? '' : spare.splice(i, 1)[0]; });
    const without = mail.filter((m) => !m).length;
    if (without && (people.length === 1 || (without === 1 && spare.length === 1))) mail[mail.indexOf('')] = spare.shift() || '';
    people.forEach((person, i) => {
      const role = person.match(/\(([^)]*)\)/)?.[1] || '', n = person.replace(/\s*\(.*\)/, '');
      const c: Contact = {
        id: `contact-${slug(`${firm}-${n}`)}`, n, org: firm, kind: /agency|\bvia\b|\bfor\b/i.test(`${firm} ${inside}`) ? 'Agency' : 'Brand', email: mail[i], phone: i ? '' : phone,
        notes: [role, inside && inside[0].toUpperCase() + inside.slice(1), !i && spare.length > 0 && `Also ${spare.join(', ')}`, found && `Found in ${found}`].filter(Boolean).join('. '),
      };
      if (list.some((x) => x.id === c.id) || findContact(list, c)) { had++; return; }
      list.push(c);
      ops.push({ list: 'contacts', id: c.id, row: c });
    });
  }
  const added = ops.length;
  for (const email of new Set(rows.map((r) => text(r[3])).filter((x) => x.includes('@')))) {
    if (D.accounts.some((a) => norm(a.email) === norm(email))) continue;
    const row: Account = { id: `account-${slug(email)}`, c: email.split('@')[0].replace(/^./, (x) => x.toUpperCase()), email };
    ops.push({ list: 'accounts', id: row.id, row });
  }
  return { ops, lines: [`${added} new contacts`, ...(had ? [`${had} contacts were already in Hook OS`] : [])], warnings: [] };
}

export function readCollabs(D: Data, tabs: SheetData[]): Result {
  const ops = new Map<string, Op>(), lines: string[] = [], warnings = new Set<string>(), creators = [...D.creators], brands = [...D.brands];
  const add = (list: Op['list'], row: Row) => {
    if (byId(D[list] as Row[], row.id) || ops.has(`${list}/${row.id}`)) return false;
    ops.set(`${list}/${row.id}`, { list, id: row.id, row });
    return true;
  };
  const brandOf = (n: string, month: string) => {
    const b = findBrand(brands, n);
    if (b) return b.n;
    const x: Brand = { id: `brand-${slug(n)}`, n, cat: '', o: 'Prajkta', st: 'Enquiry', last: `${month}-01`, next: '' };
    brands.push(x);
    add('brands', x);
    return n;
  };
  let order = Math.max(0, ...creators.map((c) => c.ord)) + 1, skipped = 0;

  for (const tab of [...tabs].sort((a, b) => monthOfTab(a.name).localeCompare(monthOfTab(b.name)))) {
    const month = monthOfTab(tab.name);
    if (!month) { warnings.add(`"${tab.name}" isn't a month, so that tab was skipped`); continue; }
    const pri = tab.rows[0].findIndex((c) => norm(text(c)) === 'priority');
    // The first row with no creator but a follower total is the sheet's own summary.
    const end = tab.rows.findIndex((r, i) => i > 0 && !text(r[0]) && num(r[2]?.v) > 0), body = tab.rows.slice(1, end < 0 ? undefined : end);
    const grand = end < 0 ? 0 : num(tab.rows[end][7]?.v), com = end < 0 ? 0 : num(tab.rows[end + 1]?.[7]?.v);
    const rate = grand && com && com < grand ? Math.round((com / grand) * 1000) / 10 : COMMISSION;
    const date = `${month}-01`, deals: Deal[] = [], quotes: { c: Creator; brand: string; val: number; note: string }[] = [];
    let cur: Creator | undefined, added = 0, paid = 0, enquiries = 0;

    for (const r of body) {
      const name = text(r[0]);
      if (name) {
        const ig = r[1]?.link?.match(/instagram\.com\/([^/?#]+)/i)?.[1], handle = ig ? `@${ig}` : '', k = num(r[2]?.v), p = pri > 0 ? text(r[pri]) : '';
        const old = matchCreator(creators, name, handle);
        if (old?.handle && handle && old.handle.toLowerCase() !== handle.toLowerCase()) warnings.add(`${old.n}: the sheet links to ${handle}, but the website has ${old.handle}. The website's was kept`);
        const ai = /\(AI\)/i.test(name) ? 'AI' : '';
        const base: Creator = old || { id: slug(name), n: name.replace(/\s*\(.*\)/, ''), type: 'Exclusive', st: 'Active', onSite: false, ord: order++, handle, photo: '', niche: ai, niches: ai ? [ai] : [], f: '', country: 'India', rate: 0, loc: '', aud: '', note: '' };
        cur = { ...base, ...(k && { fk: `${k}K` }), ...(p && !base.note.includes(p) && { note: [base.note, p].filter(Boolean).join('. ') }) };
        if (!old || JSON.stringify(old) !== JSON.stringify(cur)) ops.set(`creators/${cur.id}`, { list: 'creators', id: cur.id, row: cur });
        if (old) creators[creators.indexOf(old)] = cur; else creators.push(cur);
      }
      if (!cur) continue;
      for (const [dir, b, w] of [['Inbound', 3, 4], ['Outbound', 5, 6]] as const) {
        const raw = text(r[b]);
        if (!raw || raw === '0') continue;
        const [, n, tail = ''] = raw.match(/^(.*?)(?:\s+-\s+(.*))?$/) || ['', raw], value = num(r[w]?.v), brand = brandOf(n.trim(), month);
        if (!value) {
          const quoted = /^\d[\d,.]*\s*k?$/i.test(tail) ? parseFloat(tail.replace(/,/g, '')) * (/k$/i.test(tail) ? 1000 : 1) : 0;
          quotes.push({ c: cur, brand, val: quoted, note: quoted ? '' : tail });
          continue;
        }
        const same = deals.filter((d) => d.creator === cur!.id && d.brand === brand && d.dir === dir).length;
        const d: Deal = {
          id: `sheet-${month}-${cur.id}-${slug(brand)}-${dir.toLowerCase()}${same ? `-${same + 1}` : ''}`, creator: cur.id, brand, poc: null, value, date, monthOnly: true, dir,
          com: true, cv: rate, cu: '%', mk: false, mv: 0, mu: '%', note: tail,
        };
        deals.push(d);
        if (add('deals', d)) { added++; continue; }
        skipped++;
        const had = byId(D.deals, d.id);
        if (had && had.value !== value) warnings.add(`${cur.n} × ${brand} is ${rupees(had.value)} here and ${rupees(value)} in the sheet. Hook OS was left as it is`);
      }
      const got = num(r[8]?.v);
      if (got) { paid += got; add('payments', { id: `sheet-${month}-${cur.id}-paid`, creator: cur.id, amt: got, date, monthOnly: true, note: 'From the Brand Collabs sheet' } as Payment); }
    }
    for (const x of quotes) {
      if (x.val && deals.some((d) => d.creator === x.c.id && d.brand === x.brand && d.value === x.val)) continue; // the same deal, written in both columns
      const row: Camp = { id: `sheet-${month}-${x.c.id}-${slug(x.brand)}-enquiry`, n: `${x.brand} with ${x.c.n.split(' ')[0]}${x.note ? `: ${x.note}` : ''}`, brand: x.brand, cr: [x.c.id], stage: 'Enquiry', val: x.val };
      if (add('camps', row)) enquiries++;
    }
    const total = deals.reduce((t, d) => t + d.value, 0), label = `${MONTHS[+month.slice(5) - 1]} ${month.slice(0, 4)}`;
    lines.push(`${label}: ${added} new deals. The month totals ${rupees(total)}${paid ? `, with ${rupees(paid)} received` : ''}`);
    if (enquiries) lines.push(`${label}: ${enquiries} more had no confirmed amount, so they go to Campaigns as enquiries`);
    if (grand && grand !== total) warnings.add(`${label}: the sheet's own total says ${rupees(grand)}, but its rows add up to ${rupees(total)}`);
  }

  const all = [...ops.values()], won = new Set(all.filter((o) => o.list === 'deals').map((o) => (o.row as Deal).brand));
  for (const o of all) if (o.list === 'brands' && won.has((o.row as Brand).n)) (o.row as Brand).st = 'Confirmed';
  const fresh = all.filter((o) => o.list === 'creators' && !byId(D.creators, o.id)).map((o) => (o.row as Creator).n);
  if (fresh.length) lines.push(`${fresh.length} creators who aren't on the website: ${fresh.join(', ')}`);
  if (skipped) lines.push(`${skipped} deals were already in Hook OS`);
  return { ops: all, lines, warnings: [...warnings] };
}

export function readSheets(D: Data, sheets: SheetData[]): Result {
  const head = (s: SheetData) => (s.rows[0] || []).map((c) => norm(text(c))), parts: Result[] = [];
  sheets.filter((s) => head(s).some((h) => h.includes('poc'))).forEach((s) => parts.push(readContacts(D, s)));
  const collabs = sheets.filter((s) => head(s)[0] === 'creator' && head(s).includes('inbound') && head(s).includes('outbound'));
  if (collabs.length) parts.push(readCollabs(D, collabs));
  if (!parts.length) throw new Error("This doesn't look like the Brand Contacts or Brand Collabs file. Check the column headings");
  return { ops: parts.flatMap((p) => p.ops), lines: parts.flatMap((p) => p.lines), warnings: parts.flatMap((p) => p.warnings) };
}
