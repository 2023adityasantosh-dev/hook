import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Onest, Syne } from 'next/font/google';
import '@/styles/01-base.css';
import '@/styles/02-shell.css';
import '@/styles/03-overview.css';
import '@/styles/04-tables-drawer.css';
import '@/styles/05-pages.css';
import '@/styles/06-motion.css';
import '@/styles/07-cats.css';
import '@/styles/08-theme.css';
import '@/styles/09-theme-cats.css';
import '@/styles/10-tools.css';
import '@/styles/11-black-and-white.css';
import '@/styles/12-phone-print.css';
import '@/styles/13-app.css';

const onest = Onest({ subsets: ['latin'], variable: '--onest', display: 'swap' });
const syne = Syne({ subsets: ['latin'], variable: '--syne', display: 'swap' });

export const metadata: Metadata = { title: { default: 'Hook OS', template: '%s, Hook OS' }, description: "Hook's team dashboard", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

/** Sets the theme before the first paint, so the page never flashes the wrong colours. */
const THEME = `try{var d=document.documentElement.dataset,t=localStorage.getItem("hook-theme");d.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");if(localStorage.getItem("hook-skin")==="mono")d.skin="mono"}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${onest.variable} ${syne.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
