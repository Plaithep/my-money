import { describe, expect, it } from 'vitest'
import {
  formatMoney,
  fromSatang,
  money,
  moneyToBaht,
  roundSatang,
  splitByRatios,
  splitEqually,
  sumBaht,
  toSatang,
} from '../money'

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

describe('sumBaht', () => {
  it('บวกยอดทศนิยมแบบไม่มี float error', () => {
    expect(sumBaht([0.1, 0.2])).toBe(0.3)
    expect(sumBaht([19.99, 0.01, 80])).toBe(100)
    expect(sumBaht([])).toBe(0)
  })
})

describe('money / moneyToBaht', () => {
  it('สร้างและอ่านค่ากลับได้ตรง', () => {
    expect(moneyToBaht(money(123.45))).toBe(123.45)
    expect(moneyToBaht(money('0.29'))).toBe(0.29)
  })
})

describe('splitByRatios', () => {
  it('หารตามสัดส่วน 2:5:3 ของ 100 บาท', () => {
    expect(splitByRatios(100, [2, 5, 3])).toEqual([20, 50, 30])
  })

  it('กระจายเศษสตางค์ให้ผลรวมเท่ายอดเต็ม', () => {
    const shares = splitByRatios(100, [1, 1, 1])
    expect(shares).toEqual([33.34, 33.33, 33.33])
    expect(sumBaht(shares)).toBe(100)
  })

  it('เปอร์เซ็นต์ 34:33:33 รวมได้ 100 พอดี', () => {
    const shares = splitByRatios(100, [34, 33, 33])
    expect(sumBaht(shares)).toBe(100)
  })

  it('ทุก ratio เป็น 0 คืนศูนย์ทั้งหมด', () => {
    expect(splitByRatios(100, [0, 0, 0])).toEqual([0, 0, 0])
  })
})
