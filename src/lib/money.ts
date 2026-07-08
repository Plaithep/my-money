const thb = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatMoney(amount: number): string {
  return thb.format(amount)
}

/** ปัดเป็นทศนิยม 2 ตำแหน่ง (สตางค์) แบบเลี่ยง floating point error */
export function roundSatang(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100
}

/** แปลงบาท (ทศนิยม) เป็นสตางค์ (จำนวนเต็ม) */
export function toSatang(amount: number): number {
  return Math.round(amount * 100)
}

/** แปลงสตางค์ (จำนวนเต็ม) กลับเป็นบาท */
export function fromSatang(satang: number): number {
  return satang / 100
}

/**
 * หารเงินเท่า ๆ กันเป็น count ส่วน โดยเศษสตางค์ที่หารไม่ลงตัว
 * จะถูกกระจายให้คนแรก ๆ ทีละ 1 สตางค์ เพื่อให้ผลรวมเท่ายอดเต็มเสมอ
 * เช่น splitEqually(100, 3) => [33.34, 33.33, 33.33]
 */
export function splitEqually(amount: number, count: number): number[] {
  if (count <= 0) throw new Error('count ต้องมากกว่า 0')
  const total = toSatang(amount)
  const base = Math.floor(total / count)
  const remainder = total - base * count
  return Array.from({ length: count }, (_, i) =>
    fromSatang(base + (i < remainder ? 1 : 0)),
  )
}
