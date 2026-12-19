'use client';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { approve, approved, other, todos, tomorrowKey, type Todo } from '@/lib/rules';
import { burst, Cats } from '@/cats/engine';
import { DrawerHead, Empty, Icon } from './ui';
import { TaskDetail } from './views/Tasks';

/** Approves tomorrow's list as the person viewing. */
export function useApprove() {
  const { D, me, update, close } = useStore();
  return () => {
    const both = approved(D, tomorrowKey(), other(me));
    close();
    update((d) => approve(d, tomorrowKey(), me), both ? "Approved. Tomorrow's list is ready." : `Approved. Waiting on ${other(me)}.`);
    burst(); Cats.cheer(both ? "Both approved! Team's all set." : 'One down, one to go!');
    if (both) setTimeout(() => Cats.zoomies(), 700);
  };
}

export function TodoList({ items }: { items: Todo[] }) {
  const { open, close } = useStore(), router = useRouter(), ok = useApprove();
  const act = (t: Todo) => { if (t.act === 'approve') ok(); else if (t.act === 'task') open(<TaskDetail id={t.id!} />); else { close(); router.push(t.act === 'mail' ? (t.id ? `/inbox?id=${encodeURIComponent(t.id)}` : '/inbox') : '/'); } };
  return <>{items.map((t) => (
    <div className="item" key={t.act + (t.id || t.title)}><span className={`ic ${t.tone}`}><Icon name={t.icon} /></span><div className="body"><b>{t.title}</b><p>{t.text}</p></div><button className="btn sm" onClick={() => act(t)}>{t.label || 'Open'}</button></div>
  ))}</>;
}

export function Notifications() {
  const { D, me, sales } = useStore(), l = todos(D, me, sales);
  return <><DrawerHead title="Needs your attention" /><div className="db"><div>{l.length ? <TodoList items={l} /> : <Empty>You&apos;re all caught up.</Empty>}</div></div></>;
}
