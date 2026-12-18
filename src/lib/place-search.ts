// Пошук місць без повної назви: за початком слова, з однією-двома помилками та за скороченнями.

// Приводимо текст до спільного вигляду: малі літери, без лапок, апострофів і зайвих знаків.
export function normalize(text: string) {
  return text
    .toLocaleLowerCase('uk-UA')
    .replace(/[’'`ʼ«»"„“”]/g, '')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Латиниця → кирилиця, щоб «kava» або «urban» теж знаходили щось.
const LATIN: [RegExp, string][] = [
  [/shch/g, 'щ'], [/zh/g, 'ж'], [/kh/g, 'х'], [/ts/g, 'ц'], [/ch/g, 'ч'], [/sh/g, 'ш'], [/yu/g, 'ю'], [/ya/g, 'я'], [/ye/g, 'є'], [/yi/g, 'ї'],
  [/a/g, 'а'], [/b/g, 'б'], [/v/g, 'в'], [/h/g, 'г'], [/g/g, 'г'], [/d/g, 'д'], [/e/g, 'е'], [/z/g, 'з'], [/y/g, 'и'], [/i/g, 'і'], [/j/g, 'й'],
  [/k/g, 'к'], [/l/g, 'л'], [/m/g, 'м'], [/n/g, 'н'], [/o/g, 'о'], [/p/g, 'п'], [/r/g, 'р'], [/s/g, 'с'], [/t/g, 'т'], [/u/g, 'у'], [/f/g, 'ф'], [/c/g, 'к'], [/w/g, 'в'],
];
const toCyrillic = (s: string) => LATIN.reduce((acc, [re, to]) => acc.replace(re, to), s);

// Відстань Левенштейна з раннім виходом: чи можна отримати b з a не більше ніж за max правок.
function within(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

// Наскільки слово запиту схоже на якесь слово з тексту (0 — не схоже).
function wordScore(q: string, words: string[]) {
  let score = 0;
  for (const w of words) {
    if (w === q) return 3;
    if (w.startsWith(q)) score = Math.max(score, 2.5);
    else if (q.length >= 3 && w.includes(q)) score = Math.max(score, 1.5);
    else if (q.length >= 4) {
      // Порівнюємо з початком слова такої самої довжини: «копална» ≈ «копальня».
      const head = w.slice(0, q.length);
      if (within(q, head, q.length >= 7 ? 2 : 1)) score = Math.max(score, 1);
    }
  }
  return score;
}

// Бал збігу для запиту: кожне слово запиту має десь знайтися. 0 — не підходить.
export function matchScore(query: string, ...fields: string[]) {
  const q = normalize(query);
  if (!q) return 1;
  const words = normalize(fields.join(' ')).split(' ');
  let total = 0;
  for (const token of q.split(' ')) {
    const s = Math.max(wordScore(token, words), wordScore(toCyrillic(token), words));
    if (s === 0) return 0;
    total += s;
  }
  return total;
}

// ───── Пошук по всьому Львову (OpenStreetMap через Photon, без ключа) ─────

export type FoundPlace = {
  id: string;
  name: string;
  address: string;
  kind: 'Кафе' | 'Навчання' | 'Культура' | 'Відпочинок' | 'Спорт' | 'Інше';
  lat: number;
  lon: number;
};

// Вулиці, зупинки й адміністративні межі — це не заклади, їх пропускаємо.
const SKIP_KEYS = new Set(['highway', 'railway', 'public_transport', 'place', 'boundary', 'landuse', 'building', 'waterway', 'natural']);
const SKIP_VALUES = new Set(['bicycle_rental', 'parking', 'bench', 'atm', 'toilets', 'waste_basket']);

// Межі Львова, щоб не підтягувалися збіги з інших міст.
export const LVIV_BBOX = '23.90,49.76,24.16,49.90';

const KIND: Record<string, FoundPlace['kind']> = {
  cafe: 'Кафе', restaurant: 'Кафе', fast_food: 'Кафе', bar: 'Кафе', pub: 'Кафе', bakery: 'Кафе', coffee: 'Кафе',
  university: 'Навчання', college: 'Навчання', school: 'Навчання', library: 'Навчання', coworking_space: 'Навчання', kindergarten: 'Навчання',
  park: 'Відпочинок', garden: 'Відпочинок', attraction: 'Відпочинок',
  museum: 'Культура', gallery: 'Культура', theatre: 'Культура', cinema: 'Культура', arts_centre: 'Культура',
  fitness_centre: 'Спорт', sports_centre: 'Спорт', stadium: 'Спорт', swimming_pool: 'Спорт', pitch: 'Спорт',
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id: number; osm_type: string; osm_key?: string; osm_value?: string; name?: string;
    street?: string; housenumber?: string; city?: string; district?: string;
  };
};

export async function searchLviv(query: string, signal?: AbortSignal): Promise<FoundPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://photon.komoot.io/api/?limit=20&bbox=${LVIV_BBOX}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Пошук тимчасово недоступний');
  const json = (await res.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const out: FoundPlace[] = [];
  for (const f of json.features ?? []) {
    const p = f.properties;
    if (!p.name || SKIP_KEYS.has(p.osm_key ?? '') || SKIP_VALUES.has(p.osm_value ?? '')) continue;
    const address = [p.street && `${p.street}${p.housenumber ? `, ${p.housenumber}` : ''}`, p.district, p.city ?? 'Львів'].filter(Boolean).join(', ');
    const key = `${normalize(p.name)}|${normalize(p.street ?? '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `${p.osm_type}${p.osm_id}`,
      name: p.name,
      address,
      kind: KIND[p.osm_value ?? ''] ?? 'Інше',
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
    });
  }
  return out;
}

// Карта Google без ключа: вбудована сторінка з пошуком або точкою.
export function googleEmbedUrl(target: { query?: string; lat?: number; lon?: number; zoom?: number }) {
  const q = target.lat != null && target.lon != null ? `${target.lat},${target.lon}` : (target.query ?? 'Львів');
  return `https://www.google.com/maps?hl=uk&z=${target.zoom ?? 16}&output=embed&q=${encodeURIComponent(q)}`;
}
