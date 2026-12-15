-- Atualização 3: valores padrão da calculadora (privados) e selo de cliente verificado nas avaliações.
-- Rode uma vez no Supabase: SQL Editor > New query > Run

create table app_config (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'
);
alter table app_config enable row level security;
create policy "admin config" on app_config for all to authenticated using (true) with check (true);
insert into app_config (id) values (1) on conflict do nothing;

alter table reviews add column if not exists verified boolean not null default false;
-- visitantes NÃO podem se auto-verificar: só o administrador marca o selo
drop policy if exists "avaliacao envio" on reviews;
create policy "avaliacao envio" on reviews for insert to anon, authenticated
  with check (consent = true and status = 'pending' and verified = false);
