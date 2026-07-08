import { describe, expect, it } from 'vitest'
import { isValidEmail, normalizeEmail } from '../email'

describe('normalizeEmail', () => {
  it('ตัดช่องว่างและแปลงเป็นตัวพิมพ์เล็ก', () => {
    expect(normalizeEmail('  Friend@Example.COM ')).toBe('friend@example.com')
  })
})

describe('isValidEmail', () => {
  it('อีเมลปกติผ่าน', () => {
    expect(isValidEmail('a@b.co')).toBe(true)
    expect(isValidEmail(' user.name+tag@gmail.com ')).toBe(true)
  })

  it('รูปแบบผิดไม่ผ่าน', () => {
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('abc')).toBe(false)
    expect(isValidEmail('a@b')).toBe(false)
    expect(isValidEmail('a @b.co')).toBe(false)
  })
})
