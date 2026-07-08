import { categoriesOf } from './categories'
import { roundSatang } from './money'

/** ข้อมูลที่อ่านได้จากสลิปโอนเงิน */
export interface SlipData {
  amount: number | null
  /** YYYY-MM-DD (ค.ศ.) */
  date: string | null
  /** HH:mm */
  time: string | null
  /** ชื่อร้าน/ผู้รับ ใช้เป็นโน้ตช่วยจำ */
  note: string
  /** category id ฝั่งรายจ่าย หรือ null ถ้าเดาไม่ได้ */
  category: string | null
}

/** แปลงยอดเงินจาก string/number เช่น '1,234.50 บาท' => 1234.5 */
export function normalizeAmount(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? roundSatang(raw) : null
  }
  if (typeof raw !== 'string') return null
  const cleaned = raw.replace(/[^0-9.]/g, '')
  if (!cleaned) return null
  const value = Number.parseFloat(cleaned)
  return Number.isFinite(value) && value > 0 ? roundSatang(value) : null
}

/** แปลงปีให้เป็น ค.ศ. (สลิปไทยมักเป็น พ.ศ. เช่น 2569 หรือย่อ 69) */
function toGregorianYear(year: number): number {
  if (year > 2400) return year - 543 // พ.ศ. เต็ม
  if (year < 100) return year + 2500 - 543 // พ.ศ. ย่อ เช่น 69 => 2569 => 2026
  return year
}

/**
 * แปลงวันที่จากสลิปเป็น YYYY-MM-DD (ค.ศ.)
 * รองรับ YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY และปี พ.ศ./พ.ศ.ย่อ
 */
export function normalizeSlipDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const text = raw.trim()

  let year: number | null = null
  let month: number | null = null
  let day: number | null = null

  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
  if (iso) {
    ;[year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  } else if (dmy) {
    ;[day, month, year] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])]
  } else {
    return null
  }

  year = toGregorianYear(year)
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  if (year < 2000 || year > 2200) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * แปลงเวลาจากสลิปเป็น HH:mm รองรับ '14:22', '14:22:05', '14.22', '9:05 น.'
 */
export function normalizeSlipTime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const match = raw.trim().match(/^(\d{1,2})[:.](\d{2})/)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * แปลงข้อความตอบกลับจากโมเดล (JSON อาจถูกครอบด้วย ```code fence```)
 * เป็น SlipData ที่ผ่านการ validate แล้ว
 */
export function parseSlipResponse(
  text: string,
  expenseCategoryIds = categoriesOf('expense').map((c) => c.id),
): SlipData {
  const empty: SlipData = { amount: null, date: null, time: null, note: '', category: null }

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return empty

  let data: Record<string, unknown>
  try {
    data = JSON.parse(text.slice(start, end + 1))
  } catch {
    return empty
  }

  const expenseIds = new Set(expenseCategoryIds)
  const category =
    typeof data.category === 'string' && expenseIds.has(data.category)
      ? data.category
      : null

  return {
    amount: normalizeAmount(data.amount),
    date: normalizeSlipDate(data.date),
    time: normalizeSlipTime(data.time),
    note: typeof data.merchant === 'string' ? data.merchant.trim().slice(0, 100) : '',
    category,
  }
}
