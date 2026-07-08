import { describe, expect, it } from 'vitest'
import {
  normalizeAmount,
  normalizeSlipDate,
  normalizeSlipTime,
  parseSlipResponse,
} from '../slip'

describe('normalizeAmount', () => {
  it('รับตัวเลขตรง ๆ', () => {
    expect(normalizeAmount(1234.5)).toBe(1234.5)
  })

  it('รับ string มี comma และหน่วย', () => {
    expect(normalizeAmount('1,234.50 บาท')).toBe(1234.5)
    expect(normalizeAmount('THB 99.00')).toBe(99)
  })

  it('ค่าไม่ถูกต้องได้ null', () => {
    expect(normalizeAmount(null)).toBeNull()
    expect(normalizeAmount('ไม่ทราบ')).toBeNull()
    expect(normalizeAmount(0)).toBeNull()
    expect(normalizeAmount(-50)).toBeNull()
    expect(normalizeAmount(Number.NaN)).toBeNull()
  })
})

describe('normalizeSlipDate', () => {
  it('รูปแบบ ISO ค.ศ. ผ่านตรง ๆ', () => {
    expect(normalizeSlipDate('2026-07-08')).toBe('2026-07-08')
  })

  it('ปี พ.ศ. เต็ม แปลงเป็น ค.ศ.', () => {
    expect(normalizeSlipDate('2569-07-08')).toBe('2026-07-08')
    expect(normalizeSlipDate('08/07/2569')).toBe('2026-07-08')
  })

  it('ปี พ.ศ. ย่อ 2 หลัก', () => {
    expect(normalizeSlipDate('08/07/69')).toBe('2026-07-08')
  })

  it('รูปแบบ DD/MM/YYYY และ DD-MM-YYYY ค.ศ.', () => {
    expect(normalizeSlipDate('8/7/2026')).toBe('2026-07-08')
    expect(normalizeSlipDate('08-07-2026')).toBe('2026-07-08')
  })

  it('ค่าที่อ่านไม่ได้หรือเพี้ยนได้ null', () => {
    expect(normalizeSlipDate(null)).toBeNull()
    expect(normalizeSlipDate('เมื่อวาน')).toBeNull()
    expect(normalizeSlipDate('2026-13-01')).toBeNull()
    expect(normalizeSlipDate('99/99/2569')).toBeNull()
  })
})

describe('normalizeSlipTime', () => {
  it('รูปแบบ HH:mm ผ่านตรง ๆ', () => {
    expect(normalizeSlipTime('14:22')).toBe('14:22')
  })

  it('ตัดวินาทีทิ้ง และเติมศูนย์ชั่วโมงหลักเดียว', () => {
    expect(normalizeSlipTime('14:22:05')).toBe('14:22')
    expect(normalizeSlipTime('9:05 น.')).toBe('09:05')
  })

  it('รองรับตัวคั่นแบบจุด', () => {
    expect(normalizeSlipTime('14.22')).toBe('14:22')
  })

  it('ค่าที่ไม่ใช่เวลาได้ null', () => {
    expect(normalizeSlipTime(null)).toBeNull()
    expect(normalizeSlipTime('บ่ายสอง')).toBeNull()
    expect(normalizeSlipTime('25:00')).toBeNull()
    expect(normalizeSlipTime('12:75')).toBeNull()
  })
})

describe('parseSlipResponse', () => {
  it('แปลง JSON ปกติครบทุก field', () => {
    const result = parseSlipResponse(
      '{"amount": 350.75, "date": "2569-07-08", "time": "14:22", "merchant": "7-Eleven", "category": "food"}',
    )
    expect(result).toEqual({
      amount: 350.75,
      date: '2026-07-08',
      time: '14:22',
      note: '7-Eleven',
      category: 'food',
    })
  })

  it('JSON ที่ถูกครอบด้วย code fence ก็อ่านได้', () => {
    const result = parseSlipResponse(
      '```json\n{"amount": "1,000.00", "date": "08/07/2569", "merchant": "GrabFood", "category": "food"}\n```',
    )
    expect(result.amount).toBe(1000)
    expect(result.date).toBe('2026-07-08')
  })

  it('category ที่ไม่อยู่ในลิสต์ได้ null', () => {
    const result = parseSlipResponse(
      '{"amount": 100, "date": null, "merchant": "", "category": "made-up"}',
    )
    expect(result.category).toBeNull()
  })

  it('category ฝั่งรายรับก็ไม่รับ (สลิปคือรายจ่าย)', () => {
    const result = parseSlipResponse('{"amount": 100, "category": "salary"}')
    expect(result.category).toBeNull()
  })

  it('ข้อความที่ไม่ใช่ JSON ได้ค่าว่างหมด', () => {
    const empty = { amount: null, date: null, time: null, note: '', category: null }
    expect(parseSlipResponse('อ่านไม่ออกครับ')).toEqual(empty)
    expect(parseSlipResponse('{broken json')).toEqual(empty)
  })

  it('ตัด note ที่ยาวเกิน 100 ตัวอักษร', () => {
    const long = 'ก'.repeat(200)
    const result = parseSlipResponse(`{"merchant": "${long}"}`)
    expect(result.note).toHaveLength(100)
  })
})
