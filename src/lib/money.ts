import Decimal from 'decimal.js'
import {
  dinero,
  add as dineroAdd,
  subtract as dineroSubtract,
  allocate as dineroAllocate,
  toSnapshot,
  type Dinero,
} from 'dinero.js'
import { THB } from '@dinero.js/currencies'

/**
 * โมดูลเงินกลางของทั้งแอป — คำนวณเงินทุกอย่างต้องผ่านที่นี่เท่านั้น
 *
 * - decimal.js: ใช้ตอนแปลง "บาท (ทศนิยม) -> สตางค์ (จำนวนเต็ม)" และคำนวณ
 *   สัดส่วน/เปอร์เซ็นต์ ให้แม่นยำ ไม่มี floating point error (เช่น 0.1 + 0.2)
 * - dinero.js: ใช้เก็บ/บวก/ลบเงินเป็นหน่วยสตางค์ (integer) และหาร (allocate)
 *   ที่กระจายเศษสตางค์ให้ผลรวมเท่ายอดเต็มเสมอ
 *
 * กติกา: ค่าเงินที่ส่งเข้า/ออกจากโมดูลนี้เป็น "บาท" (number) เพื่อให้เข้ากับ
 * ส่วนอื่นของแอปและ Firestore ส่วนการคำนวณภายในเป็นสตางค์ทั้งหมด
 */

export type Money = Dinero<number>

Decimal.set({ rounding: Decimal.ROUND_HALF_UP })

const thbFormatter = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// ── แปลงหน่วย ──────────────────────────────────────────────────────────────

/** แปลงบาท (ทศนิยม) เป็นสตางค์ (จำนวนเต็ม) แบบไม่มี float error */
export function toSatang(amount: number | string): number {
  return new Decimal(amount).times(100).round().toNumber()
}

/** แปลงสตางค์ (จำนวนเต็ม) กลับเป็นบาท */
export function fromSatang(satang: number): number {
  return new Decimal(satang).div(100).toNumber()
}

/** ปัดยอดบาทเป็นทศนิยม 2 ตำแหน่ง (สตางค์) แบบเลี่ยง floating point error */
export function roundSatang(amount: number): number {
  return new Decimal(amount).toDecimalPlaces(2).toNumber()
}

// ── สร้าง/อ่านค่า Money (dinero) ────────────────────────────────────────────

/** สร้าง Money จากยอดบาท */
export function money(amount: number | string): Money {
  return dinero({ amount: toSatang(amount), currency: THB })
}

/** สร้าง Money จากยอดสตางค์ (integer) */
export function moneyFromSatang(satang: number): Money {
  return dinero({ amount: Math.round(satang), currency: THB })
}

/** อ่านค่า Money กลับเป็นบาท (number) */
export function moneyToBaht(m: Money): number {
  return fromSatang(toSnapshot(m).amount)
}

// ── คำนวณ ───────────────────────────────────────────────────────────────────

/** รวมยอดบาทหลายก้อนแบบแม่นยำ (ผ่านสตางค์) */
export function sumBaht(amounts: number[]): number {
  const total = amounts.reduce((acc, a) => acc + toSatang(a), 0)
  return fromSatang(total)
}

/**
 * หารเงินเท่า ๆ กันเป็น count ส่วน เศษสตางค์ที่หารไม่ลงตัวจะกระจายให้คนแรก ๆ
 * ทีละ 1 สตางค์ เพื่อให้ผลรวมเท่ายอดเต็มเสมอ
 * เช่น splitEqually(100, 3) => [33.34, 33.33, 33.33]
 */
export function splitEqually(amount: number, count: number): number[] {
  if (count <= 0) throw new Error('count ต้องมากกว่า 0')
  return dineroAllocate(money(amount), new Array(count).fill(1)).map(moneyToBaht)
}

/**
 * หารเงินตามอัตราส่วน (ratios) เช่น [2, 5, 3] หรือเปอร์เซ็นต์ [20, 50, 30]
 * dinero จะกระจายเศษสตางค์ให้ผลรวมเท่ายอดเต็มพอดี (ยึดตาม "สัดส่วน" ของ ratios)
 * ถ้าทุก ratio เป็น 0 จะคืนศูนย์ทั้งหมด
 */
export function splitByRatios(amount: number, ratios: number[]): number[] {
  const hasPositive = ratios.some((r) => r > 0)
  if (!hasPositive) return ratios.map(() => 0)
  // dinero ต้องการ ratio เป็นจำนวนเต็มไม่ติดลบ — ขยายเป็นสตางค์แล้วปัด
  const scaled = ratios.map((r) => Math.max(0, new Decimal(r).times(100).round().toNumber()))
  if (!scaled.some((r) => r > 0)) return ratios.map(() => 0)
  return dineroAllocate(money(amount), scaled).map(moneyToBaht)
}

// ── แสดงผล ──────────────────────────────────────────────────────────────────

export function formatMoney(amount: number): string {
  return thbFormatter.format(amount)
}

// ── re-export ตัวช่วยจาก dinero เผื่อใช้ตรง ๆ ────────────────────────────────

export { dineroAdd as addMoney, dineroSubtract as subtractMoney }
