<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const { t } = useI18n()

const mode = ref<'login' | 'register'>('login')
const name = ref('')
const email = ref('')
const password = ref('')
const busy = ref(false)
const errorMsg = ref('')

const ERROR_KEYS: Record<string, string> = {
  'auth/invalid-credential': 'login.errors.invalid_credential',
  'auth/user-not-found': 'login.errors.user_not_found',
  'auth/wrong-password': 'login.errors.wrong_password',
  'auth/email-already-in-use': 'login.errors.email_already_in_use',
  'auth/weak-password': 'login.errors.weak_password',
  'auth/invalid-email': 'login.errors.invalid_email',
  'auth/popup-closed-by-user': 'login.errors.popup_closed',
}

function toErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  return t(ERROR_KEYS[code] ?? 'login.errors.generic')
}

function goNext() {
  const redirect = route.query.redirect
  router.push(typeof redirect === 'string' ? redirect : { name: 'dashboard' })
}

async function submit() {
  errorMsg.value = ''
  busy.value = true
  try {
    if (mode.value === 'login') {
      await authStore.signInWithEmail(email.value, password.value)
    } else {
      await authStore.registerWithEmail(name.value, email.value, password.value)
    }
    goNext()
  } catch (err) {
    errorMsg.value = toErrorMessage(err)
  } finally {
    busy.value = false
  }
}

async function google() {
  errorMsg.value = ''
  busy.value = true
  try {
    await authStore.signInWithGoogle()
    goNext()
  } catch (err) {
    errorMsg.value = toErrorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex min-h-dvh items-center justify-center bg-base-200 p-4 font-sans">
    <div class="card w-full max-w-sm bg-base-100 shadow-xl">
      <div class="card-body">
        <h1 class="mb-2 text-center text-2xl font-bold text-primary">{{ $t('login.title') }}</h1>
        <p class="mb-4 text-center text-sm opacity-70">
          {{ $t('login.desc') }}
        </p>

        <form class="flex flex-col gap-3" @submit.prevent="submit">
          <input
            v-if="mode === 'register'"
            v-model="name"
            type="text"
            :placeholder="$t('login.name')"
            class="input input-bordered w-full"
          />
          <input
            v-model="email"
            type="email"
            required
            :placeholder="$t('login.email')"
            class="input input-bordered w-full"
          />
          <input
            v-model="password"
            type="password"
            required
            minlength="6"
            :placeholder="$t('login.password')"
            class="input input-bordered w-full"
          />

          <p v-if="errorMsg" class="text-sm text-error">{{ errorMsg }}</p>

          <button type="submit" class="btn btn-primary w-full" :disabled="busy">
            <span v-if="busy" class="loading loading-spinner loading-sm"></span>
            {{ mode === 'login' ? $t('login.login') : $t('login.register') }}
          </button>
        </form>

        <div class="divider text-xs">{{ $t('login.google').includes('Google') ? 'OR' : 'หรือ' }}</div>

        <button class="btn btn-outline w-full" :disabled="busy" @click="google">
          <svg class="h-4 w-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z" />
          </svg>
          {{ $t('login.google') }}
        </button>

        <button
          class="btn btn-link btn-sm mt-2 no-underline text-xs"
          @click="mode = mode === 'login' ? 'register' : 'login'; errorMsg = ''"
        >
          {{ mode === 'login' ? $t('login.switch_to_register') : $t('login.switch_to_login') }}
        </button>
      </div>
    </div>
  </div>
</template>
