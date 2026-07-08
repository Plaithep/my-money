import { describe, expect, it } from 'vitest'
import { dueOccurrences, nextOccurrence } from '../recurring'

describe('nextOccurrence', () => {
  it('รายวัน / รายสัปดาห์', () => {
    expect(nextOccurrence('2026-07-08', 'daily')).toBe('2026-07-09')
    expect(nextOccurrence('2026-07-08', 'daily', 3)).toBe('2026-07-11')
    expect(nextOccurrence('2026-07-08', 'weekly')).toBe('2026-07-15')
  })

  it('รายเดือน รักษาวันที่เดิม และข้ามปี', () => {
    expect(nextOccurrence('2026-07-15', 'monthly')).toBe('2026-08-15')
    expect(nextOccurrence('2026-12-15', 'monthly')).toBe('2027-01-15')
  })

  it('รายเดือน: วันที่ 31 เลื่อนเป็นวันสุดท้ายของเดือนที่สั้นกว่า', () => {
    expect(nextOccurrence('2026-01-31', 'monthly')).toBe('2026-02-28')
    expect(nextOccurrence('2026-03-31', 'monthly')).toBe('2026-04-30')
  })

  it('รายปี', () => {
    expect(nextOccurrence('2026-02-28', 'yearly')).toBe('2027-02-28')
  })
})

describe('dueOccurrences', () => {
  it('ยังไม่ถึงกำหนด ไม่มีรายการ nextRun คงเดิม', () => {
    const result = dueOccurrences(
      { frequency: 'monthly', interval: 1, nextRun: '2026-08-01' },
      '2026-07-08',
    )
    expect(result.dueDates).toEqual([])
    expect(result.nextRun).toBe('2026-08-01')
  })

  it('ถึงกำหนดพอดีวันนี้ สร้าง 1 ครั้ง', () => {
    const result = dueOccurrences(
      { frequency: 'monthly', interval: 1, nextRun: '2026-07-08' },
      '2026-07-08',
    )
    expect(result.dueDates).toEqual(['2026-07-08'])
    expect(result.nextRun).toBe('2026-08-08')
  })

  it('ไม่ได้เปิดแอปหลายรอบ สร้างย้อนหลังให้ครบ', () => {
    const result = dueOccurrences(
      { frequency: 'monthly', interval: 1, nextRun: '2026-05-01' },
      '2026-07-08',
    )
    expect(result.dueDates).toEqual(['2026-05-01', '2026-06-01', '2026-07-01'])
    expect(result.nextRun).toBe('2026-08-01')
  })

  it('หยุดเมื่อเลย endDate', () => {
    const result = dueOccurrences(
      { frequency: 'daily', interval: 1, nextRun: '2026-07-06', endDate: '2026-07-07' },
      '2026-07-10',
    )
    expect(result.dueDates).toEqual(['2026-07-06', '2026-07-07'])
  })

  it('จำกัด maxCatchUp กันลูปยาวผิดปกติ', () => {
    const result = dueOccurrences(
      { frequency: 'daily', interval: 1, nextRun: '2020-01-01' },
      '2026-07-08',
      10,
    )
    expect(result.dueDates).toHaveLength(10)
  })
})
