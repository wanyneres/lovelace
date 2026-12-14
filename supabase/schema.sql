-- Rode este script uma vez no Supabase: SQL Editor > New query > Run.
-- Uma linha por pessoa: o documento inteiro do app (matérias, páginas, tarefas, notas, aparência…).
create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  client_updated_at bigint not null,          -- ms da última alteração feita no aparelho
  updated_at timestamptz not null default now()
);

-- Segurança: cada pessoa só enxerga e altera a PRÓPRIA linha.
alter table public.user_data enable row level security;

drop policy if exists "ler os proprios dados" on public.user_data;
drop policy if exists "criar os proprios dados" on public.user_data;
drop policy if exists "alterar os proprios dados" on public.user_data;
drop policy if exists "apagar os proprios dados" on public.user_data;

create policy "ler os proprios dados" on public.user_data for select using (auth.uid() = user_id);
create policy "criar os proprios dados" on public.user_data for insert with check (auth.uid() = user_id);
create policy "alterar os proprios dados" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar os proprios dados" on public.user_data for delete using (auth.uid() = user_id);

-- ====== Nome de usuário (entrar com usuário ou e-mail) ======
-- Pode rodar de novo sem problema.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[a-z0-9_]{3,20}$'),   -- sempre minúsculo
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (username);

alter table public.profiles enable row level security;
drop policy if exists "ler o proprio perfil" on public.profiles;
drop policy if exists "criar o proprio perfil" on public.profiles;
drop policy if exists "alterar o proprio perfil" on public.profiles;
create policy "ler o proprio perfil" on public.profiles for select using (auth.uid() = user_id);
create policy "criar o proprio perfil" on public.profiles for insert with check (auth.uid() = user_id);
create policy "alterar o proprio perfil" on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Ao criar a conta, o app manda o usuário em user_metadata; este gatilho cria o perfil (vale mesmo com confirmação de e-mail ligada).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
begin
  if u ~ '^[a-z0-9_]{3,20}$' then
    insert into public.profiles (user_id, username) values (new.id, u);  -- usuário repetido => o cadastro falha
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Funções chamáveis ANTES do login (por isso security definer):
-- o app descobre o e-mail de um usuário para poder entrar, e checa se um nome está livre.
create or replace function public.email_for_username(u text) returns text
language sql stable security definer set search_path = public, auth as $$
  select au.email::text from public.profiles p join auth.users au on au.id = p.user_id where p.username = lower(trim(u));
$$;
create or replace function public.username_available(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = lower(trim(u)));
$$;
revoke all on function public.email_for_username(text), public.username_available(text) from public;
grant execute on function public.email_for_username(text), public.username_available(text) to anon, authenticated;

-- Projetos criados sem "Grant API access to new tables": libera as tabelas para quem está logado (as regras de linha acima limitam cada pessoa à própria linha).
grant select, insert, update, delete on public.user_data, public.profiles to authenticated;
