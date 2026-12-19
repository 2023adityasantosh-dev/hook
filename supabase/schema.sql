-- Run once in Supabase > SQL Editor.
-- Every Hook OS record is one row. Row level security is on with no policies,
-- so the public key can't read anything: only the server, with the secret key, can.
create table if not exists public.hook_rows (
  list       text        not null,
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (list, id)
);
alter table public.hook_rows enable row level security;
revoke all on public.hook_rows from anon, authenticated;
grant select, insert, update, delete on public.hook_rows to service_role;
