import type { Transaction, TransactionType } from '../types'

export interface TransactionFilter {
  /** 'all' | TransactionType | 'transfer' */
  type?: 'all' | TransactionType | 'transfer'
  category?: string // 'all' หรือ category id
  accountId?: string // 'all' หรือ account id (นับ toAccountId ของ transfer ด้วย)
  /** ช่วงวันที่ 'YYYY-MM-DD' (รวมปลายทั้งสอง) */
  from?: string
  to?: string
  minAmount?: number | null
  maxAmount?: number | null
  /** ค้นใน note (case-insensitive) */
  search?: string
  /** ครองตามแท็ก */
  tag?: string
}

/**
 * กรองรายการธุรกรรมตามเงื่อนไข — ฟังก์ชัน pure ใช้ทั้งหน้า list และตอน export
 * เงื่อนไขที่ไม่ได้ระบุ (undefined/'all'/ค่าว่าง) จะถูกข้าม
 */
export function filterTransactions(
  items: Transaction[],
  filter: TransactionFilter,
): Transaction[] {
  const search = filter.search?.trim().toLowerCase() ?? ''

  return items.filter((tx) => {
    if (filter.type && filter.type !== 'all' && tx.type !== filter.type) return false

    if (filter.category && filter.category !== 'all' && tx.category !== filter.category) {
      return false
    }

    if (filter.accountId && filter.accountId !== 'all') {
      const touchesAccount =
        tx.accountId === filter.accountId || tx.toAccountId === filter.accountId
      if (!touchesAccount) return false
    }

    if (filter.from && tx.date < filter.from) return false
    if (filter.to && tx.date > filter.to) return false

    if (filter.minAmount != null && tx.amount < filter.minAmount) return false
    if (filter.maxAmount != null && tx.amount > filter.maxAmount) return false

    if (search && !tx.note?.toLowerCase().includes(search)) return false

    if (filter.tag && filter.tag !== 'all') {
      if (!tx.tags || !tx.tags.includes(filter.tag)) return false
    }

    return true
  })
}
