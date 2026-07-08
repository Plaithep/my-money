import { describe, expect, it } from 'vitest'
import { dataUrlParts } from '../image'

describe('dataUrlParts', () => {
  it('แยก mimeType กับ base64 จาก data URL', () => {
    const result = dataUrlParts('data:image/jpeg;base64,/9j/4AAQabc==')
    expect(result).toEqual({ mimeType: 'image/jpeg', base64: '/9j/4AAQabc==' })
  })

  it('รองรับ png', () => {
    expect(dataUrlParts('data:image/png;base64,iVBORw0KGgo=').mimeType).toBe('image/png')
  })

  it('string ที่ไม่ใช่ data URL ต้อง throw', () => {
    expect(() => dataUrlParts('https://example.com/a.jpg')).toThrow()
    expect(() => dataUrlParts('data:image/jpeg,notbase64')).toThrow()
  })
})
