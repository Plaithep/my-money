import { describe, expect, it } from 'vitest'
import { expenseByCategory, groupByDate, monthlyTotals, totalsByMonth } from '../summary'
import type { Transaction } from '../../types'

function tx(partial: Partial<Transaction> & { amount: number }): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    type: 'expense',
    category: 'food',
    note: '',
    date: '2026-07-07',
    createdAt: Date.now(),
    ...partial,
  }
}

const SAMPLE: Transaction[] = [
  tx({ type: 'income', amount: 30000, category: 'salary', date: '2026-07-01' }),
  tx({ type: 'expense', amount: 120.5, category: 'food', date: '2026-07-02' }),
  tx({ type: 'expense', amount: 79.5, category: 'food', date: '2026-07-03' }),
  tx({ type: 'expense', amount: 500, category: 'transport', date: '2026-07-03' }),
  tx({ type: 'expense', amount: 999, category: 'food', date: '2026-06-15' }),
  tx({ type: 'income', amount: 1000, category: 'bonus', date: '2026-06-20' }),
]

describe('monthlyTotals', () => {
  it('รวมเฉพาะเดือนที่เลือก', () => {
    const totals = monthlyTotals(SAMPLE, '2026-07')
    expect(totals.income).toBe(30000)
    expect(totals.expense).toBe(700)
    expect(totals.balance).toBe(29300)
  })

  it('เดือนที่ไม่มีข้อมูลได้ศูนย์หมด', () => {
    expect(monthlyTotals(SAMPLE, '2025-01')).toEqual({
      income: 0,
      expense: 0,
      balance: 0,
    })
  })

  it('บวกทศนิยมไม่เพี้ยน (120.5 + 79.5 = 200)', () => {
    const totals = monthlyTotals(
      [
        tx({ amount: 120.5, date: '2026-07-01' }),
        tx({ amount: 79.5, date: '2026-07-02' }),
      ],
      '2026-07',
    )
    expect(totals.expense).toBe(200)
  })
})

describe('expenseByCategory', () => {
  it('รวมยอดต่อหมวดและเรียงมากไปน้อย', () => {
    const result = expenseByCategory(SAMPLE, '2026-07')
    expect(result).toEqual([
      { category: 'transport', amount: 500 },
      { category: 'food', amount: 200 },
    ])
  })

  it('ไม่นับรายรับ', () => {
    const result = expenseByCategory(SAMPLE, '2026-07')
    expect(result.find((r) => r.category === 'salary')).toBeUndefined()
  })
})

describe('totalsByMonth', () => {
  it('คืนค่าตามลิสต์เดือนที่ขอ ครบทุกเดือน', () => {
    const result = totalsByMonth(SAMPLE, ['2026-05', '2026-06', '2026-07'])
    expect(result).toEqual([
      { month: '2026-05', income: 0, expense: 0 },
      { month: '2026-06', income: 1000, expense: 999 },
      { month: '2026-07', income: 30000, expense: 700 },
    ])
  })
})

describe('groupByDate', () => {
  it('ในวันเดียวกัน เรียงตามเวลาใหม่ไปเก่า รายการไม่มีเวลาไปท้ายสุด', () => {
    const grouped = groupByDate([
      tx({ amount: 1, time: '09:00', note: 'เช้า' }),
      tx({ amount: 2, note: 'ไม่มีเวลา', createdAt: 999 }),
      tx({ amount: 3, time: '18:30', note: 'เย็น' }),
    ])
    expect(grouped[0].items.map((t) => t.note)).toEqual(['เย็น', 'เช้า', 'ไม่มีเวลา'])
  })

  it('จัดกลุ่มตามวันที่ เรียงใหม่ไปเก่า', () => {
    const grouped = groupByDate(SAMPLE)
    expect(grouped.map((g) => g.date)).toEqual([
      '2026-07-03',
      '2026-07-02',
      '2026-07-01',
      '2026-06-20',
      '2026-06-15',
    ])
    expect(grouped[0].items).toHaveLength(2)
  })
})
