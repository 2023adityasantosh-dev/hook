import { Icon } from './ui';

/** Shown online until the database and passwords are in place. */
export function Setup({ steps, redirect }: { steps: [string, boolean, string][]; redirect: string }) {
  return (
    <main className="login"><div className="sec setup">
      <div className="logo"><b><Icon name="hook" /></b>Hook OS</div>
      <div><h1>Almost ready</h1><p>Add the missing values in Vercel under Settings, Environment Variables, then redeploy.</p></div>
      <div>{steps.map(([name, ok, what]) => <div className="item" key={name}><div className="body"><b>{name}</b><p>{what}</p></div><span className={`st ${ok ? 'done' : ''}`}>{ok ? 'Added' : 'Missing'}</span></div>)}</div>
      <p>In Google Cloud, use this as the authorised redirect address: <code>{redirect}</code></p>
    </div></main>
  );
}
