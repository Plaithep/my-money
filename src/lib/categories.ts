import type { Category, TransactionType } from '../types'

export const CATEGORIES: Category[] = [
  // รายจ่าย
  { id: 'food', label: 'categories.food', icon: 'Utensils', type: 'expense' },
  { id: 'transport', label: 'categories.transport', icon: 'Bus', type: 'expense' },
  { id: 'housing', label: 'categories.housing', icon: 'Home', type: 'expense' },
  { id: 'shopping', label: 'categories.shopping', icon: 'ShoppingBag', type: 'expense' },
  { id: 'entertainment', label: 'categories.entertainment', icon: 'Clapperboard', type: 'expense' },
  { id: 'health', label: 'categories.health', icon: 'Activity', type: 'expense' },
  { id: 'bills', label: 'categories.bills', icon: 'Receipt', type: 'expense' },
  { id: 'education', label: 'categories.education', icon: 'GraduationCap', type: 'expense' },
  { id: 'travel', label: 'categories.travel', icon: 'Plane', type: 'expense' },
  { id: 'other-expense', label: 'categories.other-expense', icon: 'Box', type: 'expense' },
  // รายรับ
  { id: 'salary', label: 'categories.salary', icon: 'Briefcase', type: 'income' },
  { id: 'bonus', label: 'categories.bonus', icon: 'Gift', type: 'income' },
  { id: 'selling', label: 'categories.selling', icon: 'Store', type: 'income' },
  { id: 'investment', label: 'categories.investment', icon: 'TrendingUp', type: 'income' },
  { id: 'other-income', label: 'categories.other-income', icon: 'Coins', type: 'income' },
]

export function categoriesOf(type: TransactionType): Category[] {
  return CATEGORIES.filter((c) => c.type === type)
}

export function categoryById(id: string): Category {
  return (
    CATEGORIES.find((c) => c.id === id) ?? {
      id,
      label: 'categories.unknown',
      icon: 'HelpCircle',
      type: 'expense',
    }
  )
}
