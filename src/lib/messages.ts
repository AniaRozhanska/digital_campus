// Повідомлення між студентами через Supabase (таблиця messages, bucket chat-media).
// Схема та права доступу — у supabase/messages.sql і supabase/unread.sql.
import { File } from 'expo-file-system';
import { getMyId } from './friends';
import { isHidden, loadBlocksSafe } from './safety';
import { supabase } from './supabase';

export type ChatMessage = {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  image_path: string | null;
  audio_path: string | null;
  audio_duration: number | null;
  reply_to: string | null;
  reaction: string | null;
  created_at: string;
  read_at: string | null;
};

export type ChatPartner = {
  id: string;
  name: string;
  university: string;
  avatar_url: string | null;
};

export type Conversation = { partner: ChatPartner; last: ChatMessage; unread: number };

const MESSAGE_FIELDS = 'id, sender_id, receiver_id, body, image_path, audio_path, audio_duration, reply_to, reaction, created_at, read_at';
const BUCKET = 'chat-media';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function checkId(id: string) {
  if (!UUID.test(id)) throw new Error('Неправильний ID студента');
}

export { getMyId };

export function isInConversation(message: ChatMessage, me: string, other: string) {
  return (message.sender_id === me && message.receiver_id === other)
    || (message.sender_id === other && message.receiver_id === me);
}

function toPartner(p: { id: string; name: string | null; university: string | null; avatar_url: string | null }): ChatPartner {
  return {
    id: p.id,
    name: p.name?.trim() || 'Студент',
    university: p.university ?? '',
    avatar_url: p.avatar_url ?? null,
  };
}

export async function loadPartner(other: string): Promise<ChatPartner | null> {
  checkId(other);
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, university, avatar_url')
    .eq('id', other)
    .maybeSingle();
  if (error) throw error;
  return data ? toPartner(data) : null;
}

// Останні 300 повідомлень розмови, від старих до нових.
export async function loadConversation(other: string): Promise<ChatMessage[]> {
  checkId(other);
  const me = await getMyId();
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_FIELDS)
    .or(`and(sender_id.eq.${me},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${me})`)
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as ChatMessage[]).reverse();
}

// Список розмов: для кожного співрозмовника — останнє повідомлення і кількість непрочитаних.
export async function loadConversations(): Promise<Conversation[]> {
  const me = await getMyId();
  // RLS повертає лише повідомлення, де я відправник або отримувач.
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_FIELDS)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw error;

  const lastByPartner = new Map<string, ChatMessage>();
  const unreadByPartner = new Map<string, number>();
  for (const message of (data ?? []) as ChatMessage[]) {
    const other = message.sender_id === me ? message.receiver_id : message.sender_id;
    if (!lastByPartner.has(other)) lastByPartner.set(other, message);
    if (message.receiver_id === me && !message.read_at) {
      unreadByPartner.set(other, (unreadByPartner.get(other) ?? 0) + 1);
    }
  }
  // Чати із заблокованими (в будь-який бік) не показуємо.
  const blocks = await loadBlocksSafe();
  for (const other of [...lastByPartner.keys()]) {
    if (isHidden(blocks, other)) lastByPartner.delete(other);
  }
  if (lastByPartner.size === 0) return [];

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, name, university, avatar_url')
    .in('id', [...lastByPartner.keys()]);
  if (profileError) throw profileError;

  const result: Conversation[] = [];
  for (const profile of profiles ?? []) {
    const last = lastByPartner.get(profile.id);
    if (last) result.push({ partner: toPartner(profile), last, unread: unreadByPartner.get(profile.id) ?? 0 });
  }
  return result.sort((a, b) => b.last.created_at.localeCompare(a.last.created_at));
}

type NewMessage = {
  body?: string;
  replyTo?: string | null;
  imagePath?: string;
  audioPath?: string;
  audioDuration?: number;
};

export async function sendMessage(other: string, message: NewMessage): Promise<ChatMessage> {
  checkId(other);
  const me = await getMyId();
  if (other === me) throw new Error('Не можна написати самому собі');
  const { data, error } = await supabase
    .from('messages')
    .insert({
      sender_id: me,
      receiver_id: other,
      body: message.body?.trim() ?? '',
      reply_to: message.replyTo ?? null,
      image_path: message.imagePath ?? null,
      audio_path: message.audioPath ?? null,
      audio_duration: message.audioDuration != null ? Math.round(message.audioDuration) : null,
    })
    .select(MESSAGE_FIELDS)
    .single();
  if (error) throw error;
  return data as ChatMessage;
}

// Завантажує локальний файл (фото чи голосове) у сховище й повертає його шлях.
export async function uploadMedia(other: string, localUri: string, extension: string, contentType: string): Promise<string> {
  checkId(other);
  const me = await getMyId();
  const bytes = await new File(localUri).arrayBuffer();
  const path = `${me}/${other}/${Date.now()}-${Math.floor(Math.random() * 1e6)}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType, upsert: false });
  if (error) throw error;
  return path;
}

export async function removeMedia(paths: string[]) {
  if (paths.length === 0) return;
  await supabase.storage.from(BUCKET).remove(paths);
}

// Посилання на приватний файл діє годину; кешуємо його, щоб не запитувати щоразу.
const urlCache = new Map<string, { url: string; expires: number }>();

export async function mediaUrl(path: string): Promise<string> {
  const cached = urlCache.get(path);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

export async function setReaction(messageId: string, reaction: string | null) {
  const { data, error } = await supabase
    .from('messages')
    .update({ reaction })
    .eq('id', messageId)
    .select(MESSAGE_FIELDS);
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Повідомлення вже не існує');
  return data[0] as ChatMessage;
}

// Видаляє моє повідомлення для обох співрозмовників разом із файлом.
export async function deleteMessage(message: ChatMessage) {
  const { data, error } = await supabase
    .from('messages')
    .delete()
    .eq('id', message.id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Видаляти можна лише власні повідомлення');
  const files = [message.image_path, message.audio_path].filter((p): p is string => !!p);
  await removeMedia(files).catch(() => {});
}

// Скільки всього непрочитаних повідомлень прийшло мені.
export async function countUnread(): Promise<number> {
  const me = await getMyId();
  const { count, error } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('receiver_id', me)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

// Позначає прочитаними повідомлення від цього студента.
export async function markConversationRead(other: string) {
  checkId(other);
  const { error } = await supabase.rpc('mark_conversation_read', { other });
  if (error) throw error;
}

export type MessageChange =
  | { type: 'insert' | 'update'; message: ChatMessage }
  | { type: 'delete'; id: string };

// Живі оновлення: Realtime надсилає лише рядки, які дозволяє бачити RLS.
export function subscribeToMessages(onChange: (change: MessageChange) => void) {
  const channel = supabase
    .channel(`messages-${Date.now()}-${Math.random()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => {
      if (payload.eventType === 'DELETE') {
        const id = (payload.old as { id?: string }).id;
        if (id) onChange({ type: 'delete', id });
      } else {
        onChange({ type: payload.eventType === 'INSERT' ? 'insert' : 'update', message: payload.new as ChatMessage });
      }
    })
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export function messagePreview(message: ChatMessage) {
  if (message.body) return message.body;
  if (message.image_path) return '📷 Фото';
  if (message.audio_path) return '🎤 Голосове повідомлення';
  return '';
}