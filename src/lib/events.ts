// Події й зустрічі студентів (таблиці events і event_members з supabase/campus.sql).
import { getMyId } from './friends';
import { supabase } from './supabase';

export type CampusEvent = {
  id: string;
  creator_id: string;
  title: string;
  description: string | null;
  place_id: string | null;
  place_name: string;
  place_address: string | null;
  starts_at: string;
  members: string[];
  creatorName: string;
};

type Row = Omit<CampusEvent, 'members' | 'creatorName'> & { event_members: { user_id: string }[] | null };

export async function loadEvents(limit = 50): Promise<CampusEvent[]> {
  const since = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('events')
    .select('id, creator_id, title, description, place_id, place_name, place_address, starts_at, event_members(user_id)')
    .gte('starts_at', since)
    .order('starts_at', { ascending: true })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  const creators = [...new Set(rows.map(r => r.creator_id))];
  const names = new Map<string, string>();
  if (creators.length) {
    const { data: profiles } = await supabase.from('profiles').select('id, name').in('id', creators);
    for (const p of profiles ?? []) names.set(p.id, p.name ?? 'Студент');
  }
  return rows.map(({ event_members, ...e }) => ({
    ...e,
    members: (event_members ?? []).map(m => m.user_id),
    creatorName: names.get(e.creator_id) ?? 'Студент',
  }));
}

export async function createEvent(input: { title: string; description?: string; placeId?: string | null; placeName: string; placeAddress?: string | null; startsAt: Date }) {
  const me = await getMyId();
  const { error } = await supabase.from('events').insert({
    creator_id: me,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    place_id: input.placeId ?? null,
    place_name: input.placeName,
    place_address: input.placeAddress ?? null,
    starts_at: input.startsAt.toISOString(),
  });
  if (error) throw error;
}

export async function joinEvent(id: string) {
  const me = await getMyId();
  const { error } = await supabase.from('event_members').insert({ event_id: id, user_id: me });
  if (error && !/duplicate key/i.test(error.message)) throw error;
}

export async function leaveEvent(id: string) {
  const me = await getMyId();
  const { error } = await supabase.from('event_members').delete().eq('event_id', id).eq('user_id', me);
  if (error) throw error;
}

export async function deleteEvent(id: string) {
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw error;
}

const DAYS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function formatEventTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (same(d, today)) return `Сьогодні, ${time}`;
  if (same(d, tomorrow)) return `Завтра, ${time}`;
  return `${DAYS[d.getDay()]}, ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}, ${time}`;
}
