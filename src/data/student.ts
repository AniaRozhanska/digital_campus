// Тестові анкети для прототипу Digital Campus.
// У майбутньому дані надходитимуть із серверної бази даних.
export type Student = {
  id: number;
  name: string;
  university: string;
  specialty: string;
  course: number;
  interests: string[];
  avatar: string;
};

export const students: Student[] = [
  { id: 1, name: 'Марія Коваль', university: 'Львівська політехніка', specialty: 'Комп’ютерні науки', course: 3, interests: ['💻 IT', '🎵 Музика', '☕ Кава'], avatar: '👩🏻‍💻' },
  { id: 2, name: 'Андрій Мельник', university: 'ЛНУ ім. Івана Франка', specialty: 'Право', course: 2, interests: ['🏃 Спорт', '✈️ Подорожі', '🎬 Кіно'], avatar: '👨🏻‍🎓' },
  { id: 3, name: 'Софія Бойко', university: 'Львівська політехніка', specialty: 'Дизайн', course: 4, interests: ['🎨 Мистецтво', '📸 Фото', '☕ Кава'], avatar: '👩🏼‍🎨' },
  { id: 4, name: 'Максим Шевчук', university: 'ЛНМУ ім. Данила Галицького', specialty: 'Медицина', course: 3, interests: ['📚 Книги', '🏃 Спорт', '🎵 Музика'], avatar: '👨🏼‍⚕️' },
  { id: 5, name: 'Олена Гнатюк', university: 'ЛНУ ім. Івана Франка', specialty: 'Психологія', course: 1, interests: ['📚 Книги', '🎬 Кіно', '🎮 Ігри'], avatar: '👩🏻‍🎓' },
  { id: 6, name: 'Діана Романюк', university: 'IT-коледж', specialty: 'Комп’ютерні науки', course: 2, interests: ['💻 IT', '🎨 Мистецтво', '☕ Кава'], avatar: '👩🏼‍💻' },
  { id: 7, name: 'Назар Петренко', university: 'IT-коледж', specialty: 'Інженерія програмного забезпечення', course: 3, interests: ['💻 IT', '🎮 Ігри', '🏃 Спорт'], avatar: '👨🏻‍💻' },
  { id: 8, name: 'Христина Левицька', university: 'IT-коледж', specialty: 'Комп’ютерні науки', course: 1, interests: ['📸 Фото', '🎵 Музика', '✈️ Подорожі'], avatar: '👩🏻‍🎓' },
  { id: 9, name: 'Богдан Савчук', university: 'IT-коледж', specialty: 'Кібербезпека', course: 2, interests: ['💻 IT', '📚 Книги', '🎬 Кіно'], avatar: '👨🏼‍🎓' },
];
