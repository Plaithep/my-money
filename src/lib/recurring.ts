export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** parse 'YYYY-MM-DD' เป็น Date (เที่ยงคืน local) */
function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * คำนวณวันถัดไปของรอบถัดจาก dateStr ตามความถี่
 * monthly/yearly จะรักษา "วันที่" เดิมไว้ ถ้าเดือนปลายทางไม่มีวันนั้น
 * (เช่น 31 -> ก.พ.) จะเลื่อนมาเป็นวันสุดท้ายของเดือน
 */
export function nextOccurrence(
  dateStr: string,
  frequency: RecurringFrequency,
  interval = 1,
): string {
  const step = Math.max(1, Math.floor(interval))
  const date = parseDate(dateStr)

  if (frequency === 'daily') {
    date.setDate(date.getDate() + step)
  } else if (frequency === 'weekly') {
    date.setDate(date.getDate() + step * 7)
  } else if (frequency === 'monthly') {
    return addMonthsKeepingDay(date, step)
  } else {
    return addMonthsKeepingDay(date, step * 12)
  }
  return formatDate(date)
}

function addMonthsKeepingDay(date: Date, months: number): string {
  const day = date.getDate()
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(day, lastDay))
  return formatDate(target)
}

export interface RecurringSchedule {
  frequency: RecurringFrequency
  interval: number
  /** วันแรกที่รอบเริ่มทำงาน 'YYYY-MM-DD' */
  nextRun: string
  /** วันสิ้นสุด (ไม่บังคับ) ถ้าเกินวันนี้ถือว่ารอบจบแล้ว */
  endDate?: string
}

export interface DueResult {
  /** วันที่ที่ต้องสร้างธุรกรรมย้อนหลังจนถึงวันนี้ (เรียงเก่า -> ใหม่) */
  dueDates: string[]
  /** ค่า nextRun ใหม่หลังประมวลผล */
  nextRun: string
}

/**
 * หาว่ารอบนี้ถึงกำหนดสร้างธุรกรรมกี่ครั้งจนถึง today (รวม today)
 * และคืน nextRun ใหม่ กันพลาดถ้าผู้ใช้ไม่เปิดแอปหลายวัน (สร้างย้อนหลังให้ครบ)
 * จำกัดไม่เกิน maxCatchUp ครั้งต่อการประมวลผลหนึ่งรอบ กันลูปยาวผิดปกติ
 */
export function dueOccurrences(
  schedule: RecurringSchedule,
  today: string,
  maxCatchUp = 366,
): DueResult {
  const dueDates: string[] = []
  let cursor = schedule.nextRun
  let count = 0
  while (cursor <= today && count < maxCatchUp) {
    if (schedule.endDate && cursor > schedule.endDate) break
    dueDates.push(cursor)
    cursor = nextOccurrence(cursor, schedule.frequency, schedule.interval)
    count++
  }
  return { dueDates, nextRun: cursor }
}
