import { describe, expect, it } from 'vitest'
import { memberBalances, settle, settleExpenses, memberBalancesByCurrency, settleByCurrency } from '../settlement'
import { toSatang } from '../money'

const MEMBERS = ['a', 'b', 'c']

describe('memberBalances', () => {
  it('ไม่มีค่าใช้จ่าย ทุกคนเป็น 0', () => {
    expect(memberBalances([], MEMBERS)).toEqual({ a: 0, b: 0, c: 0 })
  })

  it('คนจ่ายได้ balance บวก คนหารได้ลบ', () => {
    const balances = memberBalances(
      [{ amount: 300, paidBy: 'a', participants: ['a', 'b', 'c'] }],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 200, b: -100, c: -100 })
  })

  it('คนจ่ายที่ไม่ได้ร่วมหาร ได้เงินคืนเต็มจำนวน', () => {
    const balances = memberBalances(
      [{ amount: 100, paidBy: 'a', participants: ['b', 'c'] }],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 100, b: -50, c: -50 })
  })

  it('ผลรวม balance เป็น 0 เสมอ แม้ยอดหารไม่ลงตัว', () => {
    const balances = memberBalances(
      [
        { amount: 100, paidBy: 'a', participants: ['a', 'b', 'c'] },
        { amount: 250.55, paidBy: 'b', participants: ['a', 'b'] },
        { amount: 999.99, paidBy: 'c', participants: ['a', 'b', 'c'] },
      ],
      MEMBERS,
    )
    const totalSatang = Object.values(balances).reduce(
      (sum, b) => sum + toSatang(b),
      0,
    )
    expect(totalSatang).toBe(0)
  })

  it('หลายรายการสะสมยอดถูกต้อง', () => {
    const balances = memberBalances(
      [
        { amount: 100, paidBy: 'a', participants: ['a', 'b'] },
        { amount: 100, paidBy: 'b', participants: ['a', 'b'] },
      ],
      ['a', 'b'],
    )
    expect(balances).toEqual({ a: 0, b: 0 })
  })

  it('ข้ามรายการที่ไม่มีคนร่วมหาร', () => {
    const balances = memberBalances(
      [{ amount: 100, paidBy: 'a', participants: [] }],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 0, b: 0, c: 0 })
  })

  it('หารแบบเจาะจงยอดเงิน (amount)', () => {
    const balances = memberBalances(
      [
        {
          amount: 100,
          paidBy: 'a',
          participants: ['a', 'b', 'c'],
          splitType: 'amount',
          splitDetails: { a: 20, b: 50, c: 30 },
        },
      ],
      MEMBERS,
    )
    // a จ่าย 100, ส่วนของตัวเอง 20 -> a ได้คืน 80
    // b ส่วนตัว 50 -> b ติดหนี้ 50
    // c ส่วนตัว 30 -> c ติดหนี้ 30
    expect(balances).toEqual({ a: 80, b: -50, c: -30 })
  })

  it('หารแบบเจาะจงเปอร์เซ็นต์ (percentage)', () => {
    const balances = memberBalances(
      [
        {
          amount: 100,
          paidBy: 'a',
          participants: ['a', 'b', 'c'],
          splitType: 'percentage',
          splitDetails: { a: 20, b: 50, c: 30 },
        },
      ],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 80, b: -50, c: -30 })
  })

  it('หารแบบระบุสัดส่วน/อัตราส่วน (share)', () => {
    const balances = memberBalances(
      [
        {
          amount: 100,
          paidBy: 'a',
          participants: ['a', 'b', 'c'],
          splitType: 'share',
          splitDetails: { a: 2, b: 5, c: 3 }, // รวมเป็น 10 ส่วน
        },
      ],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 80, b: -50, c: -30 })
  })

  it('หารแบบระบุรายการย่อย (itemized)', () => {
    const balances = memberBalances(
      [
        {
          amount: 150,
          paidBy: 'a',
          participants: ['a', 'b', 'c'],
          splitType: 'itemized',
          splitDetails: { a: 50, b: 70, c: 30 },
        },
      ],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 100, b: -70, c: -30 })
  })
})

