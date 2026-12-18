// Блокування, скарги й видалення акаунта (таблиці з supabase/safety.sql).
import { getMyId } from './friends';
import { supabase } from './supabase';

export type BlockState = 'none' | 'blocked-by-me' | 'blocked-me';

export type Blocks = {
  byMe: Set<string>;   // кого заблокувала я
  me: Set<string>;     // хто заблокував мене
};

export const NO_BLOCKS: Blocks = { byMe: new Set(), me: new Set() };

export async function loadBlocks(): Promise<Blocks> {
  const me = await getMyId();
  const { data, error } = await supabase.from('blocks').select('blocker_id, blocked_id');
  if (error) throw error;
  const blocks: Blocks = { byMe: new Set(), me: new Set() };
  for (const row of data ?? []) {
    if (row.blocker_id === me) blocks.byMe.add(row.blocked_id);
    else blocks.me.add(row.blocker_id);
  }
  return blocks;
}

// Якщо таблиці ще немає (SQL не запущено), застосунок просто працює без блокувань.
export async function loadBlocksSafe(): Promise<Blocks> {
  try { return await loadBlocks(); } catch { return NO_BLOCKS; }
}

export function blockStateFor(blocks: Blocks, other: string): BlockState {
  if (blocks.byMe.has(other)) return 'blocked-by-me';
  if (blocks.me.has(other)) return 'blocked-me';
  return 'none';
}

export const isHidden = (blocks: Blocks, other: string) => blocks.byMe.has(other) || blocks.me.has(other);

export async function blockUser(other: string) {
  const me = await getMyId();
  const { error } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: other });
  if (error) throw error;
}

export async function unblockUser(other: string) {
  const me = await getMyId();
  const { error } = await supabase.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', other);
  if (error) throw error;
}

export type BlockedStudent = { id: string; name: string; university: string | null; avatar_url: string | null };

export async function loadBlockedStudents(): Promise<BlockedStudent[]> {
  const { byMe } = await loadBlocks();
  if (byMe.size === 0) return [];
  const { data, error } = await supabase.from('profiles').select('id, name, university, avatar_url').in('id', [...byMe]);
  if (error) throw error;
  return (data ?? []) as BlockedStudent[];
}

export const REPORT_REASONS = [
  'Спам або реклама',
  'Образи чи цькування',
  'Неприйнятний вміст',
  'Фейковий профіль',
  'Погрози або небезпека',
  'Інше',
] as const;

export async function sendReport(input: { reportedId: string; reason: string; details?: string; messageId?: string; messageText?: string }) {
  const me = await getMyId();
  const { error } = await supabase.from('reports').insert({
    reporter_id: me,
    reported_id: input.reportedId,
    reason: input.reason,
    details: input.details?.trim() || null,
    message_id: input.messageId ?? null,
    message_text: input.messageText?.slice(0, 2000) ?? null,
  });
  if (error) throw error;
}

// Видаляє всі файли в папці (і на один рівень глибше: chat-media/<я>/<співрозмовник>/файл).
async function removeFolder(bucket: string, folder: string) {
  const { data, error } = await supabase.storage.from(bucket).list(folder, { limit: 1000 });
  if (error || !data) return;
  const files: string[] = [];
  for (const item of data) {
    const path = `${folder}/${item.name}`;
    if (item.id) files.push(path);
    else await removeFolder(bucket, path); // це папка
  }
  if (files.length) await supabase.storage.from(bucket).remove(files);
}

export async function deleteMyAccount() {
  const me = await getMyId();
  // Файли видаляємо через Storage API: напряму з бази Supabase їх видаляти не дозволяє.
  await Promise.allSettled([removeFolder('avatars', me), removeFolder('chat-media', me)]);
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'local' });
}
