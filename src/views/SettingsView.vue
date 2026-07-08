<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useI18n } from 'vue-i18n'
import {
  Languages,
  Moon,
  Sun,
  LogOut,
  Info
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const { locale, t } = useI18n()

const isDark = ref(false)

onMounted(() => {
  const currentTheme = document.documentElement.getAttribute('data-theme') || localStorage.getItem('theme')
  isDark.value = currentTheme === 'dark'
})

function selectTheme(theme: 'light' | 'dark') {
  isDark.value = theme === 'dark'
  localStorage.setItem('theme', theme)
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'emerald')
}

function selectLanguage(lang: 'th' | 'en') {
  locale.value = lang
  localStorage.setItem('locale', lang)
}

async function logout() {
  if (confirm(t('settings.logout_confirm'))) {
    await authStore.signOut()
    router.push({ name: 'login' })
  }
}

// User Initials for Avatar
const userInitials = computed(() => {
  const name = authStore.displayName || ''
  if (!name) return 'U'
  return name.trim().slice(0, 2).toUpperCase()
})
</script>

<template>
  <div class="flex flex-col gap-4 font-sans max-w-md mx-auto">
    <!-- Header -->
    <div class="flex items-center justify-between px-1">
      <h2 class="text-xl font-bold text-base-content">{{ t('settings.title') }}</h2>
    </div>

    <!-- Profile Card -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 flex flex-row items-center gap-4">
        <div class="avatar placeholder">
          <div class="bg-primary text-primary-content w-14 rounded-full font-bold text-lg">
            <span>{{ userInitials }}</span>
          </div>
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="font-bold text-base truncate text-base-content">{{ authStore.displayName || 'User' }}</h3>
          <p class="text-xs opacity-60 truncate">{{ authStore.user?.email || '' }}</p>
        </div>
      </div>
    </div>

    <!-- Theme Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Sun class="w-4 h-4" />
          {{ t('settings.theme_section') }}
        </h3>
        <div class="grid grid-cols-2 gap-2">
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="!isDark ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectTheme('light')"
          >
            <Sun class="w-4 h-4" />
            {{ t('settings.theme_light') }}
          </button>
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="isDark ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectTheme('dark')"
          >
            <Moon class="w-4 h-4" />
            {{ t('settings.theme_dark') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Language Section -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-3">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Languages class="w-4 h-4" />
          {{ t('settings.language_section') }}
        </h3>
        <div class="grid grid-cols-2 gap-2">
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="locale === 'th' ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectLanguage('th')"
          >
            🇹🇭 ไทย (TH)
          </button>
          <button
            class="btn btn-sm btn-outline font-sans flex items-center gap-1.5 justify-center"
            :class="locale === 'en' ? 'btn-primary bg-primary/5' : 'btn-ghost border-base-300'"
            @click="selectLanguage('en')"
          >
            🇺🇸 English (EN)
          </button>
        </div>
      </div>
    </div>

    <!-- App Info Card -->
    <div class="card bg-base-100 shadow-sm border border-base-200">
      <div class="card-body p-4 gap-2">
        <h3 class="text-xs font-semibold uppercase opacity-60 flex items-center gap-2">
          <Info class="w-4 h-4" />
          {{ t('settings.app_info') }}
        </h3>
        <div class="flex justify-between items-center text-sm py-1 border-b border-base-100">
          <span class="opacity-70">{{ t('settings.app_info') }}</span>
          <span class="font-semibold text-primary">My Money App</span>
        </div>
        <div class="flex justify-between items-center text-sm py-1">
          <span class="opacity-70">{{ t('settings.app_version') }}</span>
          <span class="font-mono opacity-80">v1.1.0</span>
        </div>
      </div>
    </div>

    <!-- Actions -->
    <div class="mt-2">
      <button
        class="btn btn-error btn-outline w-full flex items-center gap-2 justify-center font-sans shadow-sm"
        @click="logout"
      >
        <LogOut class="w-4 h-4" />
        {{ t('settings.logout_btn') }}
      </button>
    </div>
  </div>
</template>
