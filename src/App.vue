<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useTransactionsStore } from './stores/transactions'
import { useGroupsStore } from './stores/groups'
import { useAccountsStore } from './stores/accounts'
import { useBudgetsStore } from './stores/budgets'
import { useCategoriesStore } from './stores/categories'
import { useProfileStore } from './stores/profile'
import { useRecurringStore } from './stores/recurring'
import { useShareStore } from './stores/share'
import { useSavingsStore } from './stores/savings'
import { fileToCompressedDataUrl } from './lib/image'
import AppNav from './components/AppNav.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const transactionsStore = useTransactionsStore()
const groupsStore = useGroupsStore()
const accountsStore = useAccountsStore()
const budgetsStore = useBudgetsStore()
const categoriesStore = useCategoriesStore()
const profileStore = useProfileStore()
const recurringStore = useRecurringStore()
const shareStore = useShareStore()
const savingsStore = useSavingsStore()

onMounted(() => {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark')
  } else if (savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'emerald')
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'emerald')
  }
  void handleSharedSlip()
})

/** ถ้าเปิดแอปมาจากการแชร์รูป (Web Share Target) ให้ดึงรูปจาก cache ของ SW */
async function handleSharedSlip() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('share-target') !== '1') return
  // ล้าง query ออกจาก URL ทันที กันเปิดซ้ำตอน refresh
  window.history.replaceState({}, '', window.location.pathname)
  try {
    const cache = await caches.open('my-money-shared')
    const res = await cache.match('/__shared-slip')
    if (!res) return
    const blob = await res.blob()
    await cache.delete('/__shared-slip')
    const file = new File([blob], 'shared-slip.jpg', { type: blob.type || 'image/jpeg' })
    const dataUrl = await fileToCompressedDataUrl(file)
    shareStore.setPendingSlip(dataUrl)
    router.push({ name: 'transactions' })
  } catch {
    // เงียบไว้ ถ้าดึงรูปไม่ได้ก็ให้ผู้ใช้เพิ่มรายการเองตามปกติ
  }
}

// login แล้วค่อยเริ่มดึงข้อมูล / logout แล้วเคลียร์ทิ้ง
watch(
  () => authStore.user,
  (user) => {
    if (user) {
      transactionsStore.subscribe(user.uid)
      groupsStore.subscribe()
      accountsStore.subscribe()
      budgetsStore.subscribe()
      categoriesStore.subscribe()
      profileStore.subscribe()
      recurringStore.subscribe()
      savingsStore.subscribe()
    } else {
      transactionsStore.stop()
      groupsStore.stop()
      accountsStore.stop()
      budgetsStore.stop()
      categoriesStore.stop()
      profileStore.stop()
      recurringStore.stop()
      savingsStore.stop()
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="min-h-dvh bg-base-200">
    <template v-if="route.name === 'login' || !authStore.ready">
      <router-view />
    </template>
    <template v-else>
      <AppNav />
      <main class="mx-auto max-w-3xl px-4 pt-4 pb-24">
        <router-view />
      </main>
    </template>
  </div>
</template>
