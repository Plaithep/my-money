import type { GroupExpense, Transfer } from '../types'
import { fromSatang, splitByRatios, splitEqually, toSatang } from './money'

/** หารเงินตาม ratio ที่ผูกกับ participant (ใช้ร่วมกันทั้งแบบ % และแบบ share) */
function splitByRatioMap(
  amount: number,
  ratios: Record<string, number>,
  participants: string[],
): Record<string, number> {
  const shares = splitByRatios(
    amount,
    participants.map((uid) => ratios[uid] || 0),
  )
  const result: Record<string, number> = {}
  participants.forEach((uid, i) => {
    result[uid] = shares[i]
  })
  return result
}

/**
 * หารเงินตามเปอร์เซ็นต์ (คาดว่ารวมกัน = 100) เศษสตางค์กระจายให้ผลรวมพอดี
 * เช่น splitByPercentage(100, {a:20,b:50,c:30}, ['a','b','c']) => {a:20,b:50,c:30}
 */
export function splitByPercentage(
  amount: number,
  percentages: Record<string, number>,
  participants: string[],
): Record<string, number> {
  return splitByRatioMap(amount, percentages, participants)
}

/**
 * หารเงินตามสัดส่วน/อัตราส่วน เช่น 2:5:3
 * splitByShare(100, {a:2,b:5,c:3}, ['a','b','c']) => {a:20,b:50,c:30}
 */
export function splitByShare(
  amount: number,
  shares: Record<string, number>,
  participants: string[],
): Record<string, number> {
  return splitByRatioMap(amount, shares, participants)
}

/**
 * คำนวณยอดสุทธิของสมาชิกแต่ละคน (หน่วยบาท)
 * ค่าบวก = คนอื่นติดเงินเรา (จ่ายไปมากกว่าส่วนที่ต้องหาร)
 * ค่าลบ = เราติดเงินคนอื่น
 * ผลรวมของทุกคนเป็น 0 เสมอ
 */
export function memberBalances(
  expenses: Pick<GroupExpense, 'amount' | 'paidBy' | 'participants' | 'splitType' | 'splitDetails'>[],
  memberIds: string[],
): Record<string, number> {
  const satang: Record<string, number> = {}
  for (const id of memberIds) satang[id] = 0

  for (const expense of expenses) {
    if (expense.participants.length === 0) continue
    satang[expense.paidBy] = (satang[expense.paidBy] ?? 0) + toSatang(expense.amount)

    const splitType = expense.splitType || 'equal'
    const details = expense.splitDetails || {}

    if (splitType === 'amount' || splitType === 'itemized') {
      expense.participants.forEach((memberId) => {
        const shareAmount = details[memberId] || 0
        satang[memberId] = (satang[memberId] ?? 0) - toSatang(shareAmount)
      })
    } else if (splitType === 'percentage') {
      const shares = splitByPercentage(expense.amount, details, expense.participants)
      expense.participants.forEach((memberId) => {
        satang[memberId] = (satang[memberId] ?? 0) - toSatang(shares[memberId])
      })
    } else if (splitType === 'share') {
      const shares = splitByShare(expense.amount, details, expense.participants)
      expense.participants.forEach((memberId) => {
        satang[memberId] = (satang[memberId] ?? 0) - toSatang(shares[memberId])
      })
    } else {
      // equal split
      const shares = splitEqually(expense.amount, expense.participants.length)
      expense.participants.forEach((memberId, i) => {
        satang[memberId] = (satang[memberId] ?? 0) - toSatang(shares[i])
      })
    }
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

/**
 * คำนวณยอดสุทธิของสมาชิกแต่ละคน แยกตามสกุลเงิน
 * คืนค่าเป็น Record<currency, Record<memberId, balance>>
 */
export function memberBalancesByCurrency(
  expenses: Pick<GroupExpense, 'amount' | 'paidBy' | 'participants' | 'splitType' | 'splitDetails' | 'currency'>[],
  memberIds: string[],
): Record<string, Record<string, number>> {
  const grouped: Record<string, typeof expenses> = {}
  for (const exp of expenses) {
    const cur = exp.currency || 'THB'
    if (!grouped[cur]) grouped[cur] = []
    grouped[cur].push(exp)
  }

  const result: Record<string, Record<string, number>> = {}
  for (const [cur, exps] of Object.entries(grouped)) {
    result[cur] = memberBalances(exps, memberIds)
  }
  return result
}

/**
 * คำนวณรายการโอนเคลียร์หนี้แยกตามสกุลเงิน
 * คืนค่าเป็น Record<currency, Transfer[]>
 */
export function settleByCurrency(
  balancesByCurrency: Record<string, Record<string, number>>,
): Record<string, Transfer[]> {
  const result: Record<string, Transfer[]> = {}
  for (const [cur, balances] of Object.entries(balancesByCurrency)) {
    result[cur] = settle(balances)
  }
  return result
}
