import { describe, expect, it } from 'vitest'
import { filterTransactions } from '../filter'
import type { Transaction } from '../../types'

function tx(p: Partial<Transaction> & { amount: number }): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    type: 'expense',
    category: 'food',
    note: '',
    date: '2026-07-08',
    createdAt: 0,
    ...p,
  }
}

const SAMPLE: Transaction[] = [
  tx({ amount: 100, type: 'expense', category: 'food', date: '2026-07-01', note: 'ข้าว', tags: ['daily', 'food'] }),
  tx({ amount: 500, type: 'income', category: 'salary', date: '2026-07-05', note: 'เงินเดือน' }),
  tx({ amount: 50, type: 'expense', category: 'transport', date: '2026-07-10', note: 'BTS', tags: ['travel'] }),
  tx({ amount: 200, type: 'transfer', category: 'transfer', date: '2026-07-12', accountId: 'a', toAccountId: 'b' }),
]

describe('filterTransactions', () => {
  it('ไม่มีเงื่อนไข คืนทุกอย่าง', () => {
    expect(filterTransactions(SAMPLE, {})).toHaveLength(4)
    expect(filterTransactions(SAMPLE, { type: 'all', category: 'all' })).toHaveLength(4)
  })

  it('กรองตามประเภท', () => {
    expect(filterTransactions(SAMPLE, { type: 'expense' })).toHaveLength(2)
    expect(filterTransactions(SAMPLE, { type: 'transfer' })).toHaveLength(1)
  })

  it('กรองตามหมวด', () => {
    expect(filterTransactions(SAMPLE, { category: 'food' })).toHaveLength(1)
  })

  it('กรองช่วงวันที่ (รวมปลายทั้งสอง)', () => {
    const r = filterTransactions(SAMPLE, { from: '2026-07-05', to: '2026-07-10' })
    expect(r.map((t) => t.date)).toEqual(['2026-07-05', '2026-07-10'])
  })

  it('กรองช่วงยอดเงิน', () => {
    const r = filterTransactions(SAMPLE, { minAmount: 100, maxAmount: 500 })
    expect(r.map((t) => t.amount).sort((a, b) => a - b)).toEqual([100, 200, 500])
  })

  it('กรองบัญชี นับทั้งต้นทางและปลายทางของ transfer', () => {
    expect(filterTransactions(SAMPLE, { accountId: 'a' })).toHaveLength(1)
    expect(filterTransactions(SAMPLE, { accountId: 'b' })).toHaveLength(1)
  })

  it('ค้นหาใน note แบบ case-insensitive', () => {
    expect(filterTransactions(SAMPLE, { search: 'bts' })).toHaveLength(1)
    expect(filterTransactions(SAMPLE, { search: 'เงิน' })).toHaveLength(1)
  })

  it('กรองตามแท็ก (tags)', () => {
    expect(filterTransactions(SAMPLE, { tag: 'travel' })).toHaveLength(1)
    expect(filterTransactions(SAMPLE, { tag: 'daily' })).toHaveLength(1)
    expect(filterTransactions(SAMPLE, { tag: 'food' })).toHaveLength(1)
    expect(filterTransactions(SAMPLE, { tag: 'non-existent' })).toHaveLength(0)
  })

  it('รวมหลายเงื่อนไขพร้อมกัน', () => {
    const r = filterTransactions(SAMPLE, {
      type: 'expense',
      from: '2026-07-08',
    })
    expect(r).toHaveLength(1)
    expect(r[0].note).toBe('BTS')
  })
})
