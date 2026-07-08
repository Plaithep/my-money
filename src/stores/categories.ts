import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_CATEGORIES, categoryById as fallbackCategoryById } from '../lib/categories'
import { useAuthStore } from './auth'
import type { Category, TransactionType } from '../types'

export const useCategoriesStore = defineStore('categories', () => {
  const authStore = useAuthStore()

  const categories = ref<Category[]>([])
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''
  let seedingDefaults = false

  function collectionRef(uid: string) {
    return collection(db, 'users', uid, 'categories')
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
      async (snapshot) => {
        categories.value = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Category)
          .sort((a, b) => {
            if (a.type !== b.type) return a.type === 'expense' ? -1 : 1
            return (a.createdAt ?? 0) - (b.createdAt ?? 0)
          })
        loading.value = false
        if (categories.value.length === 0 && !seedingDefaults) {
          await seedDefaultCategories(user.uid)
        }
      },
      (err) => {
        error.value = err.message
        loading.value = false
      },
    )
  }

  async function seedDefaultCategories(uid: string) {
    seedingDefaults = true
    try {
      await Promise.all(
        DEFAULT_CATEGORIES.map((category, index) =>
          setDoc(doc(db, 'users', uid, 'categories', category.id), {
            label: category.label,
            icon: category.icon,
            type: category.type,
            isDefault: true,
            createdAt: index,
          }),
        ),
      )
    } finally {
      seedingDefaults = false
    }
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    currentUid = ''
    seedingDefaults = false
    categories.value = []
  }

  async function addCategory(input: {
    label: string
    icon: string
    type: TransactionType
  }) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const ref = await addDoc(collectionRef(currentUid), {
      label: input.label.trim(),
      icon: input.icon,
      type: input.type,
      isDefault: false,
      createdAt: Date.now(),
    })
    return ref.id
  }

  async function updateCategory(
    id: string,
    input: { label: string; icon: string; type: TransactionType },
  ) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const existing = categories.value.find((category) => category.id === id)
    if (existing?.isDefault) {
      throw new Error('ยังไม่รองรับการแก้ไขหมวดหมู่เริ่มต้น')
    }
    await updateDoc(doc(db, 'users', currentUid, 'categories', id), {
      label: input.label.trim(),
      icon: input.icon,
      type: input.type,
    })
  }

  async function deleteCategory(id: string) {
    if (!currentUid) throw new Error('ยังไม่ได้ login')
    const existing = categories.value.find((category) => category.id === id)
    if (existing?.isDefault) {
      throw new Error('ไม่สามารถลบหมวดหมู่เริ่มต้นได้')
    }
    await deleteDoc(doc(db, 'users', currentUid, 'categories', id))
  }

  const expenseCategories = computed(() =>
    categories.value.filter((category) => category.type === 'expense'),
  )
  const incomeCategories = computed(() =>
    categories.value.filter((category) => category.type === 'income'),
  )

  function categoriesOfType(type: TransactionType): Category[] {
    return type === 'expense' ? expenseCategories.value : incomeCategories.value
  }

  function findCategoryById(id: string): Category {
    return categories.value.find((category) => category.id === id) ?? fallbackCategoryById(id)
  }

  return {
    categories,
    expenseCategories,
    incomeCategories,
    loading,
    error,
    subscribe,
    stop,
    addCategory,
    updateCategory,
    deleteCategory,
    categoriesOfType,
    findCategoryById,
  }
})
