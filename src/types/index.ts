export type TransactionType = 'income' | 'expense'

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  category: string
  note: string
  /** วันที่รูปแบบ YYYY-MM-DD */
  date: string
  /** เวลารูปแบบ HH:mm (ไม่บังคับ) */
  time?: string
  createdAt: number
  /** รูปสลิป/ใบเสร็จ เก็บเป็น JPEG data URL ขนาดย่อแล้ว */
  imageData?: string
  accountId?: string
}

export interface Category {
  id: string
  label: string
  icon: string
  type: TransactionType
  isDefault?: boolean
  createdAt?: number
}

export interface GroupMemberInfo {
  name: string
  email: string
}

export interface Group {
  id: string
  name: string
  ownerUid: string
  /** uid ของสมาชิกที่ตอบรับแล้ว (ใช้ query + เช็คสิทธิ์ใน rules) */
  memberUids: string[]
  /** ข้อมูลแสดงผลของสมาชิก key = uid */
  members: Record<string, GroupMemberInfo>
  /** email (lowercase) ที่ถูกเชิญและยังไม่ตอบรับ */
  invites: string[]
  createdAt: number
}

export interface GroupExpense {
  id: string
  description: string
  amount: number
  /** uid ของคนที่จ่ายไปก่อน */
  paidBy: string
  /** uid ของคนที่ร่วมหารรายการนี้ */
  participants: string[]
  /** วันที่รูปแบบ YYYY-MM-DD */
  date: string
  createdAt: number
  category?: string
  splitType?: 'equal' | 'amount' | 'percentage' | 'share'
  splitDetails?: Record<string, number>
  isSettlement?: boolean
  imageData?: string
}

/** รายการโอนเพื่อเคลียร์หนี้: from จ่ายให้ to จำนวน amount บาท */
export interface Transfer {
  from: string
  to: string
  amount: number
}
