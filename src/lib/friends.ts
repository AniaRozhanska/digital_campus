// Робота із запитами в друзі через Supabase (таблиця friend_requests).
// Один рядок таблиці — один запит між двома студентами:
//   pending — очікує відповіді, accepted — друзі, rejected — відхилено.
import { supabase } from './supabase';

export type FriendStatus = 'pending' | 'accepted' | 'rejected';

export type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: FriendStatus;
  created_at: string;
  updated_at: string;
};

export type FriendProfile = {
  id: string;
  name: string;
  university: string;
  specialty: string;
  course: string;
  avatar_url: string | null;
};

export type Relation =
  | { state: 'none' }
  | { state: 'sent'; request: FriendRequest }
  | { state: 'incoming'; request: FriendRequest }
  | { state: 'friends'; request: FriendRequest };

export type FriendEntry = { request: FriendRequest; profile: FriendProfile };
export type FriendLists = { friends: FriendEntry[]; incoming: FriendEntry[]; sent: FriendEntry[] };

const REQUEST_FIELDS = 'id, sender_id, receiver_id, status, created_at, updated_at';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function checkId(id: string) {
  if (!UUID.test(id)) throw new Error('Неправильний ID студента');
}

export async function getMyId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('Спочатку увійди в акаунт');
  return user.id;
}

// Визначає стосунки між мною та іншим студентом за всіма запитами між нами.
export function relationFrom(rows: FriendRequest[], me: string, other: string): Relation {
  const pair = rows.filter(r =>
    (r.sender_id === me && r.receiver_id === other) ||
    (r.sender_id === other && r.receiver_id === me));

  const accepted = pair.find(r => r.status === 'accepted');
  if (accepted) return { state: 'friends', request: accepted };

  const incoming = pair.find(r => r.status === 'pending' && r.receiver_id === me);
  if (incoming) return { state: 'incoming', request: incoming };

  // Відхилений запит відправник бачить як «надісланий»:
  // так його не засмучує відмова, і він не може надсилати запити повторно.
  const sent = pair.find(r => r.sender_id === me && (r.status === 'pending' || r.status === 'rejected'));
  if (sent) return { state: 'sent', request: sent };

  return { state: 'none' };
}

export async function getRelation(other: string): Promise<Relation> {
  checkId(other);
  const me = await getMyId();
  const { data, error } = await supabase
    .from('friend_requests')
    .select(REQUEST_FIELDS)
    .or(`and(sender_id.eq.${me},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${me})`);
  if (error) throw error;
  return relationFrom((data ?? []) as FriendRequest[], me, other);
}

export async function loadFriendLists(): Promise<FriendLists> {
  const me = await getMyId();
  // RLS повертає лише запити, де я відправник або отримувач.
  const { data, error } = await supabase
    .from('friend_requests')
    .select(REQUEST_FIELDS)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as FriendRequest[];

  const lists: FriendLists = { friends: [], incoming: [], sent: [] };
  const others = [...new Set(rows.map(r => (r.sender_id === me ? r.receiver_id : r.sender_id)))];
  if (others.length === 0) return lists;

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, name, university, specialty, course, avatar_url')
    .in('id', others);
  if (profileError) throw profileError;

  const byId = new Map<string, FriendProfile>();
  for (const p of profiles ?? []) {
    byId.set(p.id, {
      id: p.id,
      name: p.name?.trim() || 'Студент',
      university: p.university ?? '',
      specialty: p.specialty ?? '',
      course: p.course ? String(p.course) : '',
      avatar_url: p.avatar_url ?? null,
    });
  }

  for (const other of others) {
    const profile = byId.get(other);
    if (!profile) continue;
    const relation = relationFrom(rows, me, other);
    if (relation.state === 'friends') lists.friends.push({ request: relation.request, profile });
    else if (relation.state === 'incoming') lists.incoming.push({ request: relation.request, profile });
    else if (relation.state === 'sent') lists.sent.push({ request: relation.request, profile });
  }
  return lists;
}

export async function sendFriendRequest(other: string): Promise<Relation> {
  checkId(other);
  const me = await getMyId();
  if (other === me) throw new Error('Не можна додати в друзі самого себе');

  const current = await getRelation(other);
  if (current.state === 'friends' || current.state === 'sent') return current;

  // Якщо цей студент уже надіслав мені запит — просто приймаємо його.
  if (current.state === 'incoming') {
    await respondToRequest(current.request.id, 'accepted');
    return getRelation(other);
  }

  const { error } = await supabase
    .from('friend_requests')
    .insert({ sender_id: me, receiver_id: other, status: 'pending' });
  // 23505 — такий запит уже є (наприклад, натиснули кнопку двічі).
  if (error && error.code !== '23505') throw error;
  return getRelation(other);
}

export async function respondToRequest(requestId: string, status: 'accepted' | 'rejected') {
  const { data, error } = await supabase
    .from('friend_requests')
    .update({ status })
    .eq('id', requestId)
    .eq('status', 'pending')
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Цей запит уже неактуальний. Онови список.');
}

// Скасувати свій запит (відправник) або видалити з друзів (будь-хто з двох).
export async function deleteRequest(requestId: string) {
  const { data, error } = await supabase
    .from('friend_requests')
    .delete()
    .eq('id', requestId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Не вдалося видалити. Можливо, запит уже змінився.');
}

export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message
    : error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message)
      : '';
  if (!message) return 'Щось пішло не так. Спробуй ще раз.';
  if (/too_far/i.test(message)) return 'Ти задалеко від цього місця. Підійди ближче (до 300 м).';
  if (/blocked_user/i.test(message)) return 'Спілкування недоступне: один із вас заблокував іншого.';
  if (/duplicate key value.*blocks_pkey/i.test(message)) return 'Цього студента вже заблоковано.';
  if (/auth session missing|jwt expired|not authenticated|permission denied for function/i.test(message)) return 'Спочатку увійди в акаунт';
  if (/could not find the function|relation .* does not exist|could not find the table/i.test(message)) {
    return 'У Supabase бракує таблиць або функцій. Виконай SQL-файли з папки supabase/';
  }
  if (/network|fetch/i.test(message)) return 'Немає з’єднання з сервером. Перевір інтернет.';
  return message;
}