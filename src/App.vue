<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useTransactionsStore } from './stores/transactions'
import { useGroupsStore } from './stores/groups'
import { useAccountsStore } from './stores/accounts'
import { useBudgetsStore } from './stores/budgets'
import { useCategoriesStore } from './stores/categories'
import AppNav from './components/AppNav.vue'

const route = useRoute()
const authStore = useAuthStore()
const transactionsStore = useTransactionsStore()
const groupsStore = useGroupsStore()
const accountsStore = useAccountsStore()
const budgetsStore = useBudgetsStore()
const categoriesStore = useCategoriesStore()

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
})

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
    } else {
      transactionsStore.stop()
      groupsStore.stop()
      accountsStore.stop()
      budgetsStore.stop()
      categoriesStore.stop()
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
