import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { todayStr } from '../lib/dates'
import { dueOccurrences } from '../lib/recurring'
import { useAuthStore } from './auth'
import { useTransactionsStore } from './transactions'
import type { RecurringRule } from '../types'

export type NewRecurringRule = Omit<RecurringRule, 'id' | 'createdAt'>

export const useRecurringStore = defineStore('recurring', () => {
  const authStore = useAuthStore()

  const rules = ref<RecurringRule[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''
  let processedThisSession = false

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'recurring')
  }

  function subscribe() {
    const user = authStore.user
    if (!user || user.uid === currentUid) return
    stop()
    currentUid = user.uid
    loading.value = true
    const q = query(collectionRef(user.uid), orderBy('createdAt', 'asc'))
    unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        rules.value = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as RecurringRule)
        loading.value = false
        // ประมวลผลรายการที่ครบกำหนดครั้งเดียวต่อ session หลังโหลดเสร็จ
        if (!processedThisSession) {
          processedThisSession = true
          void processDue()
        }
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
    processedThisSession = false
    rules.value = []
  }

  async function addRule(rule: NewRecurringRule) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const clean = stripUndefined({ ...rule, createdAt: Date.now() })
    await addDoc(collectionRef(currentUid), clean)
  }

  async function updateRule(id: string, rule: Partial<NewRecurringRule>) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    await updateDoc(doc(db, 'users', currentUid, 'recurring', id), stripUndefined(rule))
  }

  async function deleteRule(id: string) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    await deleteDoc(doc(db, 'users', currentUid, 'recurring', id))
  }

  /**
   * สร้างธุรกรรมจากรายการประจำที่ถึงกำหนด (รวมย้อนหลังถ้าไม่ได้เปิดแอปนาน)
   * แล้วเลื่อน nextRun ไปรอบถัดไป
   */
  async function processDue() {
    if (!currentUid) return
    const transactionsStore = useTransactionsStore()
    const today = todayStr()

    for (const rule of rules.value) {
      const { dueDates, nextRun } = dueOccurrences(
        { frequency: rule.frequency, interval: rule.interval, nextRun: rule.nextRun, endDate: rule.endDate },
        today,
      )
      if (dueDates.length === 0) continue

      for (const date of dueDates) {
        await transactionsStore.add({
          type: rule.type,
          amount: rule.amount,
          category: rule.category,
          note: rule.note,
          date,
          ...(rule.accountId ? { accountId: rule.accountId } : {}),
        })
      }
      await updateRule(rule.id, { nextRun })
    }
  }

  return { rules, loading, error, subscribe, stop, addRule, updateRule, deleteRule, processDue }
})

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v
  }
  return clean as T
}
