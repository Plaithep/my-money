import { describe, expect, it } from 'vitest'
import { csvCell, transactionsToCsv, type CsvColumn } from '../csv'
import type { Transaction } from '../../types'

describe('csvCell', () => {
  it('ค่าธรรมดาไม่ต้องครอบ quote', () => {
    expect(csvCell('hello')).toBe('hello')
    expect(csvCell(123)).toBe('123')
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
  })

  it('ครอบ quote และ escape เมื่อมี comma / quote / ขึ้นบรรทัด', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"')
  })
})

describe('transactionsToCsv', () => {
  const columns: CsvColumn[] = [
    { header: 'วันที่', value: (t) => t.date },
    { header: 'ยอด', value: (t) => t.amount },
    { header: 'โน้ต', value: (t) => t.note },
  ]

  const items: Transaction[] = [
    {
      id: '1',
      type: 'expense',
      amount: 100,
      category: 'food',
      note: 'ข้าว, ไก่',
      date: '2026-07-08',
      createdAt: 0,
    },
  ]

  it('มี BOM นำหน้าและ header ถูกต้อง', () => {
    const csv = transactionsToCsv(items, columns)
    expect(csv.startsWith('﻿')).toBe(true)
    const lines = csv.replace('﻿', '').split('\r\n')
    expect(lines[0]).toBe('วันที่,ยอด,โน้ต')
  })

  it('escape ค่าที่มี comma', () => {
    const csv = transactionsToCsv(items, columns)
    const lines = csv.replace('﻿', '').split('\r\n')
    expect(lines[1]).toBe('2026-07-08,100,"ข้าว, ไก่"')
  })

  it('ลิสต์ว่างได้แค่ header', () => {
    const csv = transactionsToCsv([], columns)
    expect(csv.replace('﻿', '')).toBe('วันที่,ยอด,โน้ต')
  })
})
