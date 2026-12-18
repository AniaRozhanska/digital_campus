// Перевірені місця Львова — спільні для мапи й головної («Заклад місяця»).
export type Category = 'Кафе' | 'Навчання' | 'Культура' | 'Відпочинок' | 'Спорт';
export type Place = { id: string; name: string; category: Category; address: string; description: string; source: string; aliases?: string };

export const CATEGORIES: ('Усі' | Category)[] = ['Усі', 'Кафе', 'Навчання', 'Культура', 'Відпочинок', 'Спорт'];

// aliases — скорочення й народні назви для пошуку («політех», «ЛНУ»).
// Назви та адреси взяті з lviv.travel та перевірених картографічних довідників (листопад 2026).
// Графік, ціни, доступність місць і зручностей навмисно не заявляються без поточної перевірки.
export const PLACES: Place[] = [
  { id: 'coffee-mine', name: 'Львівська копальня кави', category: 'Кафе', address: 'пл. Ринок, 10, Львів', description: 'Кав’ярня з тематичним підземним простором у центрі міста.', source: 'https://lviv.travel/ua/news/kaviarni-lvova' },
  { id: 'grand-cafe', name: 'Grand Cafe Leopolis', category: 'Кафе', address: 'пл. Ринок, 1, Львів', description: 'Кав’ярня на площі Ринок.', source: 'https://lviv.travel/ua/places/public-places' },
  { id: 'old-lion', name: 'Книгарня-кав’ярня Старого Лева', category: 'Кафе', address: 'вул. Галицька, 17, Львів', description: 'Книги, кава та місце для спокійної зустрічі.', source: 'https://lviv.travel/ua/places/public-places/p/recommendation' },
  { id: 'sense', name: 'Sense Hub Lviv', category: 'Навчання', address: 'пл. Ринок, 26, Львів', description: 'Простір для роботи й зустрічей. Умови доступу слід уточнити.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134' },
  { id: 'urban', name: 'URBAN бібліотека', category: 'Навчання', address: 'вул. Устияновича, 4, Львів', description: 'Бібліотека, навчання, коворкінг та культурні події.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134' },
  { id: 'molodvizh', name: 'МолоДвіжЦентр. Львів', category: 'Навчання', address: 'вул. Мирослава Скорика, 31, Львів', description: 'Молодіжний простір із зоною для навчання та подій.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134' },
  { id: 'mediatheque', name: 'Львівська Медіатека', category: 'Навчання', address: 'вул. Мулярська, 2А, Львів', description: 'Бібліотечний простір для роботи, читання та заходів.', source: 'https://lviv.travel/ua/news/lviv-public-spaces-134' },
  { id: 'stryiskyi', name: 'Стрийський парк', category: 'Відпочинок', address: 'вул. Стрийська / вул. Паркова, Львів', description: 'Великий міський парк для прогулянок і відпочинку.', source: 'https://www.touristinfo.lviv.ua/en/plan-trip/what_to_see/' },
  { id: 'culture', name: 'Парк культури ім. Б. Хмельницького', category: 'Відпочинок', address: 'вул. Дмитра Вітовського, 51, Львів', description: 'Міський парк для прогулянок та активного дозвілля.', source: 'https://www.openstreetmap.org/search?query=Парк%20культури%20Львів' },
  { id: 'pohulianka', name: 'Парк «Погулянка»', category: 'Відпочинок', address: 'Погулянка, Львів', description: 'Лісопаркова зона для прогулянок і бігу.', source: 'https://www.openstreetmap.org/search?query=Погулянка%20Львів' },
  { id: 'eurosport', name: 'Спортивний комплекс «Євроспорт»', category: 'Спорт', address: 'пл. Євгена Петрушевича, 1, Львів', description: 'Спортивний комплекс із різними напрямами тренувань.', source: 'https://www.openstreetmap.org/search?query=Євроспорт%20Петрушевича%201%20Львів' },
  { id: 'liga', name: 'Фітнес-клуб «Ліга»', category: 'Спорт', address: 'вул. Шафарика, 16А, Львів', description: 'Фітнес-клуб для тренувань. Послуги й абонементи уточнюй у клубі.', source: 'https://www.openstreetmap.org/search?query=Ліга%20Шафарика%2016А%20Львів' },
  { id: 'lnu', name: 'Львівський національний університет імені Івана Франка', aliases: 'ЛНУ франка університет унік', category: 'Навчання', address: 'вул. Університетська, 1, Львів', description: 'Головний корпус одного з найстаріших університетів України.', source: 'https://lnu.edu.ua/' },
  { id: 'lpnu', name: 'Національний університет «Львівська політехніка»', aliases: 'політех політехніка НУЛП ЛП', category: 'Навчання', address: 'вул. Степана Бандери, 12, Львів', description: 'Головний корпус Львівської політехніки.', source: 'https://lpnu.ua/' },
  { id: 'ucu', name: 'Український католицький університет', aliases: 'УКУ укушка', category: 'Навчання', address: 'вул. Козельницька, 2а, Львів', description: 'Кампус УКУ з відкритими просторами для навчання.', source: 'https://ucu.edu.ua/' },
  { id: 'lnmu', name: 'Львівський національний медичний університет імені Данила Галицького', aliases: 'ЛНМУ медуніверситет мед медичний', category: 'Навчання', address: 'вул. Пекарська, 69, Львів', description: 'Головний корпус медичного університету.', source: 'https://new.meduniv.lviv.ua/' },
  { id: 'gallery', name: 'Львівська національна галерея мистецтв (Палац Потоцьких)', aliases: 'галерея палац потоцьких музей мистецтво', category: 'Культура', address: 'вул. Коперника, 15, Львів', description: 'Палац Потоцьких — одна з експозицій національної галереї мистецтв.', source: 'https://lviv.travel/' },
  { id: 'lychakiv', name: 'Музей «Личаківський цвинтар»', aliases: 'личаківський цвинтар музей', category: 'Культура', address: 'вул. Мечникова, 33, Львів', description: 'Меморіальний музей-заповідник під відкритим небом.', source: 'https://lviv.travel/' },
  { id: 'sheptytsky', name: 'Національний музей імені Андрея Шептицького', aliases: 'національний музей шептицького ікони', category: 'Культура', address: 'просп. Свободи, 20, Львів', description: 'Один із найбільших художніх музеїв України.', source: 'https://lviv.travel/' },
  { id: 'shevchenko-grove', name: 'Музей народної архітектури та побуту «Шевченківський гай»', aliases: 'шевченківський гай скансен музей просто неба', category: 'Культура', address: 'вул. Чернеча Гора, 1, Львів', description: 'Музей просто неба з дерев’яними хатами й церквами з різних регіонів Заходу України.', source: 'https://lviv.travel/' },
];

export const placeById = (id?: string | null) => PLACES.find(p => p.id === id) ?? null;

// «Заклад місяця»: щомісяця інше кафе, музей чи простір (той самий для всіх студентів).
const MONTHLY = PLACES.filter(p => p.category !== 'Спорт' && !['lnu', 'lpnu', 'ucu', 'lnmu'].includes(p.id));
export function placeOfMonth(date = new Date()) {
  return MONTHLY[(date.getFullYear() * 12 + date.getMonth()) % MONTHLY.length];
}
