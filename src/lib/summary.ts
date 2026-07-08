import type { Transaction } from '../types'
import { monthKey } from './dates'
import { fromSatang, toSatang } from './money'

export interface MonthTotals {
  income: number
  expense: number
  balance: number
}

/** รวมรายรับ/รายจ่ายของเดือนที่กำหนด (month = 'YYYY-MM') */
export function monthlyTotals(transactions: Transaction[], month: string): MonthTotals {
  let income = 0
  let expense = 0
  for (const t of transactions) {
    if (monthKey(t.date) !== month) continue
    if (t.type === 'income') income += toSatang(t.amount)
    else expense += toSatang(t.amount)
  }
  return {
    income: fromSatang(income),
    expense: fromSatang(expense),
    balance: fromSatang(income - expense),
  }
}

/** ยอดรายจ่ายแยกตามหมวด ของเดือนที่กำหนด เรียงมาก -> น้อย */
export function expenseByCategory(
  transactions: Transaction[],
  month: string,
): { category: string; amount: number }[] {
  const totals = new Map<string, number>()
  for (const t of transactions) {
    if (t.type !== 'expense' || monthKey(t.date) !== month) continue
    totals.set(t.category, (totals.get(t.category) ?? 0) + toSatang(t.amount))
  }
  return [...totals.entries()]
    .map(([category, satang]) => ({ category, amount: fromSatang(satang) }))
    .sort((a, b) => b.amount - a.amount)
}

/** ยอดรวมรายรับ/รายจ่ายรายเดือน ตามลิสต์เดือนที่ส่งเข้ามา */
export function totalsByMonth(
  transactions: Transaction[],
  months: string[],
): { month: string; income: number; expense: number }[] {
  return months.map((month) => {
    const { income, expense } = monthlyTotals(transactions, month)
    return { month, income, expense }
  })
}

/** จัดกลุ่มธุรกรรมตามวันที่ (ใหม่ -> เก่า) สำหรับแสดงผลเป็นลิสต์ */
export function groupByDate(transactions: Transaction[]): { date: string; items: Transaction[] }[] {
  const map = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const list = map.get(t.date) ?? []
    list.push(t)
    map.set(t.date, list)
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({
      date,
      // ในวันเดียวกัน เรียงตามเวลาใหม่ -> เก่า (รายการไม่มีเวลาไปท้ายสุด)
      // ถ้าเวลาเท่ากันใช้ลำดับที่บันทึกแทน
      items: items.sort(
        (a, b) =>
          (b.time ?? '').localeCompare(a.time ?? '') || b.createdAt - a.createdAt,
      ),
    }))
}
