// Студентські бонуси для головної. Умови знижок змінюються, тому в картках немає відсотків і цін,
// а є посилання, де перевірити актуальні правила. Додавай свої пункти в кінець списку.
import type { Category } from './places';

export type Perk = {
  id: string;
  tag: string;
  title: string;
  text: string;
  icon: 'route' | 'star' | 'palette' | 'book' | 'cup' | 'coin' | 'students';
  color: 'cyan' | 'yellow' | 'pink' | 'orange' | 'green';
  url?: string;              // зовнішнє посилання
  mapCategory?: Category;    // або відкрити мапу з цією категорією
};

const search = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

export const PERKS: Perk[] = [
  {
    id: 'uz', tag: 'ТРАНСПОРТ', title: 'Укрзалізниця',
    text: 'Квитки на потяги онлайн. Чи є пільга для студентів на твій рейс — перевір в умовах продажу.',
    icon: 'route', color: 'cyan', url: 'https://booking.uz.gov.ua/',
  },
  {
    id: 'city-pass', tag: 'ТРАНСПОРТ', title: 'Студентський проїзний',
    text: 'Проїзний на трамваї, тролейбуси й автобуси Львова. Як оформити — дивись актуальні умови міста.',
    icon: 'route', color: 'green', url: search('студентський проїзний Львів як оформити'),
  },
  {
    id: 'museums', tag: 'КУЛЬТУРА', title: 'Музеї Львова',
    text: 'З студентським квитком вхід часто дешевший. Обери музей на мапі й уточни ціну на касі.',
    icon: 'palette', color: 'pink', mapCategory: 'Культура',
  },
  {
    id: 'cafes', tag: 'ЗНИЖКИ', title: 'Кава зі знижкою',
    text: 'Багато кав’ярень мають знижку за студентським — просто запитай перед оплатою.',
    icon: 'cup', color: 'orange', mapCategory: 'Кафе',
  },
  {
    id: 'isic', tag: 'ЗНИЖКИ', title: 'Картка ISIC',
    text: 'Міжнародна студентська картка: знижки в магазинах, на навчання й подорожі в Україні та за кордоном.',
    icon: 'coin', color: 'yellow', url: search('ISIC студентська картка знижки Україна'),
  },
  {
    id: 'diia', tag: 'НАВЧАННЯ', title: 'Дія.Освіта',
    text: 'Безкоштовні онлайн-курси: цифрові навички, мови, підприємництво.',
    icon: 'book', color: 'cyan', url: 'https://osvita.diia.gov.ua/',
  },
  {
    id: 'prometheus', tag: 'НАВЧАННЯ', title: 'Prometheus',
    text: 'Безкоштовні курси від українських університетів і компаній, з сертифікатами.',
    icon: 'book', color: 'pink', url: 'https://prometheus.org.ua/',
  },
];
