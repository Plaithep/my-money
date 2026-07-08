import { describe, expect, it } from 'vitest'
import {
  addMonths,
  currentMonth,
  dateLabel,
  lastNMonths,
  monthKey,
  monthLabel,
  nowTimeStr,
  todayStr,
} from '../dates'

describe('todayStr / currentMonth', () => {
  it('ฟอร์แมต YYYY-MM-DD และ YYYY-MM', () => {
    const d = new Date(2026, 6, 7) // 7 ก.ค. 2026
    expect(todayStr(d)).toBe('2026-07-07')
    expect(currentMonth(d)).toBe('2026-07')
  })

  it('เติมศูนย์หน้าเดือน/วันหลักเดียว', () => {
    const d = new Date(2026, 0, 5)
    expect(todayStr(d)).toBe('2026-01-05')
  })
})

describe('nowTimeStr', () => {
  it('ฟอร์แมต HH:mm เติมศูนย์ครบ', () => {
    expect(nowTimeStr(new Date(2026, 6, 8, 9, 5))).toBe('09:05')
    expect(nowTimeStr(new Date(2026, 6, 8, 23, 59))).toBe('23:59')
  })
})

describe('monthKey', () => {
  it('ตัดเอาเฉพาะปี-เดือน', () => {
    expect(monthKey('2026-07-15')).toBe('2026-07')
  })
})

describe('addMonths', () => {
  it('เลื่อนไปข้างหน้า', () => {
    expect(addMonths('2026-07', 1)).toBe('2026-08')
  })

  it('ข้ามปีไปข้างหน้าและถอยหลัง', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-01', -13)).toBe('2024-12')
  })
})

describe('lastNMonths', () => {
  it('คืน n เดือนล่าสุดเรียงเก่าไปใหม่ ข้ามปีถูกต้อง', () => {
    const d = new Date(2026, 1, 10) // ก.พ. 2026
    expect(lastNMonths(4, d)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  })
})

describe('monthLabel / dateLabel', () => {
  it('ชื่อเดือนไทย + ปี พ.ศ.', () => {
    expect(monthLabel('2026-07')).toBe('กรกฎาคม 2569')
    expect(monthLabel('2026-07', true)).toBe('ก.ค. 2569')
  })

  it('วันที่ไทยแบบสั้น', () => {
    expect(dateLabel('2026-07-07')).toBe('7 ก.ค. 2569')
  })
})
