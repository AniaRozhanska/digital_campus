// Стиль-гайд «Arcade UI»: кольори та шрифти Digital Campus.
export const C = {
  bg: '#07071A',
  panel: '#0E0E2E',
  panelDeep: '#0A0A24',
  blue: '#2B3BFF',
  blueSoft: '#3A4BFF',
  yellow: '#FFD60A',
  cyan: '#38F0FF',
  pink: '#FF8BD1',
  orange: '#FF9F1C',
  red: '#FF384E',
  green: '#4BE07A',
  white: '#F4F4FF',
  text: '#F4F4FF',
  muted: '#CDCDF0',
  dim: '#9494C8',
  black: '#050510',
  girder: '#D9483B',
} as const;

export const F = {
  // Піксельний шрифт — лише для логотипа DIGITAL CAMPUS.
  pixel: 'PressStart2P_400Regular',
  // Unbounded: читабельний, з повною українською абеткою.
  display: 'Unbounded_800ExtraBold',
  body: 'Unbounded_400Regular',
  bodyBold: 'Unbounded_600SemiBold',
} as const;

// Кольори категорій і акцентів, які повторюються в картках.
export const ACCENTS = [C.pink, C.cyan, C.orange, C.yellow] as const;

export function accentFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}