describe('settle', () => {
  it('balance ศูนย์หมด ไม่มีรายการโอน', () => {
    expect(settle({ a: 0, b: 0 })).toEqual([])
  })

  it('สองคน: ลูกหนี้โอนให้เจ้าหนี้ยอดเดียว', () => {
    expect(settle({ a: 100, b: -100 })).toEqual([{ from: 'b', to: 'a', amount: 100 }])
  })

  it('สามคน: รวมยอดโอนแล้วเคลียร์หนี้ครบทุกคน', () => {
    const balances = { a: 200, b: -100, c: -100 }
    const transfers = settle(balances)

    // จำลองการโอนจริง แล้วเช็คว่า balance เหลือ 0 ทุกคน
    const after: Record<string, number> = { ...balances }
    for (const t of transfers) {
      after[t.from] += t.amount
      after[t.to] -= t.amount
    }
    expect(Object.values(after).every((v) => toSatang(v) === 0)).toBe(true)
  })

  it('จำนวนครั้งการโอนไม่เกิน (จำนวนคน - 1)', () => {
    const transfers = settle({ a: 300, b: 50, c: -150, d: -200 })
    expect(transfers.length).toBeLessThanOrEqual(3)
  })

  it('ยอดโอนเป็นบวกเสมอ', () => {
    const transfers = settle({ a: 120.5, b: -70.25, c: -50.25 })
    expect(transfers.every((t) => t.amount > 0)).toBe(true)
  })
})

describe('settleExpenses (end-to-end)', () => {
  it('เคสทริปจริง: หารเท่ากันสองรายการ', () => {
    // a จ่ายค่าที่พัก 3000 (หาร 3), b จ่ายค่าอาหาร 900 (หาร 3)
    const transfers = settleExpenses(
      [
        { amount: 3000, paidBy: 'a', participants: ['a', 'b', 'c'] },
        { amount: 900, paidBy: 'b', participants: ['a', 'b', 'c'] },
      ],
      MEMBERS,
    )
    // a ควรได้คืน 2000-300=1700, b ได้คืน 600-1000... เช็คผลรวมแทน
    const balances = memberBalances(
      [
        { amount: 3000, paidBy: 'a', participants: ['a', 'b', 'c'] },
        { amount: 900, paidBy: 'b', participants: ['a', 'b', 'c'] },
      ],
      MEMBERS,
    )
    expect(balances).toEqual({ a: 1700, b: -400, c: -1300 })

    const after: Record<string, number> = { ...balances }
    for (const t of transfers) {
      after[t.from] += t.amount
      after[t.to] -= t.amount
    }
    expect(Object.values(after).every((v) => toSatang(v) === 0)).toBe(true)
  })

  it('ยอดหารไม่ลงตัว (สตางค์) ก็เคลียร์ได้พอดี', () => {
    const expenses = [{ amount: 100, paidBy: 'a', participants: ['a', 'b', 'c'] }]
    const transfers = settleExpenses(expenses, MEMBERS)
    const total = transfers.reduce((sum, t) => sum + toSatang(t.amount), 0)
    // b และ c ต้องจ่ายรวมกัน 66.66 (33.33 + 33.33)
    expect(total).toBe(6666)
  })
})

describe('multi-currency settlements', () => {
  it('คำนวณแยกตามสกุลเงินถูกต้อง', () => {
    const expenses = [
      { amount: 3000, paidBy: 'a', participants: ['a', 'b', 'c'], currency: 'JPY' },
      { amount: 150, paidBy: 'b', participants: ['a', 'b'], currency: 'USD' },
      { amount: 100, paidBy: 'a', participants: ['a', 'b', 'c'] }, // default to THB
    ]

    const balances = memberBalancesByCurrency(expenses, MEMBERS)
    expect(balances).toEqual({
      JPY: { a: 2000, b: -1000, c: -1000 },
      USD: { a: -75, b: 75, c: 0 },
      THB: { a: 66.66, b: -33.33, c: -33.33 }
    })

    const transfers = settleByCurrency(balances)
    expect(transfers.JPY).toEqual([
      { from: 'b', to: 'a', amount: 1000 },
      { from: 'c', to: 'a', amount: 1000 }
    ])
    expect(transfers.USD).toEqual([
      { from: 'a', to: 'b', amount: 75 }
    ])
  })
})
