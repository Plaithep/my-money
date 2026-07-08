import type { Category, TransactionType } from '../types'

export const CATEGORIES: Category[] = [
  // รายจ่าย
  { id: 'food', label: 'อาหาร/เครื่องดื่ม', icon: '🍜', type: 'expense' },
  { id: 'transport', label: 'เดินทาง', icon: '🚌', type: 'expense' },
  { id: 'housing', label: 'ที่พัก/บ้าน', icon: '🏠', type: 'expense' },
  { id: 'shopping', label: 'ช้อปปิ้ง', icon: '🛍️', type: 'expense' },
  { id: 'entertainment', label: 'บันเทิง', icon: '🎬', type: 'expense' },
  { id: 'health', label: 'สุขภาพ', icon: '💊', type: 'expense' },
  { id: 'bills', label: 'บิล/ค่าน้ำค่าไฟ', icon: '🧾', type: 'expense' },
  { id: 'education', label: 'การศึกษา', icon: '📚', type: 'expense' },
  { id: 'travel', label: 'ท่องเที่ยว', icon: '✈️', type: 'expense' },
  { id: 'other-expense', label: 'อื่น ๆ', icon: '📦', type: 'expense' },
  // รายรับ
  { id: 'salary', label: 'เงินเดือน', icon: '💼', type: 'income' },
  { id: 'bonus', label: 'โบนัส/ของขวัญ', icon: '🎁', type: 'income' },
  { id: 'selling', label: 'ขายของ', icon: '🛒', type: 'income' },
  { id: 'investment', label: 'ลงทุน/ดอกเบี้ย', icon: '📈', type: 'income' },
  { id: 'other-income', label: 'อื่น ๆ', icon: '💰', type: 'income' },
]

export function categoriesOf(type: TransactionType): Category[] {
  return CATEGORIES.filter((c) => c.type === type)
}

export function categoryById(id: string): Category {
  return (
    CATEGORIES.find((c) => c.id === id) ?? {
      id,
      label: 'ไม่ระบุ',
      icon: '❓',
      type: 'expense',
    }
  )
}
