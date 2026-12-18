// Кольори й іконки категорій місць (мапа, головна).
import type { Category } from '../../lib/places';
import type { IconName } from './pixel';
import { C } from './theme';

export const CATEGORY_STYLE: Record<Category | 'Інше', { color: string; icon: IconName }> = {
  'Кафе': { color: C.orange, icon: 'cup' },
  'Навчання': { color: C.cyan, icon: 'book' },
  'Культура': { color: C.pink, icon: 'palette' },
  'Відпочинок': { color: C.green, icon: 'tree' },
  'Спорт': { color: C.red, icon: 'sport' },
  'Інше': { color: C.blueSoft, icon: 'pin' },
};
