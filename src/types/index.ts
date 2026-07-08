export type TransactionType = 'income' | 'expense'
/** ประเภทของรายการ รวม transfer (โอนระหว่างกระเป๋า) ที่ไม่ใช่รายรับ/รายจ่าย */
export type EntryType = TransactionType | 'transfer'

export interface Transaction {
  id: string
  type: EntryType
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
  /** กระเป๋าต้นทาง (สำหรับ transfer คือกระเป๋าที่เงินออก) */
  accountId?: string
  /** กระเป๋าปลายทาง (ใช้เฉพาะ type = 'transfer') */
  toAccountId?: string
  /** แท็กระบุเพิ่มเติมของรายการ */
  tags?: string[]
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
  /** PromptPay ID (เบอร์/บัตรปชช/e-wallet) สำหรับสร้าง QR รับเงินคืนหนี้ */
  promptPayId?: string
}

/** โปรไฟล์ส่วนตัวของผู้ใช้ (users/{uid}/meta/profile) */
export interface UserProfile {
  promptPayId?: string
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

/** เทมเพลตรายการประจำ (users/{uid}/recurring/{id}) */
export interface RecurringRule {
  id: string
  type: TransactionType
  amount: number
  category: string
  note: string
  accountId?: string
  frequency: RecurringFrequency
  interval: number
  /** วันครบกำหนดครั้งถัดไป 'YYYY-MM-DD' */
  nextRun: string
  /** วันสิ้นสุด (ไม่บังคับ) */
  endDate?: string
  createdAt: number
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

export interface GroupExpenseItem {
  name: string
  price: number
  categoryId: string
  participants: string[]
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
  splitType?: 'equal' | 'amount' | 'percentage' | 'share' | 'itemized'
  splitDetails?: Record<string, number>
  isSettlement?: boolean
  imageData?: string
  items?: GroupExpenseItem[]
  currency?: string
}

/** รายการโอนเพื่อเคลียร์หนี้: from จ่ายให้ to จำนวน amount บาท */
export interface Transfer {
  from: string
  to: string
  amount: number
}
