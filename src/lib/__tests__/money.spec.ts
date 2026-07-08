import { describe, expect, it } from 'vitest'
import { formatMoney, fromSatang, roundSatang, splitEqually, toSatang } from '../money'

describe('roundSatang', () => {
  it('ปัดเป็นทศนิยม 2 ตำแหน่ง', () => {
    expect(roundSatang(10.005)).toBe(10.01)
    expect(roundSatang(10.004)).toBe(10.0)
    expect(roundSatang(0.1 + 0.2)).toBe(0.3)
  })
})

describe('toSatang / fromSatang', () => {
  it('แปลงไปกลับได้ค่าเดิม', () => {
    expect(toSatang(123.45)).toBe(12345)
    expect(fromSatang(12345)).toBe(123.45)
    expect(fromSatang(toSatang(0.29))).toBe(0.29)
  })

  it('เลี่ยง floating point error เช่น 19.99 * 100', () => {
    expect(toSatang(19.99)).toBe(1999)
  })
})

describe('splitEqually', () => {
  it('หารลงตัวได้ส่วนเท่ากันหมด', () => {
    expect(splitEqually(100, 4)).toEqual([25, 25, 25, 25])
  })

  it('หารไม่ลงตัว กระจายเศษสตางค์ให้คนแรก', () => {
    expect(splitEqually(100, 3)).toEqual([33.34, 33.33, 33.33])
  })

  it('ผลรวมของทุกส่วนเท่ายอดเต็มเสมอ', () => {
    for (const [amount, count] of [
      [999.99, 7],
      [0.05, 3],
      [1234.56, 11],
    ] as const) {
      const shares = splitEqually(amount, count)
      const total = shares.reduce((sum, s) => sum + toSatang(s), 0)
      expect(total).toBe(toSatang(amount))
      expect(shares).toHaveLength(count)
    }
  })

  it('คนเดียวได้เต็มจำนวน', () => {
    expect(splitEqually(75.5, 1)).toEqual([75.5])
  })

  it('count <= 0 ต้อง throw', () => {
    expect(() => splitEqually(100, 0)).toThrow()
  })
})

describe('formatMoney', () => {
  it('ฟอร์แมตเป็นสกุลเงินบาท ทศนิยม 2 ตำแหน่ง', () => {
    const result = formatMoney(1234.5)
    expect(result).toContain('1,234.50')
    expect(result).toContain('฿')
  })
})
