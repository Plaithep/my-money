import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { useAuthStore } from './auth'

export interface Budget {
  id: string // categoryId หรือ 'total'
  amount: number
  createdAt: number
}

export const useBudgetsStore = defineStore('budgets', () => {
  const authStore = useAuthStore()

  const budgets = ref<Budget[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'budgets')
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
        budgets.value = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }) as Budget)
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
    budgets.value = []
  }

  async function setBudget(categoryId: string, amount: number) {
    const user = authStore.user
    if (!user) return
    const docRef = doc(db, 'users', user.uid, 'budgets', categoryId)
    await setDoc(docRef, {
      amount,
      createdAt: Date.now(),
    })
  }

  async function deleteBudget(categoryId: string) {
    const user = authStore.user
    if (!user) return
    const docRef = doc(db, 'users', user.uid, 'budgets', categoryId)
    await deleteDoc(docRef)
  }

  return {
    budgets,
    loading,
    error,
    subscribe,
    stop,
    setBudget,
    deleteBudget,
  }
})
