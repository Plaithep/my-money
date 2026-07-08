import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const ready = ref(false)

  let resolveReady: () => void
  const readyPromise = new Promise<void>((resolve) => {
    resolveReady = resolve
  })

  onAuthStateChanged(auth, (u) => {
    user.value = u
    if (!ready.value) {
      ready.value = true
      resolveReady()
    }
  })

  /** รอให้ Firebase เช็คสถานะ login ครั้งแรกเสร็จ (ใช้ใน router guard) */
  function waitForReady(): Promise<void> {
    return readyPromise
  }

  const isLoggedIn = computed(() => user.value !== null)
  const displayName = computed(
    () => user.value?.displayName || user.value?.email || 'ผู้ใช้',
  )

  async function signInWithGoogle() {
    await signInWithPopup(auth, googleProvider)
  }

  async function signInWithEmail(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email, password)
  }

  async function registerWithEmail(name: string, email: string, password: string) {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() })
  }

  async function signOut() {
    await firebaseSignOut(auth)
  }

  return {
    user,
    ready,
    isLoggedIn,
    displayName,
    waitForReady,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    signOut,
  }
})
