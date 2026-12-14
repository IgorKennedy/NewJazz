-- Atualização 2: orçamentos salvos da calculadora + avaliações dos clientes.
-- Rode uma vez no Supabase: SQL Editor > New query > Run

create table quotes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  client_name text,
  event_date date,
  total numeric default 0,
  status text default 'Rascunho',
  data jsonb not null default '{}'
);
alter table quotes enable row level security;
create policy "admin quotes" on quotes for all to authenticated using (true) with check (true);

-- Avaliações dos clientes (precisam da sua aprovação para aparecer no site)
create table reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null,
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 10 and 800),
  consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected'))
);
alter table reviews enable row level security;
create policy "avaliacao envio" on reviews for insert to anon, authenticated with check (consent = true and status = 'pending');
create policy "avaliacoes aprovadas" on reviews for select using (status = 'approved');
create policy "admin avaliacoes" on reviews for all to authenticated using (true) with check (true);
