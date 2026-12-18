// Кампус-квест: кроки перевіряє Supabase (refresh_quest), відмітки «Я тут» — за GPS.
import * as Location from 'expo-location';
import type { Place } from './places';
import { LVIV_BBOX } from './place-search';
import { supabase } from './supabase';

export type QuestStep = { step: string; title: string; reward: number; done: boolean };

export async function refreshQuest(): Promise<QuestStep[]> {
  const { data, error } = await supabase.rpc('refresh_quest');
  if (error) throw error;
  return (data ?? []) as QuestStep[];
}

export const MAX_DISTANCE_M = 300;

// Відстань між двома точками в метрах (формула гаверсинуса).
export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

const coordsCache = new Map<string, { lat: number; lon: number }>();

// Координати місця: шукаємо адресу через Photon (OpenStreetMap) і запам'ятовуємо.
async function placeCoords(place: Place) {
  const cached = coordsCache.get(place.id);
  if (cached) return cached;
  for (const q of [`${place.name}, Львів`, place.address]) {
    const res = await fetch(`https://photon.komoot.io/api/?limit=1&bbox=${LVIV_BBOX}&q=${encodeURIComponent(q)}`);
    if (!res.ok) continue;
    const json = (await res.json()) as { features?: { geometry: { coordinates: [number, number] } }[] };
    const f = json.features?.[0];
    if (f) {
      const coords = { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
      coordsCache.set(place.id, coords);
      return coords;
    }
  }
  throw new Error('Не вдалося знайти це місце на карті. Спробуй пізніше.');
}

export type VisitResult = { ok: true; distance: number } | { ok: false; distance: number };

export async function checkInAt(place: Place): Promise<VisitResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('Дозволь доступ до геолокації, щоб відмітитися на місці.');
  const [position, target] = await Promise.all([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    placeCoords(place),
  ]);
  const distance = distanceMeters({ lat: position.coords.latitude, lon: position.coords.longitude }, target);
  if (distance > MAX_DISTANCE_M) return { ok: false, distance };
  const { error } = await supabase.rpc('record_visit', { place: place.id, place_category: place.category, distance });
  if (error) throw error;
  return { ok: true, distance };
}
