-- Безпека користувачів: блокування, скарги й видалення акаунта.
-- Запусти один раз у Supabase → SQL Editor → New query → Run. Можна запускати повторно.

-- ─── Блокування ──────────────────────────────────────────────────────────────
create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;

-- Бачиш блокування, де ти одна зі сторін: так застосунок знає, що писати цій людині не можна.
drop policy if exists "blocks: read own" on public.blocks;
create policy "blocks: read own" on public.blocks
  for select to authenticated
  using (auth.uid() = blocker_id or auth.uid() = blocked_id);

drop policy if exists "blocks: block as me" on public.blocks;
create policy "blocks: block as me" on public.blocks
  for insert to authenticated
  with check (auth.uid() = blocker_id);

drop policy if exists "blocks: unblock my own" on public.blocks;
create policy "blocks: unblock my own" on public.blocks
  for delete to authenticated
  using (auth.uid() = blocker_id);

-- Чи заблокував хтось із двох іншого (в будь-який бік).
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- Заблокованим не можна надіслати повідомлення чи запит у друзі.
create or replace function public.reject_if_blocked()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_blocked(new.sender_id, new.receiver_id) then
    raise exception 'blocked_user';
  end if;
  return new;
end;
$$;

drop trigger if exists messages_reject_blocked on public.messages;
create trigger messages_reject_blocked before insert on public.messages
  for each row execute function public.reject_if_blocked();

drop trigger if exists friend_requests_reject_blocked on public.friend_requests;
create trigger friend_requests_reject_blocked before insert on public.friend_requests
  for each row execute function public.reject_if_blocked();

-- Після блокування: прибрати дружбу/запити і позначити повідомлення від цієї людини прочитаними.
create or replace function public.after_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friend_requests
  where (sender_id = new.blocker_id and receiver_id = new.blocked_id)
     or (sender_id = new.blocked_id and receiver_id = new.blocker_id);
  update public.messages set read_at = now()
  where sender_id = new.blocked_id and receiver_id = new.blocker_id and read_at is null;
  return new;
end;
$$;

drop trigger if exists blocks_after_insert on public.blocks;
create trigger blocks_after_insert after insert on public.blocks
  for each row execute function public.after_block();

-- ─── Скарги ──────────────────────────────────────────────────────────────────
-- Переглядати скарги може адміністратор у Supabase → Table Editor → reports.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references auth.users (id) on delete set null,
  reported_id uuid not null references auth.users (id) on delete cascade,
  message_id uuid references public.messages (id) on delete set null,
  message_text text,                 -- копія тексту, щоб скарга мала сенс і після видалення повідомлення
  reason text not null check (char_length(reason) between 1 and 60),
  details text check (char_length(details) <= 1000),
  status text not null default 'new' check (status in ('new', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;

drop policy if exists "reports: send as me" on public.reports;
create policy "reports: send as me" on public.reports
  for insert to authenticated
  with check (auth.uid() = reporter_id and reported_id <> auth.uid() and status = 'new');

drop policy if exists "reports: read own" on public.reports;
create policy "reports: read own" on public.reports
  for select to authenticated
  using (auth.uid() = reporter_id);

-- ─── Видалення акаунта ───────────────────────────────────────────────────────
-- Файли (аватар, фото й голосові) застосунок видаляє через Storage API перед викликом цієї функції.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  delete from public.messages where sender_id = me or receiver_id = me;
  delete from public.friend_requests where sender_id = me or receiver_id = me;
  delete from public.profiles where id = me;
  -- Решта (ігрові дані, блокування, скарги на цього користувача) видаляється каскадно.
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.is_blocked(uuid, uuid) from public, anon;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;
