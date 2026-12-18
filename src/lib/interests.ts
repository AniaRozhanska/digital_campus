// Інтереси зберігаються з емодзі («💻 IT»), а показуємо й порівнюємо без них.
export const INTEREST_OPTIONS = [
  '🎵 Музика', '🎬 Кіно', '📚 Книги', '💻 IT', '🎨 Мистецтво',
  '🏃 Спорт', '✈️ Подорожі', '🎮 Ігри', '📸 Фото', '☕ Кава',
];

export const cleanInterest = (value: string) => value.replace(/^[^\p{L}\p{N}]+/u, '').trim();
export const normInterest = (value: string) => cleanInterest(value).toLocaleLowerCase('uk');
