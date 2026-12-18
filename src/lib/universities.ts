// Слова розділені пробілами після normalize(), тому межі слова — (^| ) і ( |$): \b у JS не працює з кирилицею.
// Навчальні заклади: студенти пишуть назву по-різному («ЛНУ», «Франка», «Львівський нац. університет…»),
// тому зводимо їх до одного ключа й короткої назви для фільтрів.
import { normalize } from './place-search';

type Known = { key: string; short: string; full: string; match: RegExp };

const KNOWN: Known[] = [
  { key: 'ldufk', short: 'Фізкультури', full: 'Університет фізичної культури ім. Боберського', match: /фізичної культури|лдуфк|боберськ/ },
  { key: 'ldubzhd', short: 'Безпеки життєдіяльності', full: 'Університет безпеки життєдіяльності', match: /безпеки життєдіяльн|лдубжд/ },
  { key: 'lduvs', short: 'Внутрішніх справ', full: 'Університет внутрішніх справ', match: /внутрішніх справ|лдувс/ },
  { key: 'nasv', short: 'Сухопутних військ', full: 'Академія сухопутних військ', match: /сухопутних військ|насв/ },
  { key: 'lpnu', short: 'Політех', full: 'Львівська політехніка', match: /політех|нулп|polytech|lpnu|(^| )lp( |$)/ },
  { key: 'lnmu', short: 'Медуні', full: 'Медичний університет ім. Галицького', match: /медич|лнму|meduniv|галицьк/ },
  { key: 'ucu', short: 'УКУ', full: 'Український католицький університет', match: /(^| )уку( |$)|католиц|(^| )ucu( |$)/ },
  { key: 'lnu', short: 'ЛНУ', full: 'ЛНУ ім. Івана Франка', match: /(^| )лну( |$)|франка|(^| )lnu( |$)/ },
  { key: 'lnau', short: 'Аграрний', full: 'Львівський аграрний університет ', match: /аграрн|лнау/ },
  { key: 'lnam', short: 'Академія мистецтв', full: 'Львівська академія мистецтв', match: /академія мистецтв|лнам/ },
  { key: 'lvet', short: 'Ветеринарна', full: 'Університет ветеринарної медицини', match: /ветеринар|гжицьк/ },
  { key: 'lfi', short: 'Лісотехнічний', full: 'Лісотехнічний університет', match: /лісотехн|нлту/ },
  { key: 'lute', short: 'Торговельно-економічний', full: 'Торговельно-економічний університет', match: /торговельн|лтеу/ },
  { key: 'lmusic', short: 'Музична академія', full: 'Музична академія ім. Лисенка', match: /музичн|лисенка/ },
];

export type UniversityInfo = { key: string; short: string; full: string };

export function universityInfo(raw: string): UniversityInfo | null {
  const n = normalize(raw);
  if (!n) return null;
  const known = KNOWN.find(k => k.match.test(n));
  if (known) return { key: known.key, short: known.short, full: known.full };
  // Невідомий заклад (наприклад, коледж): ключ — нормалізована назва, коротка — перші слова.
  const short = raw.trim().length > 22 ? `${raw.trim().slice(0, 20)}…` : raw.trim();
  return { key: n, short, full: raw.trim() };
}

// Додаткові слова для пошуку: «політех» знайде «Національний університет "Львівська політехніка"» і навпаки.
export function universitySearchText(raw: string) {
  const info = universityInfo(raw);
  return info ? `${raw} ${info.short} ${info.full}` : raw;
}
