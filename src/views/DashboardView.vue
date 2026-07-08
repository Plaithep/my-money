<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTransactionsStore } from '../stores/transactions'
import { useAccountsStore } from '../stores/accounts'
import { useBudgetsStore } from '../stores/budgets'
import { useCategoriesStore } from '../stores/categories'
import { useSavingsStore, type SavingsGoal } from '../stores/savings'
import MoneyInput from '../components/MoneyInput.vue'
import { addMonths, currentMonth, lastNMonths, monthLabel, monthKey, todayStr } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { expenseByCategory, monthlyTotals, totalsByMonth } from '../lib/summary'
import { categoryLabel } from '../lib/categories'
import { useI18n } from 'vue-i18n'
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-vue-next'
import ExpenseDoughnut from '../components/ExpenseDoughnut.vue'
import MonthlyBarChart from '../components/MonthlyBarChart.vue'
import CategoryIcon from '../components/CategoryIcon.vue'

const store = useTransactionsStore()
const accountsStore = useAccountsStore()
const budgetsStore = useBudgetsStore()
const categoriesStore = useCategoriesStore()
const savingsStore = useSavingsStore()
const month = ref(currentMonth())
const { t } = useI18n()

const totals = computed(() => monthlyTotals(store.items, month.value))
const byCategory = computed(() => expenseByCategory(store.items, month.value))
const sixMonths = computed(() => totalsByMonth(store.items, lastNMonths(6)))
const recent = computed(() =>
  store.items.filter((t) => monthKey(t.date) === month.value).slice(0, 5),
)

const monthExpensesByCategory = computed(() => {
  const expenses: Record<string, number> = {}
  store.items
    .filter((tx) => tx.type === 'expense' && monthKey(tx.date) === month.value)
    .forEach((tx) => {
      expenses[tx.category] = (expenses[tx.category] || 0) + tx.amount
    })
  return expenses
})

const budgetStatuses = computed(() => {
  return budgetsStore.budgets.map((b) => {
    const spent = b.id === 'total' ? totals.value.expense : (monthExpensesByCategory.value[b.id] || 0)
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0
    
    let colorClass = 'progress-success'
    if (pct >= 90) colorClass = 'progress-error'
    else if (pct >= 70) colorClass = 'progress-warning'
    
    return {
      categoryId: b.id,
      categoryLabel: b.id === 'total'
        ? t('groupDetail.split_total')
        : categoryLabel(categoriesStore.findCategoryById(b.id), t),
      categoryIcon: b.id === 'total' ? 'Wallet' : categoriesStore.findCategoryById(b.id).icon,
      amount: b.amount,
      spent,
      pct,
      colorClass,
    }
  }).sort((a, b) => b.pct - a.pct)
})

function categoryMeta(categoryId: string) {
  return categoriesStore.findCategoryById(categoryId)
}

function categoryText(categoryId: string) {
  return categoryLabel(categoryMeta(categoryId), t)
}

// ระบบเป้าหมายการออมเงิน
const actionModalOpen = ref(false)
const actionType = ref<'deposit' | 'withdraw'>('deposit')
const selectedGoalId = ref('')
const actionAmount = ref<number | null>(null)
const selectedAccountId = ref('')
const actionErrorMsg = ref('')
const submittingAction = ref(false)

const selectedGoal = computed(() => savingsStore.goals.find((g) => g.id === selectedGoalId.value))

function getGoalPercentage(goal: SavingsGoal) {
  if (goal.targetAmount <= 0) return 0
  const pct = (goal.currentAmount / goal.targetAmount) * 100
  return Math.min(100, Math.round(pct))
}

function getDaysLeftText(targetDateStr: string) {
  const target = new Date(targetDateStr)
  const today = new Date()
  target.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)
  const diffTime = target.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays < 0) {
    return t('savings.date_passed')
  }
  return t('savings.days_left', { days: diffDays })
}

function openActionModal(goalId: string, type: 'deposit' | 'withdraw') {
  selectedGoalId.value = goalId
  actionType.value = type
  actionAmount.value = null
  selectedAccountId.value = accountsStore.accounts[0]?.id || ''
  actionErrorMsg.value = ''
  actionModalOpen.value = true
}

