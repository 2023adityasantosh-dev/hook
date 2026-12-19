'use client';
import { useHit, useStore } from '@/lib/store';
import { CAMP_STAGES } from '@/lib/constants';
import { brandName, byId, creatorName } from '@/lib/rules';
import { inr, newId, num } from '@/lib/format';
import { edit, Field, FormDrawer, Icon, PageHead, Select, useDelete } from '../ui';
import { useCreatorOptions } from './Deals';

export function Campaigns() {
  const { D, open } = useStore(), hit = useHit();
  return <>
    <PageHead title="Campaigns" text="From first enquiry to payment." sample={D.camps}><button className="btn go" onClick={() => open(<CampaignForm />)}><Icon name="plus" />New campaign</button></PageHead>
    <div className="board">{CAMP_STAGES.map((s) => { const l = D.camps.filter((c) => c.stage === s && hit(c.n, c.brand, ...c.cr.map((x) => creatorName(D, x)))); return (
      <div className="lane" key={s}><h4>{s}<span>{l.length}</span></h4>{l.map((c) => (
        <button className="camp" key={c.id} onClick={() => open(<CampaignForm id={c.id} />)}><b>{c.n}</b><small>{c.brand}{!!c.val && `, ${inr(c.val)} quoted`}</small>{c.cr.length > 0 && <span className="chips">{c.cr.map((x) => <span className="chip" key={x}>{creatorName(D, x)}</span>)}</span>}</button>))}
      </div>); })}</div>
  </>;
}

export function CampaignForm({ id }: { id?: string }) {
  const { D, me, update } = useStore(), del = useDelete(), old = id ? byId(D.camps, id) : undefined, names = useCreatorOptions();
  if (id && !old) return null;
  const c = old || { n: '', brand: '', cr: [] as string[], stage: CAMP_STAGES[0], val: 0 }, all = [...names, ...c.cr.filter((x) => !names.some((n) => n[0] === x)).map((x) => [x, creatorName(D, x)] as [string, string])];
  return (
    <FormDrawer title={old ? 'Edit campaign' : 'New campaign'} onDelete={old && (() => del('this campaign', (d) => { d.camps = d.camps.filter((x) => x.id !== id); }))}
      onSave={(v, form) => {
        const cr = new FormData(form).getAll('cr') as string[];
        if (!v.n.trim() || !v.brand.trim()) return 'Add a name and a brand';
        update((d) => { const row = { n: v.n.trim(), brand: brandName(d, v.brand, me, { st: 'Enquiry' }), stage: v.stage, val: num(v.val), cr }; if (old) edit(byId(d.camps, old.id), row); else d.camps.push({ id: newId(), ...row }); }, old ? 'Campaign saved' : 'Campaign added');
      }}>
      <Field wide label="Campaign" name="n" defaultValue={c.n} required /><Field label="Brand" name="brand" defaultValue={c.brand} list="brands" required /><datalist id="brands">{D.brands.map((b) => <option key={b.id} value={b.n} />)}</datalist>
      <Select label="Stage" name="stage" items={CAMP_STAGES} defaultValue={c.stage} /><Field label="Amount quoted (₹)" name="val" type="number" min="0" step="any" defaultValue={c.val || ''} />
      <fieldset className="f w picks"><legend>Creators</legend><div>{all.map(([k, n]) => <label className="ck" key={k}><input type="checkbox" name="cr" value={k} defaultChecked={c.cr.includes(k)} />{n}</label>)}</div></fieldset>
    </FormDrawer>
  );
}
