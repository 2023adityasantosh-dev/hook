import { mode, trusted } from '@/lib/server/session';
import { finish } from '@/lib/server/google';

export const dynamic = 'force-dynamic';
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** A small page that moves on by itself. A plain redirect would arrive without the login cookie, because the visit began on Google's site. */
const page = (body: string, next = '', status = 200) => new Response(
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hook OS</title>${next && `<meta http-equiv="refresh" content="0;url=${next}">`}<body style="font:17px/1.5 system-ui;display:grid;place-content:center;min-height:90vh;padding:24px;text-align:center;color-scheme:light dark">${body}</body></html>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function GET(req: Request) {
  if (mode() === 'setup' || !(await trusted())) return page('<p>Not available.</p>', '', 404);
  try {
    const next = await finish(new URL(req.url).searchParams);
    return page(`<p>Done. <a href="${next}">Open Hook OS</a></p>`, next);
  } catch (e) {
    return page(`<p>${safe((e as Error).message)}.</p><p><a href="/">Back to Hook OS</a></p>`, '', 400);
  }
}
