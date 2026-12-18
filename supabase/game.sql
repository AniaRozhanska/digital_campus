-- Гейміфікація Digital Campus: монети, рівень, серія днів, завдання дня,
-- обраний герой і «Автомат пригод».
-- Виконай цей файл один раз у Supabase: Dashboard → SQL Editor → New query → Run.
-- Потрібні вже створені таблиці friend_requests і messages.

-- «Сьогодні» рахуємо за київським часом.
create or replace function public.game_today()
returns date language sql stable as $$
  select (now() at time zone 'Europe/Kyiv')::date;
$$;

create or replace function public.game_day_start()
returns timestamptz language sql stable as $$
  select (public.game_today())::timestamp at time zone 'Europe/Kyiv';
$$;

-- 1. Рахунок гравця.
create table if not exists public.player_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coins integer not null default 0 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  streak integer not null default 0,
  last_active date,
  mascot text not null default 'byte' check (mascot in ('byte', 'floppy', 'pix', 'cappy')),
  last_free_spin date,
  created_at timestamptz not null default now()
);

alter table public.player_stats enable row level security;

drop policy if exists "player_stats: read own" on public.player_stats;
create policy "player_stats: read own" on public.player_stats
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "player_stats: choose mascot" on public.player_stats;
create policy "player_stats: choose mascot" on public.player_stats
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Монети, досвід і серію змінюють лише функції нижче. Напряму — тільки героя.
revoke insert, update, delete on public.player_stats from anon, authenticated;
grant update (mascot) on public.player_stats to authenticated;

-- 2. Виконані завдання дня (щоб не отримати нагороду двічі).
create table if not exists public.task_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  task text not null,
  day date not null,
  reward integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, task, day)
);

alter table public.task_claims enable row level security;
drop policy if exists "task_claims: read own" on public.task_claims;
create policy "task_claims: read own" on public.task_claims
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.task_claims from anon, authenticated;

-- 3. Пригоди з автомата.
create table if not exists public.adventures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  place_id text not null,
  place_name text not null,
  companion text not null,
  bonus integer not null check (bonus between 1 and 3),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists adventures_user_idx on public.adventures (user_id, created_at desc);

alter table public.adventures enable row level security;
drop policy if exists "adventures: read own" on public.adventures;
create policy "adventures: read own" on public.adventures
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete on public.adventures from anon, authenticated;

-- 4. Вхід у гру: створює рахунок і оновлює серію днів.
create or replace function public.game_checkin()
returns public.player_stats
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  today date := public.game_today();
  result public.player_stats;
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;

  insert into public.player_stats (user_id) values (me) on conflict (user_id) do nothing;

  update public.player_stats
  set streak = case
        when last_active = today then streak
        when last_active = today - 1 then streak + 1
        else 1
      end,
      last_active = today
  where user_id = me
  returning * into result;

  return result;
end $$;

-- 5. Завдання дня: перевіряє, що виконано, і нараховує монети за нове.
create or replace function public.refresh_daily_tasks()
returns table (task text, title text, reward integer, done boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  today date := public.game_today();
  day_start timestamptz := public.game_day_start();
  t record;
  is_done boolean;
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;
  perform public.game_checkin();

  for t in
    select * from (values
      ('accept_request', 'Прийняти запит у друзі', 20),
      ('first_message', 'Написати першим новому знайомому', 15),
      ('send_message', 'Надіслати повідомлення другу', 5)
    ) as v (task, title, reward)
  loop
    if t.task = 'accept_request' then
      select exists (
        select 1 from public.friend_requests r
        where r.receiver_id = me and r.status = 'accepted'
          and greatest(r.created_at, r.updated_at) >= day_start
      ) into is_done;
    elsif t.task = 'first_message' then
      -- Сьогодні написала людині, з якою раніше не листувалася.
      select exists (
        select 1 from public.messages m
        where m.sender_id = me and m.created_at >= day_start
          and not exists (
            select 1 from public.messages old
            where old.created_at < day_start
              and ((old.sender_id = me and old.receiver_id = m.receiver_id)
                or (old.sender_id = m.receiver_id and old.receiver_id = me))
          )
      ) into is_done;
    else
      select exists (
        select 1 from public.messages m
        where m.sender_id = me and m.created_at >= day_start
      ) into is_done;
    end if;

    if is_done then
      insert into public.task_claims (user_id, task, day, reward)
      values (me, t.task, today, t.reward)
      on conflict do nothing;
      if found then
        update public.player_stats
        set coins = coins + t.reward, xp = xp + t.reward
        where user_id = me;
      end if;
    end if;

    task := t.task; title := t.title; reward := t.reward; done := is_done;
    return next;
  end loop;
end $$;

-- 6. Автомат пригод: одна безкоштовна прокрутка на день, далі — 15 монет.
create or replace function public.spin_adventure()
returns public.adventures
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  today date := public.game_today();
  stats public.player_stats;
  places text[][] := array[
    ['urban', 'URBAN бібліотека'],
    ['coffee-mine', 'Львівська копальня кави'],
    ['old-lion', 'Книгарня-кав’ярня Старого Лева'],
    ['stryiskyi', 'Стрийський парк'],
    ['mediatheque', 'Львівська Медіатека'],
    ['sense', 'Sense Hub Lviv'],
    ['eurosport', 'Спорткомплекс «Євроспорт»'],
    ['grand-cafe', 'Grand Cafe Leopolis']
  ];
  companions text[] := array[
    'Студент зі спільним інтересом',
    'Твій друг із Digital Campus',
    'Новий знайомий з іншого коледжу',
    'Хтось, кому ти ще не писала'
  ];
  pick integer;
  roll double precision := random();
  result public.adventures;
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;
  perform public.game_checkin();

  select * into stats from public.player_stats where user_id = me for update;

  if stats.last_free_spin is distinct from today then
    update public.player_stats set last_free_spin = today where user_id = me;
  elsif stats.coins >= 15 then
    update public.player_stats set coins = coins - 15 where user_id = me;
  else
    raise exception 'Не вистачає монет: потрібно 15';
  end if;

  pick := 1 + floor(random() * array_length(places, 1))::integer;

  insert into public.adventures (user_id, place_id, place_name, companion, bonus)
  values (
    me,
    places[pick][1],
    places[pick][2],
    companions[1 + floor(random() * array_length(companions, 1))::integer],
    case when roll < 0.6 then 1 when roll < 0.9 then 2 else 3 end
  )
  returning * into result;

  return result;
end $$;

-- 7. «Я на місці»: завершує пригоду й дає 10 монет × бонус.
create or replace function public.complete_adventure(adventure uuid)
returns public.player_stats
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a public.adventures;
  result public.player_stats;
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;

  update public.adventures set completed_at = now()
  where id = adventure and user_id = me and completed_at is null
  returning * into a;

  if a.id is null then raise exception 'Пригоду вже завершено або не знайдено'; end if;

  update public.player_stats
  set coins = coins + 10 * a.bonus, xp = xp + 10 * a.bonus
  where user_id = me
  returning * into result;

  return result;
end $$;

revoke all on function public.game_checkin() from public, anon;
revoke all on function public.refresh_daily_tasks() from public, anon;
revoke all on function public.spin_adventure() from public, anon;
revoke all on function public.complete_adventure(uuid) from public, anon;
grant execute on function public.game_checkin() to authenticated;
grant execute on function public.refresh_daily_tasks() to authenticated;
grant execute on function public.spin_adventure() to authenticated;
grant execute on function public.complete_adventure(uuid) to authenticated;
