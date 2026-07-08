import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { useAuthStore } from './auth'

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  targetDate?: string
  createdAt: number
}

export const useSavingsStore = defineStore('savings', () => {
  const authStore = useAuthStore()

  const goals = ref<SavingsGoal[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'savings')
  }

  function subscribe() {
    const user = authStore.user
    if (!user) return
    if (user.uid === currentUid) return
    stop()
    currentUid = user.uid
    loading.value = true

    unsubscribe = onSnapshot(
      collectionRef(user.uid),
      (snapshot) => {
        goals.value = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
          }) as SavingsGoal)
          .sort((a, b) => b.createdAt - a.createdAt)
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
    goals.value = []
  }

  async function addGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt'>) {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    await addDoc(collectionRef(user.uid), {
      ...goal,
      createdAt: Date.now(),
    })
  }

  async function updateGoal(id: string, goal: Partial<Omit<SavingsGoal, 'id' | 'createdAt'>>) {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    const docRef = doc(db, 'users', user.uid, 'savings', id)
    await updateDoc(docRef, goal)
  }

  async function deleteGoal(id: string) {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    const docRef = doc(db, 'users', user.uid, 'savings', id)
    await deleteDoc(docRef)
  }

  async function addFunds(id: string, amount: number) {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    const target = goals.value.find((g) => g.id === id)
    if (!target) throw new Error('ไม่พบเป้าหมายการออมเงิน')
    const docRef = doc(db, 'users', user.uid, 'savings', id)
    const newAmount = Math.max(0, Number((target.currentAmount + amount).toFixed(2)))
    await updateDoc(docRef, { currentAmount: newAmount })
  }

  return {
    goals,
    loading,
    error,
    subscribe,
    stop,
    addGoal,
    updateGoal,
    deleteGoal,
    addFunds,
  }
})
