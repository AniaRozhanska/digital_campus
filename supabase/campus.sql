-- Кампус-квест і події. Запусти після game.sql і safety.sql:
-- Supabase → SQL Editor → New query → встав увесь файл → Run. Можна запускати повторно.

-- ─── Події й зустрічі ────────────────────────────────────────────────────────
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 80),
  description text check (char_length(description) <= 500),
  place_id text,                       -- id з нашого списку місць (може бути порожнім)
  place_name text not null check (char_length(place_name) between 2 and 120),
  place_address text,
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists events_starts_at_idx on public.events (starts_at);
alter table public.events enable row level security;

create table if not exists public.event_members (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_members enable row level security;

-- Події бачать усі студенти, крім тих, з ким є блокування.
drop policy if exists "events: read" on public.events;
create policy "events: read" on public.events
  for select to authenticated
  using (creator_id = auth.uid() or not public.is_blocked(auth.uid(), creator_id));

drop policy if exists "events: create as me" on public.events;
create policy "events: create as me" on public.events
  for insert to authenticated
  with check (creator_id = auth.uid() and starts_at > now() - interval '1 hour' and starts_at < now() + interval '90 days');

drop policy if exists "events: edit own" on public.events;
create policy "events: edit own" on public.events
  for update to authenticated using (creator_id = auth.uid()) with check (creator_id = auth.uid());

drop policy if exists "events: delete own" on public.events;
create policy "events: delete own" on public.events
  for delete to authenticated using (creator_id = auth.uid());

drop policy if exists "event_members: read" on public.event_members;
create policy "event_members: read" on public.event_members
  for select to authenticated using (true);

drop policy if exists "event_members: join as me" on public.event_members;
create policy "event_members: join as me" on public.event_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.events e where e.id = event_id and not public.is_blocked(auth.uid(), e.creator_id))
  );

drop policy if exists "event_members: leave as me" on public.event_members;
create policy "event_members: leave as me" on public.event_members
  for delete to authenticated using (user_id = auth.uid());

-- Автор одразу стає учасником своєї події.
create or replace function public.event_creator_joins()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.event_members (event_id, user_id) values (new.id, new.creator_id) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists events_creator_joins on public.events;
create trigger events_creator_joins after insert on public.events
  for each row execute function public.event_creator_joins();

-- ─── Кампус-квест ────────────────────────────────────────────────────────────
-- Відмітки «Я тут» на місцях з мапи (одна на місце на день).
create table if not exists public.place_visits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id text not null,
  category text not null check (category in ('Кафе', 'Навчання', 'Культура', 'Відпочинок', 'Спорт')),
  distance_m integer not null check (distance_m between 0 and 300),
  visited_on date not null default public.game_today(),
  created_at timestamptz not null default now(),
  primary key (user_id, place_id, visited_on)
);
alter table public.place_visits enable row level security;
drop policy if exists "place_visits: read own" on public.place_visits;
create policy "place_visits: read own" on public.place_visits
  for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.place_visits from anon, authenticated;

-- Виконані кроки квесту (нагорода — один раз).
create table if not exists public.quest_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  step text not null,
  reward integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, step)
);
alter table public.quest_claims enable row level security;
drop policy if exists "quest_claims: read own" on public.quest_claims;
create policy "quest_claims: read own" on public.quest_claims
  for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.quest_claims from anon, authenticated;

-- Відмітка на місці. Відстань рахує застосунок за GPS; тут — лише межа 300 м.
create or replace function public.record_visit(place text, place_category text, distance integer)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;
  if distance > 300 then raise exception 'too_far'; end if;
  insert into public.place_visits (user_id, place_id, category, distance_m)
  values (me, place, place_category, greatest(distance, 0))
  on conflict do nothing;
end $$;

-- Перевіряє кроки квесту, нараховує монети за нові й повертає прогрес.
create or replace function public.refresh_quest()
returns table (step text, title text, reward integer, done boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  s record;
  is_done boolean;
  all_done boolean := true;
begin
  if me is null then raise exception 'Спочатку увійди в акаунт'; end if;
  perform public.game_checkin();

  for s in
    select * from (values
      (1, 'profile', 'Заповни профіль: заклад, спеціальність, інтереси', 20),
      (2, 'friends', 'Знайди 3 друзів', 30),
      (3, 'chat', 'Напиши перше повідомлення', 10),
      (4, 'visit_study', 'Відміться в навчальному просторі', 25),
      (5, 'visit_cafe', 'Відміться в кав’ярні', 25),
      (6, 'visit_culture', 'Відміться в музеї', 25),
      (7, 'event', 'Створи подію або долучись до неї', 20),
      (8, 'adventure', 'Заверши пригоду з автомата', 25),
      (9, 'graduate', 'Пройди весь квест', 100)
    ) as v (n, step, title, reward)
    order by n
  loop
    if s.step = 'profile' then
      select exists (
        select 1 from public.profiles p
        where p.id = me and coalesce(trim(p.university), '') <> '' and coalesce(trim(p.specialty), '') <> ''
          and coalesce(p.interests::text, '') not in ('', '{}', '[]', 'null')
      ) into is_done;
    elsif s.step = 'friends' then
      select count(*) >= 3 from public.friend_requests r
      where r.status = 'accepted' and (r.sender_id = me or r.receiver_id = me) into is_done;
    elsif s.step = 'chat' then
      select exists (select 1 from public.messages m where m.sender_id = me) into is_done;
    elsif s.step = 'visit_study' then
      select exists (select 1 from public.place_visits v where v.user_id = me and v.category = 'Навчання') into is_done;
    elsif s.step = 'visit_cafe' then
      select exists (select 1 from public.place_visits v where v.user_id = me and v.category = 'Кафе') into is_done;
    elsif s.step = 'visit_culture' then
      select exists (select 1 from public.place_visits v where v.user_id = me and v.category = 'Культура') into is_done;
    elsif s.step = 'event' then
      select exists (select 1 from public.event_members em where em.user_id = me) into is_done;
    elsif s.step = 'adventure' then
      select exists (select 1 from public.adventures a where a.user_id = me and a.completed_at is not null) into is_done;
    else
      is_done := all_done;
    end if;

    if not is_done and s.step <> 'graduate' then all_done := false; end if;

    if is_done then
      insert into public.quest_claims (user_id, step, reward) values (me, s.step, s.reward) on conflict do nothing;
      if found then
        update public.player_stats set coins = coins + s.reward, xp = xp + s.reward where user_id = me;
      end if;
    end if;

    step := s.step; title := s.title; reward := s.reward; done := is_done;
    return next;
  end loop;
end $$;

revoke all on function public.record_visit(text, text, integer) from public, anon;
revoke all on function public.refresh_quest() from public, anon;
grant execute on function public.record_visit(text, text, integer) to authenticated;
grant execute on function public.refresh_quest() to authenticated;
