<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai'
import { app } from '../firebase'
import { useAuthStore } from '../stores/auth'
import { useTransactionsStore } from '../stores/transactions'
import { useAccountsStore } from '../stores/accounts'
import { useCategoriesStore } from '../stores/categories'
import { categoryLabel } from '../lib/categories'
import { formatMoney } from '../lib/money'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, Send, Sparkles } from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const transactionsStore = useTransactionsStore()
const accountsStore = useAccountsStore()
const categoriesStore = useCategoriesStore()
const { t, locale } = useI18n()

interface ChatMessage {
  role: 'user' | 'model'
  text: string
}

const messages = ref<ChatMessage[]>([])
const userInput = ref('')
const loading = ref(false)
const chatContainer = ref<HTMLDivElement | null>(null)

// Initialize Firebase AI Logic Chat Session
let chatSession: any = null

function buildSystemInstruction(): string {
  const walletsInfo = accountsStore.accounts.map(acc => {
    const bal = accountsStore.accountBalances[acc.id] ?? acc.initialBalance
    return `- ${acc.name} (${t(`settings.account_type_${acc.type}`) || acc.type}): ${formatMoney(bal)}`
  }).join('\n')

  const now = new Date()
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const thisMonthTxs = transactionsStore.items.filter(t => t.date.startsWith(currentMonthKey))
  
  const totalIncome = thisMonthTxs.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0)
  const totalExpense = thisMonthTxs.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0)
  const balance = totalIncome - totalExpense

  const recentTxsInfo = thisMonthTxs.slice(0, 30).map(t => {
    const catObj = categoriesStore.findCategoryById(t.category)
    const catName = catObj ? categoryLabel(catObj, (key) => key) : t.category
    return `- ${t.date} | ${t.type === 'income' ? 'Income' : t.type === 'transfer' ? 'Transfer' : 'Expense'} | ${catName}: ${formatMoney(t.amount)} | Note: ${t.note || '-'}`
  }).join('\n')

  const langHint = locale.value === 'en' ? 'Respond in English.' : 'Respond in Thai.'

  return `You are a personal financial AI advisor named "My Money Advisor". 
Provide helpful, friendly, and structured advice to the user. ${langHint}

Here is the user's current financial data (use this context to answer queries):
- User Display Name: ${authStore.displayName || 'User'}
- Wallets & Balances:
${walletsInfo}

- Summary for This Month (${currentMonthKey}):
  - Total Income: ${formatMoney(totalIncome)}
  - Total Expense: ${formatMoney(totalExpense)}
  - Net Balance: ${formatMoney(balance)}

- Recent Transactions (Up to 30 items):
${recentTxsInfo}

Provide direct recommendations, point out high spend categories, and give simple savings advice based on this data. If the user asks about something unrelated to finance, politely guide them back to talking about their personal cash flow.`
}

function initChat() {
  try {
    const ai = getAI(app, { backend: new GoogleAIBackend() })
    const model = getGenerativeModel(ai, {
      model: 'gemini-2.5-flash',
      systemInstruction: buildSystemInstruction(),
    })
    chatSession = model.startChat({
      history: [],
    })
    
    // Add default greeting
    messages.value.push({
      role: 'model',
      text: t('aiAdvisor.welcome_msg'),
    })
  } catch (error) {
    console.error('Failed to init AI Advisor:', error)
    messages.value.push({
      role: 'model',
      text: 'เกิดข้อผิดพลาดในการโหลด AI Advisor กรุณาลองใหม่อีกครั้ง หรือเช็คการตั้งค่า API key',
    })
  }
}

onMounted(() => {
  initChat()
  scrollToBottom()
})

async function scrollToBottom() {
  await nextTick()
  if (chatContainer.value) {
    chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  }
}

