<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

async function logout() {
  await authStore.signOut()
  router.push({ name: 'login' })
}
</script>

<template>
  <header class="navbar bg-base-100 shadow-sm sticky top-0 z-30">
    <div class="mx-auto flex w-full max-w-3xl items-center">
      <router-link :to="{ name: 'dashboard' }" class="text-lg font-bold text-primary">
        💸 My Money
      </router-link>
      <div class="ml-auto flex items-center gap-2">
        <span class="hidden text-sm opacity-70 sm:inline">{{ authStore.displayName }}</span>
        <button class="btn btn-ghost btn-sm" @click="logout">ออกจากระบบ</button>
      </div>
    </div>
  </header>

  <nav class="dock dock-sm z-30 bg-base-100 shadow">
    <router-link :to="{ name: 'dashboard' }" active-class="dock-active">
      <span class="text-xl">📊</span>
      <span class="dock-label">ภาพรวม</span>
    </router-link>
    <router-link :to="{ name: 'transactions' }" active-class="dock-active">
      <span class="text-xl">🧾</span>
      <span class="dock-label">รายการ</span>
    </router-link>
    <router-link
      :to="{ name: 'groups' }"
      :class="{ 'dock-active': $route.path.startsWith('/groups') }"
    >
      <span class="text-xl">👥</span>
      <span class="dock-label">หารกัน</span>
    </router-link>
  </nav>
</template>
