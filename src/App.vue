<script setup lang="ts">
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useTransactionsStore } from './stores/transactions'
import { useGroupsStore } from './stores/groups'
import AppNav from './components/AppNav.vue'

const route = useRoute()
const authStore = useAuthStore()
const transactionsStore = useTransactionsStore()
const groupsStore = useGroupsStore()

// login แล้วค่อยเริ่มดึงข้อมูล / logout แล้วเคลียร์ทิ้ง
watch(
  () => authStore.user,
  (user) => {
    if (user) {
      transactionsStore.subscribe(user.uid)
      groupsStore.subscribe()
    } else {
      transactionsStore.stop()
      groupsStore.stop()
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
