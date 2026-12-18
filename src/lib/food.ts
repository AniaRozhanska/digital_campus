// «Куди піти поїсти?» — підбір закладів під бюджет компанії.
// УВАГА: ціни нижче — ОРІЄНТОВНІ (грудень 2026) і потребують перевірки за актуальним меню закладу.
// Онови perPerson, коли подивишся меню: це середня сума на одну людину за простий обід/вечерю.
import type { MascotId } from './game';

export type FoodPlace = {
  id: string;
  name: string;
  kind: string;          // що там їсти
  perPerson: number;     // орієнтовно, грн на людину
  query: string;         // для пошуку на карті Google
  menuUrl?: string;      // де подивитися меню
};

export const FOOD_PLACES: FoodPlace[] = [
  { id: 'atb', name: 'АТБ', kind: 'Батон і горіхи — і на лавочку', perPerson: 40, query: 'АТБ Львів' },
  { id: 'shawarma', name: 'Шаурма поруч', kind: 'Шаурма й напій', perPerson: 130, query: 'шаурма Львів' },
  { id: 'croissants', name: 'Львівські круасани', kind: 'Круасан і кава', perPerson: 170, query: 'Львівські круасани Львів' },
  { id: 'puzata', name: 'Пузата Хата', kind: 'Домашня їжа на розвіс', perPerson: 220, query: 'Пузата Хата Львів' },
  { id: 'mcdonalds', name: 'McDonald’s', kind: 'Бургер, картопля, напій', perPerson: 230, query: 'McDonalds Львів' },
  { id: 'celentano', name: 'Челентано', kind: 'Піца на компанію', perPerson: 260, query: 'Челентано Львів' },
  { id: 'chocolate', name: 'Львівська майстерня шоколаду', kind: 'Десерт і гарячий шоколад', perPerson: 200, query: 'Львівська майстерня шоколаду' },
  { id: 'coffee-mine', name: 'Львівська копальня кави', kind: 'Кава й десерт', perPerson: 220, query: 'Львівська копальня кави' },
  { id: 'kryivka', name: 'Криївка', kind: 'Тематичний ресторан, українська кухня', perPerson: 550, query: 'Криївка Львів' },
  { id: 'baczewski', name: 'Baczewski Restaurant', kind: 'Ресторан галицької кухні', perPerson: 900, query: 'Baczewski Restaurant Львів' },
];

export type FoodTier = 'broke' | 'snack' | 'normal' | 'rich';

export function tierFor(perPerson: number): FoodTier {
  if (perPerson < 100) return 'broke';
  if (perPerson < 200) return 'snack';
  if (perPerson < 500) return 'normal';
  return 'rich';
}

// Жарти маскотів для кожного рівня бюджету.
const JOKES: Record<FoodTier, Record<MascotId, string[]>> = {
  broke: {
    byte: ['Уууупс… це тільки АТБ + горіховий = лавочка 🥜', 'Бюджет у режимі економії заряду. Лавочка в парку — безкоштовна!'],
    floppy: ['Записую в пам’ять: сьогодні дієта «студент перед стипендією» 💾', 'Мало місця на диску… і в гаманці. АТБ — наш вибір!'],
    pix: ['ПОМИЛКА 404: ресторан не знайдено. Знайдено: батон і горішки 🤖', 'Обчислив: найсмачніше на цю суму — компанія друзів на лавочці.'],
    cappy: ['Справжній студент знає: батон + горіхи + друзі = бенкет 🎓', 'Кажуть, на лавочці смакує навіть краще. Перевіримо?'],
  },
  snack: {
    byte: ['Перекус розблоковано! Шаурма чи круасан — обирай 🌯'],
    floppy: ['Вистачить на щось смачненьке й гарячий напій ☕'],
    pix: ['Режим «швидкий перекус» активовано. Рекомендую не брати десерт 😅'],
    cappy: ['Між парами — саме те! Ще й на каву лишиться.'],
  },
  normal: {
    byte: ['Оце вже обід! Можна сісти й нікуди не поспішати 🍲'],
    floppy: ['Бюджет у нормі — збережено як «вдалий день» ✅'],
    pix: ['Аналіз завершено: вистачить на повноцінну їжу й навіть чайові.'],
    cappy: ['Справжній студентський бенкет. Не забудь покликати друзів!'],
  },
  rich: {
    byte: ['Ого, стипендія прийшла? Гуляємо по-львівськи! 🎉'],
    floppy: ['Записую цей день у вічну пам’ять: ми в ресторані! 💾'],
    pix: ['Рівень бюджету: БОС. Відкрито преміум-заклади 👑'],
    cappy: ['Святкуємо закриту сесію? Тоді в ресторан!'],
  },
};

export function jokeFor(tier: FoodTier, mascot: MascotId, seed: number) {
  const list = JOKES[tier][mascot];
  return list[Math.abs(seed) % list.length];
}

export function pickFood(people: number, money: number) {
  const perPerson = money / Math.max(1, people);
  const fits = FOOD_PLACES.filter(p => p.perPerson <= perPerson).sort((a, b) => b.perPerson - a.perPerson);
  const almost = FOOD_PLACES.filter(p => p.perPerson > perPerson && p.perPerson <= perPerson * 1.25).sort((a, b) => a.perPerson - b.perPerson);
  return { perPerson, fits, almost };
}
