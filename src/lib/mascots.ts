// Власні піксельні маскоти Digital Campus.
import type { MascotId } from './game';

export type MascotInfo = {
  id: MascotId;
  name: string;
  role: string;
  about: string;
  color: string;
  idle: string[];
};

export const MASCOTS: MascotInfo[] = [
  {
    id: 'byte', name: 'БАЙТ', role: 'Сова-відмінниця', color: '#FF9F1C',
    about: 'Нагадує про навчання й радить, де позайматися',
    idle: ['Ух! В URBAN бібліотеці зараз тихо — ідеально для курсової.', 'Завдання дня чекають. Почнемо з простого?'],
  },
  {
    id: 'floppy', name: 'ФЛОПІ', role: 'Дискета зі старою душею', color: '#3A4BFF',
    about: 'Зберігає твої досягнення й історію дружби',
    idle: ['Збережено! Твій перший друг уже в пам’яті.', 'Кожна розмова — новий запис у твоїй історії.'],
  },
  {
    id: 'pix', name: 'ПІКС', role: 'Робот-першокурсник', color: '#FF8BD1',
    about: 'Допомагає знайомитися й стежить за чатами',
    idle: ['Біп-буп! Перевір вкладку «Студенти» — там нові гравці.', 'Біп! Напиши комусь першим — це +15 монет.'],
  },
  {
    id: 'cappy', name: 'КАПЧИК', role: 'Кавова душа компанії', color: '#38F0FF',
    about: 'Кличе на зустрічі й місця з мапи',
    idle: ['Час на каву? Поклич когось із друзів!', 'На мапі є кав’ярні, де варто зустрітися.'],
  },
];

export function mascotInfo(id: MascotId | null | undefined) {
  return MASCOTS.find(m => m.id === id) ?? MASCOTS[0];
}
