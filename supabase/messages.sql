-- Повідомлення між студентами (Digital Campus).
-- Виконай цей файл один раз у Supabase: Dashboard → SQL Editor → New query → Run.

-- 1. Таблиця повідомлень: один рядок — одне повідомлення.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  image_path text,
  audio_path text,
  audio_duration integer check (audio_duration is null or audio_duration >= 0),
  reply_to uuid references public.messages (id) on delete set null,
  reaction text check (reaction is null or char_length(reaction) <= 16),
  created_at timestamptz not null default now(),
  constraint messages_not_self check (sender_id <> receiver_id),
  constraint messages_not_empty check (body <> '' or image_path is not null or audio_path is not null)
);

create index if not exists messages_pair_idx on public.messages (sender_id, receiver_id, created_at desc);
create index if not exists messages_receiver_idx on public.messages (receiver_id, created_at desc);

-- 2. Доступ (RLS): кожен бачить лише свої розмови.
alter table public.messages enable row level security;

drop policy if exists "messages: read own" on public.messages;
create policy "messages: read own" on public.messages
  for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "messages: send as me" on public.messages;
create policy "messages: send as me" on public.messages
  for insert to authenticated
  with check (auth.uid() = sender_id);

drop policy if exists "messages: react in own chats" on public.messages;
create policy "messages: react in own chats" on public.messages
  for update to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id)
  with check (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "messages: delete my own" on public.messages;
create policy "messages: delete my own" on public.messages
  for delete to authenticated
  using (auth.uid() = sender_id);

-- Змінювати можна лише реакцію, а не текст чи автора повідомлення.
revoke update on public.messages from anon, authenticated;
grant update (reaction) on public.messages to authenticated;

-- 3. Realtime: нові повідомлення приходять одразу, без оновлення екрана.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- 4. Сховище для фото та голосових: приватний bucket chat-media.
-- Шлях файлу: <відправник>/<отримувач>/<назва файлу>.
insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', false)
on conflict (id) do nothing;

drop policy if exists "chat-media: upload as sender" on storage.objects;
create policy "chat-media: upload as sender" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "chat-media: read own chats" on storage.objects;
create policy "chat-media: read own chats" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'chat-media'
    and auth.uid()::text in ((storage.foldername(name))[1], (storage.foldername(name))[2])
  );

drop policy if exists "chat-media: delete as sender" on storage.objects;
create policy "chat-media: delete as sender" on storage.objects
  for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);
