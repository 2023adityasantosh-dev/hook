import type { Cell, SheetData } from './import';

/** A small .xlsx reader: text, numbers and links. It runs in the browser, so the file itself is never uploaded. */
async function unzip(buf: ArrayBuffer) {
  const v = new DataView(buf), b = new Uint8Array(buf), files = new Map<string, () => Promise<string>>();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("This isn't an Excel (.xlsx) file");
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const raw = b.slice(start, start + size);
    files.set(name, async () => (how === 0 ? new TextDecoder().decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return files;
}
const column = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function readXlsx(file: File): Promise<SheetData[]> {
  if (file.size > 10_000_000) throw new Error('That file is too large (10 MB at most)');
  const z = await unzip(await file.arrayBuffer());
  const xml = async (n: string) => { const f = z.get(n); return f ? new DOMParser().parseFromString(await f(), 'application/xml') : null; };
  const all = (d: Document | Element | null, t: string) => [...(d?.getElementsByTagNameNS('*', t) || [])];
  const rid = (e: Element) => e.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
  const rels = async (n: string) => new Map(all(await xml(n), 'Relationship').map((r) => [r.getAttribute('Id') || '', r.getAttribute('Target') || '']));
  const strings = all(await xml('xl/sharedStrings.xml'), 'si').map((s) => all(s, 't').map((t) => t.textContent).join(''));
  const book = await rels('xl/_rels/workbook.xml.rels'), out: SheetData[] = [];
  for (const s of all(await xml('xl/workbook.xml'), 'sheet')) {
    const path = 'xl/' + (book.get(rid(s)) || '').replace(/^\/?(xl\/)?/, ''), doc = await xml(path), rows: Cell[][] = [];
    const links = await rels(path.replace(/([^/]+)$/, '_rels/$1.rels'));
    const urls = new Map(all(doc, 'hyperlink').map((h) => [(h.getAttribute('ref') || '').split(':')[0], links.get(rid(h)) || '']));
    for (const c of all(doc, 'c')) {
      const ref = c.getAttribute('r') || 'A1', t = c.getAttribute('t'), raw = all(c, 'v')[0]?.textContent ?? '', r = +ref.replace(/\D/g, '') - 1;
      const v = t === 's' ? strings[+raw] : t === 'inlineStr' ? all(c, 't').map((x) => x.textContent).join('') : t === 'str' || raw === '' ? raw : +raw;
      (rows[r] ||= [])[column(ref)] = { v: v ?? '', link: urls.get(ref) || all(c, 'f')[0]?.textContent?.match(/HYPERLINK\("([^"]+)"/i)?.[1] };
    }
    out.push({ name: s.getAttribute('name') || '', rows: Array.from(rows, (r) => Array.from(r || [], (c) => c || { v: '' })) });
  }
  return out;
}