async function sendMessage(textToSend?: string) {
  const text = (textToSend || userInput.value).trim()
  if (!text || loading.value || !chatSession) return

  if (!textToSend) {
    userInput.value = ''
  }

  messages.value.push({
    role: 'user',
    text,
  })
  scrollToBottom()
  loading.value = true

  try {
    const result = await chatSession.sendMessage(text)
    const replyText = result.response.text()
    
    messages.value.push({
      role: 'model',
      text: replyText,
    })
  } catch (error) {
    console.error('AI chat failed:', error)
    messages.value.push({
      role: 'model',
      text: 'ขออภัยครับ เกิดข้อผิดพลาดในการสื่อสารกับ AI กรุณาลองอีกครั้งในภายหลัง',
    })
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

function selectSuggestion(questionKey: string) {
  const text = t(`aiAdvisor.${questionKey}`)
  sendMessage(text)
}
</script>

<template>
  <div class="flex flex-col h-[calc(100dvh-120px)] max-w-md mx-auto font-sans bg-base-100 rounded-2xl shadow-md border border-base-200 overflow-hidden">
    <!-- Header -->
    <div class="navbar bg-primary text-primary-content px-4 py-3 shrink-0 flex items-center justify-between shadow-sm">
      <div class="flex items-center gap-2">
        <button class="btn btn-ghost btn-circle btn-sm text-primary-content" @click="router.push('/')">
          <ArrowLeft class="w-5 h-5" />
        </button>
        <div>
          <h2 class="font-bold text-sm md:text-base flex items-center gap-1">
            <Sparkles class="w-4 h-4 text-warning fill-warning" />
            {{ t('aiAdvisor.title') }}
          </h2>
          <span class="text-xs opacity-75">My Money Advisor</span>
        </div>
      </div>
    </div>

    <!-- Messages Container -->
    <div
      ref="chatContainer"
      class="flex-1 overflow-y-auto p-4 space-y-4 bg-base-200/50"
    >
      <div
        v-for="(msg, i) in messages"
        :key="i"
        class="chat"
        :class="msg.role === 'user' ? 'chat-end' : 'chat-start'"
      >
        <div class="chat-header text-xs opacity-50 mb-1">
          {{ msg.role === 'user' ? t('groupDetail.me') : 'Advisor' }}
        </div>
        <div
          class="chat-bubble text-sm whitespace-pre-wrap leading-relaxed shadow-sm font-sans"
          :class="msg.role === 'user' ? 'chat-bubble-primary' : 'chat-bubble-neutral bg-base-100 text-base-content border border-base-300'"
        >
          {{ msg.text }}
        </div>
      </div>

      <!-- AI is thinking indicator -->
      <div v-if="loading" class="chat chat-start">
        <div class="chat-header text-xs opacity-50 mb-1">Advisor</div>
        <div class="chat-bubble chat-bubble-neutral bg-base-100 text-base-content border border-base-300 flex items-center gap-2 p-3">
          <span class="loading loading-dots loading-sm"></span>
          <span class="text-xs opacity-70 font-sans">{{ t('aiAdvisor.loading') }}</span>
        </div>
      </div>
    </div>

    <!-- Suggestions / Quick prompts -->
    <div v-if="messages.length <= 1 && !loading" class="p-3 bg-base-100 border-t border-base-200 shrink-0">
      <p class="text-xs font-semibold opacity-60 mb-2 px-1">{{ t('aiAdvisor.suggested_questions') }}</p>
      <div class="flex flex-col gap-1.5">
        <button
          class="btn btn-outline btn-sm btn-primary justify-start font-sans text-left text-xs font-normal"
          @click="selectSuggestion('suggestion_budget')"
        >
          📊 {{ t('aiAdvisor.suggestion_budget') }}
        </button>
        <button
          class="btn btn-outline btn-sm btn-primary justify-start font-sans text-left text-xs font-normal"
          @click="selectSuggestion('suggestion_spend')"
        >
          🔍 {{ t('aiAdvisor.suggestion_spend') }}
        </button>
        <button
          class="btn btn-outline btn-sm btn-primary justify-start font-sans text-left text-xs font-normal"
          @click="selectSuggestion('suggestion_tips')"
        >
          💡 {{ t('aiAdvisor.suggestion_tips') }}
        </button>
      </div>
    </div>

    <!-- Input Form -->
    <form
      class="p-3 bg-base-100 border-t border-base-200 flex gap-2 shrink-0"
      @submit.prevent="() => sendMessage()"
    >
      <input
        v-model="userInput"
        type="text"
        :placeholder="t('aiAdvisor.placeholder')"
        class="input input-bordered input-sm flex-1 font-sans rounded-lg"
        :disabled="loading"
      />
      <button
        type="submit"
        class="btn btn-primary btn-sm btn-square rounded-lg flex items-center justify-center"
        :disabled="loading || !userInput.trim()"
      >
        <Send class="w-4 h-4 text-primary-content" />
      </button>
    </form>
  </div>
</template>

<style scoped>
/* Custom scrollbar styles */
::-webkit-scrollbar {
  width: 4px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--color-base-300, #cbd5e1);
  border-radius: 4px;
}
</style>
