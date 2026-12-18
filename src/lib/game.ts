// Гейміфікація: монети, рівень, серія днів, завдання дня, герой і автомат пригод.
// Схема та функції — у supabase/game.sql. Монети змінює лише сервер.
import { getMyId } from './friends';
import { supabase } from './supabase';

export type MascotId = 'byte' | 'floppy' | 'pix' | 'cappy';

export type PlayerStats = {
  user_id: string;
  coins: number;
  xp: number;
  streak: number;
  last_active: string | null;
  mascot: MascotId;
  last_free_spin: string | null;
};

export type DailyTask = { task: string; title: string; reward: number; done: boolean };

export type Adventure = {
  id: string;
  place_id: string;
  place_name: string;
  companion: string;
  bonus: number;
  completed_at: string | null;
  created_at: string;
};

export const SPIN_COST = 15;
export const XP_PER_LEVEL = 100;

export function levelInfo(xp: number) {
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const progress = (xp % XP_PER_LEVEL) / XP_PER_LEVEL;
  return { level, progress };
}

// Сьогоднішня дата за Києвом у форматі YYYY-MM-DD — як на сервері.
export function kyivToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
}

export function hasFreeSpin(stats: PlayerStats | null) {
  return !!stats && stats.last_free_spin !== kyivToday();
}

export async function checkIn(): Promise<PlayerStats> {
  const { data, error } = await supabase.rpc('game_checkin');
  if (error) throw error;
  return data as PlayerStats;
}

export async function refreshDailyTasks(): Promise<DailyTask[]> {
  const { data, error } = await supabase.rpc('refresh_daily_tasks');
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

export async function chooseMascot(mascot: MascotId) {
  const me = await getMyId();
  const { data, error } = await supabase
    .from('player_stats')
    .update({ mascot })
    .eq('user_id', me)
    .select('user_id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Рахунок гравця ще не створено. Відкрий головну й спробуй знову.');
}

export async function spinAdventure(): Promise<Adventure> {
  const { data, error } = await supabase.rpc('spin_adventure');
  if (error) throw error;
  return data as Adventure;
}

export async function completeAdventure(id: string): Promise<PlayerStats> {
  const { data, error } = await supabase.rpc('complete_adventure', { adventure: id });
  if (error) throw error;
  return data as PlayerStats;
}

export async function loadCurrentAdventure(): Promise<Adventure | null> {
  const me = await getMyId();
  const { data, error } = await supabase
    .from('adventures')
    .select('id, place_id, place_name, companion, bonus, completed_at, created_at')
    .eq('user_id', me)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as Adventure | null) ?? null;
}

// «Заряд дружби»: 100%, якщо писала сьогодні, мінус 20% за кожен день без спілкування.
export async function loadFriendshipCharge(): Promise<number> {
  const me = await getMyId();
  const { data, error } = await supabase
    .from('messages')
    .select('created_at')
    .eq('sender_id', me)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return 0;
  const days = Math.floor((Date.now() - new Date(data.created_at).getTime()) / 86_400_000);
  return Math.max(0, Math.min(1, 1 - days * 0.2));
}
