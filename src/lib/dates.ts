export const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
] as const

export const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
] as const

export const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export const ENGLISH_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** วันนี้รูปแบบ YYYY-MM-DD (เวลาท้องถิ่น) */
export function todayStr(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/** เวลาปัจจุบันรูปแบบ HH:mm (เวลาท้องถิ่น) */
export function nowTimeStr(now: Date = new Date()): string {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
}

/** ดึง month key (YYYY-MM) จากวันที่ YYYY-MM-DD */
export function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7)
}

/** month key ของเดือนปัจจุบัน */
export function currentMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
}

/** เลื่อน month key ไปข้างหน้า/หลัง delta เดือน เช่น addMonths('2026-01', -1) => '2025-12' */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + delta
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  return `${ny}-${pad2(nm)}`
}

/** month key ย้อนหลัง n เดือน (รวมเดือนปัจจุบัน) เรียงเก่า -> ใหม่ */
export function lastNMonths(n: number, now: Date = new Date()): string[] {
  const cur = currentMonth(now)
  return Array.from({ length: n }, (_, i) => addMonths(cur, i - (n - 1)))
}

/** ป้ายชื่อเดือนพร้อมปี เช่น '2026-07' => 'กรกฎาคม 2569' หรือ 'July 2026' */
export function monthLabel(month: string, short = false): string {
  const [y, m] = month.split('-').map(Number)
  const isEn = localStorage.getItem('locale') === 'en'
  if (isEn) {
    const names = short ? ENGLISH_MONTHS_SHORT : ENGLISH_MONTHS
    return `${names[m - 1]} ${y}`
  } else {
    const names = short ? THAI_MONTHS_SHORT : THAI_MONTHS
    return `${names[m - 1]} ${y + 543}`
  }
}

/** ป้ายวันที่ เช่น '2026-07-07' => '7 ก.ค. 2569' หรือ '7 Jul 2026' */
export function dateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const isEn = localStorage.getItem('locale') === 'en'
  if (isEn) {
    return `${d} ${ENGLISH_MONTHS_SHORT[m - 1]} ${y}`
  } else {
    return `${d} ${THAI_MONTHS_SHORT[m - 1]} ${y + 543}`
  }
}
