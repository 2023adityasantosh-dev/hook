'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="sec" style={{ padding: 28 }}><h3>This page didn&apos;t load</h3><p style={{ margin: '10px 0' }}>Your saved data is safe. Try again, and tell Aditya if it keeps happening.</p><button className="btn go" onClick={reset}>Try again</button></div>;
}
