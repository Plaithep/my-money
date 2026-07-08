import type { Transaction } from '../types'

/** ครอบค่าด้วย quote และ escape ตามมาตรฐาน CSV (RFC 4180) */
export function csvCell(value: string | number | undefined | null): string {
  const str = value == null ? '' : String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export interface CsvColumn {
  header: string
  value: (tx: Transaction) => string | number | undefined | null
}

/**
 * แปลงรายการธุรกรรมเป็น CSV string
 * นำหน้าด้วย BOM (﻿) เพื่อให้ Excel เปิดภาษาไทยไม่เพี้ยน
 */
export function transactionsToCsv(items: Transaction[], columns: CsvColumn[]): string {
  const header = columns.map((c) => csvCell(c.header)).join(',')
  const rows = items.map((tx) =>
    columns.map((c) => csvCell(c.value(tx))).join(','),
  )
  return '﻿' + [header, ...rows].join('\r\n')
}

/** trigger ดาวน์โหลดไฟล์ CSV ในเบราว์เซอร์ */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
