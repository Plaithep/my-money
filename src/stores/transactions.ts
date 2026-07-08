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
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { Transaction, TransactionType } from '../types'

export interface NewTransaction {
  type: TransactionType
  amount: number
  category: string
  note: string
  date: string
  time?: string
  imageData?: string
  accountId?: string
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
    const { imageData, time, ...rest } = tx
    const cleanedRest = cleanUndefined(rest)
    await addDoc(collectionRef(currentUid), {
      ...cleanedRest,
      ...(time ? { time } : {}),
      ...(imageData ? { imageData } : {}),
      createdAt: Date.now(),
    })
  }

  async function remove(id: string) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    await deleteDoc(doc(db, 'users', currentUid, 'transactions', id))
  }

  async function update(id: string, tx: Partial<NewTransaction>) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const { accountId, imageData, time, ...rest } = tx
    const cleanedRest = cleanUndefined(rest)
    const updateData: Record<string, any> = { ...cleanedRest }

    updateData.accountId = accountId ? accountId : deleteField()
    updateData.time = time ? time : deleteField()
    updateData.imageData = imageData ? imageData : deleteField()

    await updateDoc(doc(db, 'users', currentUid, 'transactions', id), updateData)
  }

  return { items, loading, error, subscribe, stop, add, remove, update }
})