async function submitAction() {
  if (!actionAmount.value || actionAmount.value <= 0) {
    actionErrorMsg.value = t('groupDetail.amount_error')
    return
  }
  const currentGoal = selectedGoal.value
  if (!currentGoal) return

  if (actionType.value === 'withdraw' && currentGoal.currentAmount < actionAmount.value) {
    actionErrorMsg.value = 'ยอดเงินสะสมในเป้าหมายไม่เพียงพอสำหรับถอน'
    return
  }

  submittingAction.value = true
  try {
    const mult = actionType.value === 'deposit' ? 1 : -1
    await savingsStore.addFunds(selectedGoalId.value, mult * actionAmount.value)

    const noteText =
      actionType.value === 'deposit'
        ? `ฝากเงินออม: ${currentGoal.name}`
        : `ถอนเงินออม: ${currentGoal.name}`

    await store.add({
      type: actionType.value === 'deposit' ? 'expense' : 'income',
      amount: actionAmount.value,
      category: actionType.value === 'deposit' ? 'other-expense' : 'other-income',
      note: noteText,
      date: todayStr(),
      accountId: selectedAccountId.value,
    })

    actionModalOpen.value = false
  } catch (err: any) {
    actionErrorMsg.value = err.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
  } finally {
    submittingAction.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 font-sans">
    <div class="flex items-center justify-between">
      <button class="btn btn-circle btn-ghost btn-sm" @click="month = addMonths(month, -1)">
        <ChevronLeft class="w-5 h-5" />
      </button>
      <h2 class="text-lg font-bold">{{ monthLabel(month) }}</h2>
      <button
        class="btn btn-circle btn-ghost btn-sm"
        :disabled="month >= currentMonth()"
        @click="month = addMonths(month, 1)"
      >
        <ChevronRight class="w-5 h-5" />
      </button>
    </div>

    <!-- กระเป๋าเงินของฉัน -->
    <div v-if="accountsStore.accounts.length > 0" class="flex flex-col gap-2">
      <h3 class="text-xs font-bold uppercase tracking-wider opacity-60 px-1">{{ t('dashboard.my_wallets') || 'กระเป๋าเงินของฉัน' }}</h3>
      <div class="flex gap-3 overflow-x-auto pb-1 scrollbar-none snap-x">
        <div 
          v-for="acc in accountsStore.accounts" 
          :key="acc.id" 
          class="card bg-base-100 shadow-sm p-3 flex flex-row items-center gap-3 min-w-[160px] flex-1 snap-start"
        >
          <div class="p-2 rounded-lg bg-primary/10 text-primary">
            <Wallet class="w-4 h-4" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs opacity-60 font-semibold">{{ acc.name }}</p>
            <p class="text-sm font-bold text-base-content mt-0.5">
              {{ formatMoney(accountsStore.accountBalances[acc.id] ?? acc.initialBalance) }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- เป้าหมายการออมเงิน -->
    <div v-if="savingsStore.goals.length > 0" class="flex flex-col gap-2">
      <h3 class="text-xs font-bold uppercase tracking-wider opacity-60 px-1">{{ t('savings.title') }}</h3>
      <div class="flex gap-3 overflow-x-auto pb-1 scrollbar-none snap-x">
        <div 
          v-for="goal in savingsStore.goals" 
          :key="goal.id" 
          class="card bg-base-100 shadow-sm p-3.5 min-w-[280px] max-w-[320px] flex flex-col gap-2 snap-start border border-base-200"
        >
          <div class="flex justify-between items-start gap-1">
            <div class="min-w-0 flex-1">
              <p class="font-bold text-sm text-base-content truncate max-w-[150px]" :title="goal.name">{{ goal.name }}</p>
              <p class="text-xxs opacity-60 mt-0.5" v-if="goal.targetDate">
                {{ getDaysLeftText(goal.targetDate) }}
              </p>
            </div>
            <div class="flex gap-1 flex-shrink-0">
              <button 
                type="button" 
                class="btn btn-primary btn-xxs font-semibold font-sans px-2.5 py-1 text-xxs h-auto min-h-0"
                @click="openActionModal(goal.id, 'deposit')"
              >
                {{ t('savings.deposit') }}
              </button>
              <button 
                type="button" 
                class="btn btn-outline btn-secondary btn-xxs font-semibold font-sans px-2.5 py-1 text-xxs h-auto min-h-0"
                @click="openActionModal(goal.id, 'withdraw')"
              >
                {{ t('savings.withdraw') }}
              </button>
            </div>
          </div>

          <!-- Progress Bar & Details -->
          <div class="flex flex-col gap-1 mt-0.5">
            <div class="flex justify-between text-xxs font-bold opacity-80">
              <span>{{ formatMoney(goal.currentAmount) }} / {{ formatMoney(goal.targetAmount) }}</span>
              <span class="text-primary">{{ getGoalPercentage(goal) }}%</span>
            </div>
            <progress 
              class="progress progress-primary w-full h-1.5" 
              :value="goal.currentAmount" 
              :max="goal.targetAmount"
            ></progress>
          </div>
        </div>
      </div>
    </div>

    <div class="stats stats-vertical w-full bg-base-100 shadow sm:stats-horizontal">
      <div class="stat">
        <div class="stat-title">{{ t('dashboard.income') }}</div>
        <div class="stat-value text-xl text-success">{{ formatMoney(totals.income) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">{{ t('dashboard.expense') }}</div>
        <div class="stat-value text-xl text-error">{{ formatMoney(totals.expense) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">{{ t('dashboard.balance') }}</div>
        <div
          class="stat-value text-xl"
          :class="totals.balance >= 0 ? 'text-success' : 'text-error'"
        >
          {{ formatMoney(totals.balance) }}
        </div>
      </div>
    </div>

    <div v-if="store.loading" class="flex justify-center py-10">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <template v-else>
      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h3 class="card-title text-base">{{ t('dashboard.category_chart') }}</h3>
          <ExpenseDoughnut v-if="byCategory.length" :data="byCategory" />
          <p v-else class="py-8 text-center text-sm opacity-60">
            {{ t('dashboard.no_expenses') }}
          </p>
        </div>
      </div>

      <!-- สถานะงบประมาณเดือนนี้ -->
      <div v-if="budgetStatuses.length > 0" class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <h3 class="card-title text-base font-sans">{{ t('dashboard.budget_status') || 'สถานะงบประมาณเดือนนี้' }}</h3>
          <div class="flex flex-col gap-3 mt-2">
            <div v-for="b in budgetStatuses" :key="b.categoryId" class="flex flex-col gap-1">
              <div class="flex justify-between items-center text-xs font-semibold">
                <span class="flex items-center gap-1">
                  <span v-if="b.categoryId === 'total'" class="p-1 rounded bg-primary/10 text-primary">
                    <Wallet class="w-3.5 h-3.5" />
                  </span>
                  <CategoryIcon v-else :name="b.categoryIcon" size="14" />
                  {{ b.categoryLabel }}
                </span>
                <span class="opacity-75">
                  {{ formatMoney(b.spent) }} / {{ formatMoney(b.amount) }} ({{ b.pct.toFixed(0) }}%)
                </span>
              </div>
              <progress
                class="progress w-full h-2"
                :class="b.colorClass"
                :value="b.spent"
                :max="b.amount"
              ></progress>
            </div>
          </div>
        </div>
      </div>

      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h3 class="card-title text-base">{{ t('dashboard.six_months_chart') }}</h3>
          <MonthlyBarChart :data="sixMonths" />
        </div>
      </div>

      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <div class="flex items-center justify-between">
            <h3 class="card-title text-base">{{ t('dashboard.recent_transactions') }}</h3>
            <router-link :to="{ name: 'transactions' }" class="link link-primary text-sm">
              {{ t('dashboard.view_all') }}
            </router-link>
          </div>
          <p v-if="!recent.length" class="py-4 text-center text-sm opacity-60">
            {{ t('dashboard.no_transactions') }}
          </p>
          <ul v-else class="divide-y divide-base-200">
            <li v-for="t in recent" :key="t.id" class="flex items-center gap-3 py-2">
              <span class="flex items-center justify-center w-8 h-8 rounded-full bg-base-200 text-primary">
                <CategoryIcon :name="categoryMeta(t.category).icon" size="18" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium">
                  {{ t.note || categoryText(t.category) }}
                </p>
                <p class="text-xs opacity-60">
                  {{ categoryText(t.category) }}<template v-if="t.time"> · {{ t.time }} น.</template>
                </p>
              </div>
              <span
                class="text-sm font-semibold"
                :class="t.type === 'income' ? 'text-success' : t.type === 'transfer' ? 'text-base-content' : 'text-error'"
              >
                {{ t.type === 'income' ? '+' : t.type === 'transfer' ? '' : '-' }}{{ formatMoney(t.amount) }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </div>

  <!-- Dialog สำหรับ ฝาก/ถอน เงินออม -->
  <dialog class="modal modal-bottom sm:modal-middle" :open="actionModalOpen">
    <div class="modal-box font-sans max-w-sm">
      <h3 class="mb-4 text-lg font-bold">
        {{ actionType === 'deposit' ? t('savings.deposit_title') : t('savings.withdraw_title') }}
      </h3>
      
      <div class="flex flex-col gap-3" v-if="selectedGoal">
        <p class="text-sm font-semibold opacity-75">เป้าหมาย: {{ selectedGoal.name }}</p>
        
        <label class="form-control">
          <span class="label-text mb-1">{{ t('savings.input_amount') }}</span>
          <MoneyInput
            v-model="actionAmount"
            placeholder="0.00"
            class="input input-bordered w-full font-sans"
          />
        </label>

        <label class="form-control">
          <span class="label-text mb-1">{{ t('transactions.col_account') }}</span>
          <select v-model="selectedAccountId" class="select select-bordered w-full font-sans">
            <option v-for="acc in accountsStore.accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }} ({{ formatMoney(accountsStore.accountBalances[acc.id] ?? acc.initialBalance) }})
            </option>
          </select>
        </label>

        <p v-if="actionErrorMsg" class="text-xs text-error font-semibold">{{ actionErrorMsg }}</p>

        <div class="modal-action grid grid-cols-2 gap-2 mt-2">
          <button type="button" class="btn btn-outline btn-sm font-sans" @click="actionModalOpen = false">
            {{ t('common.cancel') || 'ยกเลิก' }}
          </button>
          <button type="button" class="btn btn-primary btn-sm font-sans" :disabled="submittingAction" @click="submitAction">
            <span v-if="submittingAction" class="loading loading-spinner loading-xs"></span>
            {{ t('common.save') || 'บันทึก' }}
          </button>
        </div>
      </div>
    </div>
    <div class="modal-backdrop" @click="actionModalOpen = false"></div>
  </dialog>
</template>
