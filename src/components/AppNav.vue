<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import {
  LayoutDashboard,
  ReceiptText,
  Users,
  Settings,
  Sparkles
} from 'lucide-vue-next'

const { t } = useI18n()
</script>

<template>
  <header class="navbar bg-base-100 shadow-sm sticky top-0 z-30 font-sans px-4">
    <div class="mx-auto flex w-full max-w-3xl items-center justify-between">
      <router-link :to="{ name: 'dashboard' }" class="text-base font-bold text-primary flex items-center gap-1.5">
        <span>💸</span>
        <span>My Money</span>
      </router-link>
    </div>
  </header>

  <nav class="dock dock-sm z-30 bg-base-100 shadow font-sans">
    <router-link :to="{ name: 'dashboard' }" active-class="dock-active">
      <LayoutDashboard class="w-5 h-5" />
      <span class="dock-label">{{ t('nav.overview') }}</span>
    </router-link>
    <router-link :to="{ name: 'transactions' }" active-class="dock-active">
      <ReceiptText class="w-5 h-5" />
      <span class="dock-label">{{ t('nav.transactions') }}</span>
    </router-link>
    <router-link
      :to="{ name: 'groups' }"
      :class="{ 'dock-active': $route.path.startsWith('/groups') }"
    >
      <Users class="w-5 h-5" />
      <span class="dock-label">{{ t('nav.groups') }}</span>
    </router-link>
    <router-link :to="{ name: 'ai-advisor' }" active-class="dock-active">
      <Sparkles class="w-5 h-5" />
      <span class="dock-label">{{ t('nav.aiAdvisor') || 'ผู้ช่วย AI' }}</span>
    </router-link>
    <router-link :to="{ name: 'settings' }" active-class="dock-active">
      <Settings class="w-5 h-5" />
      <span class="dock-label">{{ t('nav.settings') }}</span>
    </router-link>
  </nav>
</template>
