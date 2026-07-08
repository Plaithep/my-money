import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  orderBy,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { fromSatang, toSatang } from '../lib/money'
import { useAuthStore } from './auth'
import { useTransactionsStore } from './transactions'

export interface Account {
  id: string
  name: string
  type: 'cash' | 'bank' | 'credit' | 'other'
  initialBalance: number
  createdAt: number
}

export const useAccountsStore = defineStore('accounts', () => {
  const authStore = useAuthStore()
  const transactionsStore = useTransactionsStore()

  const accounts = ref<Account[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''
  let creatingDefaultAccount = false

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'accounts')
  }

  function subscribe() {
    const user = authStore.user
    if (!user) return
    if (user.uid === currentUid) return
    stop()
    currentUid = user.uid
    loading.value = true

    const q = query(collectionRef(user.uid), orderBy('createdAt', 'asc'))
    unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        accounts.value = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }) as Account)
        loading.value = false
        
        // ถ้าผู้ใช้ยังไม่มีบัญชีเลย ให้สร้างบัญชีเริ่มต้นให้โดยอัตโนมัติ
        if (accounts.value.length === 0 && !loading.value && !creatingDefaultAccount) {
          createDefaultAccount(user.uid)
        }
      },
      (err) => {
        error.value = err.message
        loading.value = false
      },
    )
  }

  async function createDefaultAccount(uid: string) {
    creatingDefaultAccount = true
    try {
      await setDoc(doc(db, 'users', uid, 'accounts', 'default-cash'), {
        name: 'กระเป๋าเงินหลัก (Cash)',
        type: 'cash',
        initialBalance: 0,
        createdAt: Date.now(),
      })
    } catch (err: any) {
      console.error('Failed to create default account:', err)
    } finally {
      creatingDefaultAccount = false
    }
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    currentUid = ''
    creatingDefaultAccount = false
    accounts.value = []
  }

  async function addAccount(name: string, type: Account['type'], initialBalance: number) {
    const user = authStore.user
    if (!user) return
    await addDoc(collectionRef(user.uid), {
      name,
      type,
      initialBalance,
      createdAt: Date.now(),
    })
  }

  async function updateAccount(id: string, name: string, type: Account['type'], initialBalance: number) {
    const user = authStore.user
    if (!user) return
    await updateDoc(doc(db, 'users', user.uid, 'accounts', id), {
      name,
      type,
      initialBalance,
    })
  }

  async function deleteAccount(id: string) {
    const user = authStore.user
    if (!user) return
    await deleteDoc(doc(db, 'users', user.uid, 'accounts', id))
  }

  // คำนวณยอดคงเหลือของแต่ละบัญชีแบบไดนามิกจากรายการธุรกรรม
  // คำนวณเป็นสตางค์ (integer) ทั้งหมดเพื่อเลี่ยง floating point error
  const accountBalances = computed(() => {
    const satang: Record<string, number> = {}

    // ตั้งค่าตามยอดเงินเริ่มต้น
    accounts.value.forEach((acc) => {
      satang[acc.id] = toSatang(acc.initialBalance)
    })

    // คำนวณบวก/ลบ จากธุรกรรมส่วนตัว
    const firstId = accounts.value[0]?.id ?? ''
    transactionsStore.items.forEach((tx) => {
      const delta = toSatang(tx.amount)
      const accId = tx.accountId || firstId
      if (tx.type === 'transfer') {
        // โอนระหว่างกระเป๋า: เงินออกจากต้นทาง เข้าปลายทาง
        if (accId) satang[accId] = (satang[accId] || 0) - delta
        if (tx.toAccountId) {
          satang[tx.toAccountId] = (satang[tx.toAccountId] || 0) + delta
        }
        return
      }
      if (!accId) return
      if (tx.type === 'income') {
        satang[accId] = (satang[accId] || 0) + delta
      } else if (tx.type === 'expense') {
        satang[accId] = (satang[accId] || 0) - delta
      }
    })

    const balances: Record<string, number> = {}
    for (const [id, value] of Object.entries(satang)) balances[id] = fromSatang(value)
    return balances
  })

  return {
    accounts,
    loading,
    error,
    subscribe,
    stop,
    addAccount,
    updateAccount,
    deleteAccount,
    accountBalances,
  }
})
