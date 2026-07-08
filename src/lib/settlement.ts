import type { GroupExpense, Transfer } from '../types'
import { fromSatang, splitEqually, toSatang } from './money'

/**
 * คำนวณยอดสุทธิของสมาชิกแต่ละคน (หน่วยบาท)
 * ค่าบวก = คนอื่นติดเงินเรา (จ่ายไปมากกว่าส่วนที่ต้องหาร)
 * ค่าลบ = เราติดเงินคนอื่น
 * ผลรวมของทุกคนเป็น 0 เสมอ
 */
export function memberBalances(
  expenses: Pick<GroupExpense, 'amount' | 'paidBy' | 'participants'>[],
  memberIds: string[],
): Record<string, number> {
  const satang: Record<string, number> = {}
  for (const id of memberIds) satang[id] = 0

  for (const expense of expenses) {
    if (expense.participants.length === 0) continue
    satang[expense.paidBy] = (satang[expense.paidBy] ?? 0) + toSatang(expense.amount)
    const shares = splitEqually(expense.amount, expense.participants.length)
    expense.participants.forEach((memberId, i) => {
      satang[memberId] = (satang[memberId] ?? 0) - toSatang(shares[i])
    })
  }

  const balances: Record<string, number> = {}
  for (const [id, value] of Object.entries(satang)) balances[id] = fromSatang(value)
  return balances
}

/**
 * แปลงยอดสุทธิเป็นรายการโอน "ใครต้องจ่ายใคร เท่าไหร่"
 * ใช้วิธี greedy จับคู่ลูกหนี้ยอดมากสุดกับเจ้าหนี้ยอดมากสุด
 * เพื่อให้จำนวนครั้งการโอนน้อย
 */
export function settle(balances: Record<string, number>): Transfer[] {
  const creditors: { id: string; satang: number }[] = []
  const debtors: { id: string; satang: number }[] = []

  for (const [id, amount] of Object.entries(balances)) {
    const satang = toSatang(amount)
    if (satang > 0) creditors.push({ id, satang })
    else if (satang < 0) debtors.push({ id, satang: -satang })
  }

  creditors.sort((a, b) => b.satang - a.satang)
  debtors.sort((a, b) => b.satang - a.satang)

  const transfers: Transfer[] = []
  let ci = 0
  let di = 0
  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci]
    const debtor = debtors[di]
    const amount = Math.min(creditor.satang, debtor.satang)
    if (amount > 0) {
      transfers.push({ from: debtor.id, to: creditor.id, amount: fromSatang(amount) })
    }
    creditor.satang -= amount
    debtor.satang -= amount
    if (creditor.satang === 0) ci++
    if (debtor.satang === 0) di++
  }
  return transfers
}

/** คำนวณรายการโอนจากรายการค่าใช้จ่ายของกลุ่มโดยตรง */
export function settleExpenses(
  expenses: Pick<GroupExpense, 'amount' | 'paidBy' | 'participants'>[],
  memberIds: string[],
): Transfer[] {
  return settle(memberBalances(expenses, memberIds))
}
