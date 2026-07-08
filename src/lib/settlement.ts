import type { GroupExpense, Transfer } from '../types'
import { fromSatang, splitEqually, toSatang } from './money'

/**
 * คำนวณยอดสุทธิของสมาชิกแต่ละคน (หน่วยบาท)
 * ค่าบวก = คนอื่นติดเงินเรา (จ่ายไปมากกว่าส่วนที่ต้องหาร)
 * ค่าลบ = เราติดเงินคนอื่น
 * ผลรวมของทุกคนเป็น 0 เสมอ
 */
export function splitByPercentage(
  amount: number,
  percentages: Record<string, number>,
  participants: string[],
): Record<string, number> {
  const totalSatangs = toSatang(amount)
  const resultSatangs: Record<string, number> = {}
  let sumSatangs = 0

  participants.forEach((uid) => {
    const pct = percentages[uid] || 0
    const shareSatangs = Math.round(totalSatangs * (pct / 100))
    resultSatangs[uid] = shareSatangs
    sumSatangs += shareSatangs
  })

  // Adjust rounding difference if the percentages sum up to exactly 100%
  const sumPct = participants.reduce((s, uid) => s + (percentages[uid] || 0), 0)
  if (Math.abs(sumPct - 100) < 0.01 && participants.length > 0) {
    const diff = totalSatangs - sumSatangs
    if (diff !== 0) {
      const lastUid = participants[participants.length - 1]
      resultSatangs[lastUid] += diff
    }
  }

  const result: Record<string, number> = {}
  for (const [uid, sat] of Object.entries(resultSatangs)) {
    result[uid] = fromSatang(sat)
  }
  return result
}

export function splitByShare(
  amount: number,
  shares: Record<string, number>,
  participants: string[],
): Record<string, number> {
  const totalSatangs = toSatang(amount)
  const totalShares = participants.reduce((s, uid) => s + (shares[uid] || 0), 0)

  const resultSatangs: Record<string, number> = {}
  let sumSatangs = 0

  if (totalShares > 0) {
    participants.forEach((uid) => {
      const sh = shares[uid] || 0
      const shareSatangs = Math.round(totalSatangs * (sh / totalShares))
      resultSatangs[uid] = shareSatangs
      sumSatangs += shareSatangs
    })

    const diff = totalSatangs - sumSatangs
    if (diff !== 0 && participants.length > 0) {
      const lastUid = participants[participants.length - 1]
      resultSatangs[lastUid] += diff
    }
  } else {
    participants.forEach((uid) => {
      resultSatangs[uid] = 0
    })
  }

  const result: Record<string, number> = {}
  for (const [uid, sat] of Object.entries(resultSatangs)) {
    result[uid] = fromSatang(sat)
  }
  return result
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

    if (splitType === 'amount') {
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
