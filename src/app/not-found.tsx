import Link from 'next/link';
export default function NotFound() { return <main style={{ padding: 40 }}><h1>That page doesn&apos;t exist</h1><p style={{ margin: '12px 0' }}><Link className="link" href="/">Go to the overview</Link></p></main>; }
