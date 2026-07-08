import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  addDoc,
  collection,
  deleteField,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { EntryType, Transaction } from '../types'

export interface NewTransaction {
  type: EntryType
  amount: number
  category: string
  note: string
  date: string
  time?: string
  imageData?: string
  accountId?: string
  toAccountId?: string
  tags?: string[]
}

export const useTransactionsStore = defineStore('transactions', () => {
  const items = ref<Transaction[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'transactions')
  }

  /** เริ่มฟังข้อมูลธุรกรรมของ user แบบ realtime */
  function subscribe(uid: string) {
    if (uid === currentUid) return
    stop()
    currentUid = uid
    loading.value = true
    // เรียงด้วย field เดียวพอ (ใช้ single-field index อัตโนมัติ ไม่ต้องสร้าง
    // composite index เอง) ส่วนการเรียงตามวันที่ทำฝั่ง client ใน groupByDate
    const q = query(collectionRef(uid), orderBy('createdAt', 'desc'))
    unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        items.value = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as Transaction,
        )
        loading.value = false
      },
      (err) => {
        error.value = err.message
        loading.value = false
      },
    )
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    currentUid = ''
    items.value = []
  }

  function cleanUndefined(obj: any) {
    const clean: any = {}
    Object.keys(obj).forEach((key) => {
      if (obj[key] !== undefined) {
        clean[key] = obj[key]
      }
    })
    return clean
  }

  async function add(tx: NewTransaction) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    // Firestore ไม่รับค่า undefined เลยตัด field ที่ไม่มีค่าทิ้ง
    const { imageData, time, tags, ...rest } = tx
    const cleanedRest = cleanUndefined(rest)
    await addDoc(collectionRef(currentUid), {
      ...cleanedRest,
      ...(time ? { time } : {}),
      ...(imageData ? { imageData } : {}),
      ...(tags && tags.length > 0 ? { tags } : {}),
      createdAt: Date.now(),
    })
  }

  async function remove(id: string) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    await deleteDoc(doc(db, 'users', currentUid, 'transactions', id))
  }

  /**
   * ย้ายรายการทั้งหมดของบัญชี fromId ไปบัญชี toId (ใช้ตอนลบบัญชี)
   * นับรวมรายการที่ไม่ได้ระบุ accountId ด้วย ถ้า fromId เป็นบัญชีเริ่มต้น
   * (firstAccountId) เพราะรายการเหล่านั้นถูกผูกกับบัญชีแรกโดยปริยาย
   * คืนจำนวนรายการที่ย้าย
   */
  async function reassignAccount(
    fromId: string,
    toId: string,
    firstAccountId: string,
  ): Promise<number> {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    if (fromId === toId) return 0
    const affected = items.value.filter(
      (t) => (t.accountId || firstAccountId) === fromId,
    )
    if (affected.length === 0) return 0
    // แบ่งเป็นชุดละ 450 กัน batch เกินลิมิต 500 ของ Firestore
    for (let i = 0; i < affected.length; i += 450) {
      const batch = writeBatch(db)
      for (const t of affected.slice(i, i + 450)) {
        batch.update(doc(db, 'users', currentUid, 'transactions', t.id), {
          accountId: toId,
        })
      }
      await batch.commit()
    }
    return affected.length
  }

  /** นับจำนวนรายการที่ผูกกับบัญชี (รวมที่ไม่ระบุ accountId ถ้าเป็นบัญชีเริ่มต้น) */
  function countForAccount(accountId: string, firstAccountId: string): number {
    return items.value.filter((t) => (t.accountId || firstAccountId) === accountId)
      .length
  }

  async function update(id: string, tx: Partial<NewTransaction>) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const { accountId, toAccountId, imageData, time, tags, ...rest } = tx
    const cleanedRest = cleanUndefined(rest)
    const updateData: Record<string, any> = { ...cleanedRest }

    updateData.accountId = accountId ? accountId : deleteField()
    // toAccountId มีเฉพาะ transfer — ถ้าไม่มีให้ลบทิ้ง (กันค้างตอนแก้จาก transfer เป็นอย่างอื่น)
    updateData.toAccountId = toAccountId ? toAccountId : deleteField()
    updateData.time = time ? time : deleteField()
    updateData.imageData = imageData ? imageData : deleteField()
    updateData.tags = tags && tags.length > 0 ? tags : deleteField()

    await updateDoc(doc(db, 'users', currentUid, 'transactions', id), updateData)
  }

  return {
    items,
    loading,
    error,
    subscribe,
    stop,
    add,
    remove,
    update,
    reassignAccount,
    countForAccount,
  }
})
