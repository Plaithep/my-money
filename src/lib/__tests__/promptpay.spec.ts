import { describe, expect, it } from 'vitest'
import {
  crc16,
  generatePromptPayPayload,
  isValidPromptPayId,
} from '../promptpay'

describe('isValidPromptPayId', () => {
  it('รับเบอร์ 10 หลัก, บัตรปชช 13, e-wallet 15', () => {
    expect(isValidPromptPayId('0812345678')).toBe(true)
    expect(isValidPromptPayId('081-234-5678')).toBe(true)
    expect(isValidPromptPayId('1234567890123')).toBe(true)
    expect(isValidPromptPayId('123456789012345')).toBe(true)
  })

  it('ปฏิเสธความยาวที่ไม่ถูกต้อง', () => {
    expect(isValidPromptPayId('12345')).toBe(false)
    expect(isValidPromptPayId('')).toBe(false)
    expect(isValidPromptPayId('081234567')).toBe(false)
  })
})

describe('crc16', () => {
  it('คำนวณ CRC ตามสเปก EMVCo', () => {
    // ค่าตัวอย่างมาตรฐานจากเอกสาร EMVCo
    expect(crc16('123456789')).toBe('29B1')
  })
})

describe('generatePromptPayPayload', () => {
  it('เบอร์มือถือ + ยอดเงิน ได้ payload ที่ขึ้นต้นถูกต้องและลงท้ายด้วย CRC', () => {
    const payload = generatePromptPayPayload('0812345678', 100)
    expect(payload.startsWith('000201')).toBe(true)
    // one-time (ระบุยอด) => point of initiation = 12
    expect(payload).toContain('010212')
    // application id ของ PromptPay
    expect(payload).toContain('A000000677010111')
    // เบอร์แปลงเป็น 0066 + ตัดศูนย์หน้า
    expect(payload).toContain('0066812345678')
    // currency THB (764) และ country TH
    expect(payload).toContain('5303764')
    expect(payload).toContain('5802TH')
    // CRC ต่อท้าย (field 63 ยาว 04)
    expect(payload).toMatch(/6304[0-9A-F]{4}$/)
  })

  it('ยอดเงินเป็นทศนิยม 2 ตำแหน่งเสมอ', () => {
    const payload = generatePromptPayPayload('0812345678', 100)
    // 54 = amount, 06 = len, 100.00
    expect(payload).toContain('5406100.00')
  })

  it('ไม่ระบุยอด => point of initiation = 11 และไม่มี field 54', () => {
    const payload = generatePromptPayPayload('0812345678')
    expect(payload).toContain('010211')
    expect(payload).not.toContain('5406')
  })

  it('CRC ที่ได้ต้องตรงกับการคำนวณซ้ำ (payload ถูกต้อง)', () => {
    const payload = generatePromptPayPayload('0812345678', 250.5)
    const body = payload.slice(0, -4)
    expect(crc16(body)).toBe(payload.slice(-4))
  })

  it('ยอดคำนวณผ่านสตางค์ ไม่เพี้ยน float', () => {
    const payload = generatePromptPayPayload('0812345678', 19.99)
    expect(payload).toContain('540519.99')
  })

  it('id ไม่ถูกต้อง ต้อง throw', () => {
    expect(() => generatePromptPayPayload('123', 100)).toThrow()
  })
})
