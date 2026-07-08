import { defineStore } from 'pinia'
import { ref } from 'vue'
import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuthStore } from './auth'
import type { UserProfile } from '../types'

/** โปรไฟล์ส่วนตัว เก็บที่ users/{uid}/meta/profile */
export const useProfileStore = defineStore('profile', () => {
  const authStore = useAuthStore()

  const profile = ref<UserProfile>({})
  const loading = ref(false)
  const error = ref('')

  let unsubscribe: Unsubscribe | null = null
  let currentUid = ''

  function profileRef(uid: string) {
    return doc(db, 'users', uid, 'meta', 'profile')
  }

  function subscribe() {
    const user = authStore.user
    if (!user || user.uid === currentUid) return
    stop()
    currentUid = user.uid
    loading.value = true
    unsubscribe = onSnapshot(
      profileRef(user.uid),
      (snap) => {
        profile.value = (snap.data() as UserProfile) ?? {}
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
    profile.value = {}
  }

  async function setPromptPayId(promptPayId: string) {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    await setDoc(
      profileRef(user.uid),
      { promptPayId: promptPayId.trim() },
      { merge: true },
    )
  }

  return { profile, loading, error, subscribe, stop, setPromptPayId }
})
