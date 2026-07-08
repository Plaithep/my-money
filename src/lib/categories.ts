import type { Category, TransactionType } from '../types'

export const CATEGORY_ICON_OPTIONS = [
  'Utensils',
  'Bus',
  'Home',
  'ShoppingBag',
  'Clapperboard',
  'Activity',
  'Receipt',
  'GraduationCap',
  'Plane',
  'Box',
  'Briefcase',
  'Gift',
  'Store',
  'TrendingUp',
  'Coins',
] as const

export const DEFAULT_CATEGORIES: Category[] = [
  // รายจ่าย
  { id: 'food', label: 'categories.food', icon: 'Utensils', type: 'expense', isDefault: true },
  { id: 'transport', label: 'categories.transport', icon: 'Bus', type: 'expense', isDefault: true },
  { id: 'housing', label: 'categories.housing', icon: 'Home', type: 'expense', isDefault: true },
  { id: 'shopping', label: 'categories.shopping', icon: 'ShoppingBag', type: 'expense', isDefault: true },
  { id: 'entertainment', label: 'categories.entertainment', icon: 'Clapperboard', type: 'expense', isDefault: true },
  { id: 'health', label: 'categories.health', icon: 'Activity', type: 'expense', isDefault: true },
  { id: 'bills', label: 'categories.bills', icon: 'Receipt', type: 'expense', isDefault: true },
  { id: 'education', label: 'categories.education', icon: 'GraduationCap', type: 'expense', isDefault: true },
  { id: 'travel', label: 'categories.travel', icon: 'Plane', type: 'expense', isDefault: true },
  { id: 'other-expense', label: 'categories.other-expense', icon: 'Box', type: 'expense', isDefault: true },
  // รายรับ
  { id: 'salary', label: 'categories.salary', icon: 'Briefcase', type: 'income', isDefault: true },
  { id: 'bonus', label: 'categories.bonus', icon: 'Gift', type: 'income', isDefault: true },
  { id: 'selling', label: 'categories.selling', icon: 'Store', type: 'income', isDefault: true },
  { id: 'investment', label: 'categories.investment', icon: 'TrendingUp', type: 'income', isDefault: true },
  { id: 'other-income', label: 'categories.other-income', icon: 'Coins', type: 'income', isDefault: true },
]

export const CATEGORIES = DEFAULT_CATEGORIES

export function categoriesOf(type: TransactionType, source: Category[] = DEFAULT_CATEGORIES): Category[] {
  return source.filter((c) => c.type === type)
}

export function categoryById(id: string, source: Category[] = DEFAULT_CATEGORIES): Category {
  return (
    source.find((c) => c.id === id) ?? {
      id,
      label: 'categories.unknown',
      icon: 'HelpCircle',
      type: 'expense',
    }
  )
}

export function categoryLabel(category: Pick<Category, 'label'>, translate: (key: string) => string): string {
  return category.label.startsWith('categories.') ? translate(category.label) : category.label
}
