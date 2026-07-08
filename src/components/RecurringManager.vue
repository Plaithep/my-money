<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Pencil, Trash2, Plus, X } from 'lucide-vue-next'
import { useRecurringStore, type NewRecurringRule } from '../stores/recurring'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { categoryLabel } from '../lib/categories'
import { formatMoney } from '../lib/money'
import MoneyInput from './MoneyInput.vue'
import { dateLabel, todayStr } from '../lib/dates'
import type { RecurringFrequency, RecurringRule, TransactionType } from '../types'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const recurringStore = useRecurringStore()
const categoriesStore = useCategoriesStore()
const accountsStore = useAccountsStore()
const { t } = useI18n()

const FREQUENCIES: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly']

const formOpen = ref(false)
const editingId = ref<string | null>(null)
const type = ref<TransactionType>('expense')
const amount = ref<number | null>(null)
const category = ref('')
const note = ref('')
const accountId = ref('')
const frequency = ref<RecurringFrequency>('monthly')
const interval = ref(1)
const nextRun = ref(todayStr())
const errorMsg = ref('')
const saving = ref(false)

const categories = computed(() => categoriesStore.categoriesOfType(type.value))

function openForm(rule?: RecurringRule) {
  errorMsg.value = ''
  if (rule) {
    editingId.value = rule.id
    type.value = rule.type
    amount.value = rule.amount
    category.value = rule.category
    note.value = rule.note
    accountId.value = rule.accountId ?? accountsStore.accounts[0]?.id ?? ''
    frequency.value = rule.frequency
    interval.value = rule.interval
    nextRun.value = rule.nextRun
  } else {
    editingId.value = null
    type.value = 'expense'
    amount.value = null
    category.value = categoriesStore.categoriesOfType('expense')[0]?.id ?? 'other-expense'
    note.value = ''
    accountId.value = accountsStore.accounts[0]?.id ?? ''
    frequency.value = 'monthly'
    interval.value = 1
    nextRun.value = todayStr()
  }
  formOpen.value = true
}

async function save() {
  errorMsg.value = ''
  if (!amount.value || amount.value <= 0) {
    errorMsg.value = t('groupDetail.amount_error')
    return
  }
  saving.value = true
  try {
    const rule: NewRecurringRule = {
      type: type.value,
      amount: amount.value,
      category: category.value,
      note: note.value.trim(),
      frequency: frequency.value,
      interval: Math.max(1, Math.floor(interval.value || 1)),
      nextRun: nextRun.value,
      ...(accountId.value ? { accountId: accountId.value } : {}),
    }
    if (editingId.value) {
      await recurringStore.updateRule(editingId.value, rule)
    } else {
      await recurringStore.addRule(rule)
    }
    formOpen.value = false
  } catch {
    errorMsg.value = t('groups.create_error')
  } finally {
    saving.value = false
  }
}

async function remove(id: string) {
  if (confirm(t('recurring.delete_confirm'))) await recurringStore.deleteRule(id)
}

function freqLabel(rule: RecurringRule): string {
  return t(`recurring.every_${rule.frequency}`, { n: rule.interval })
}

function accountName(id?: string): string {
  if (!id) return ''
  return accountsStore.accounts.find((a) => a.id === id)?.name ?? ''
}
</script>

<template>
  <dialog class="modal modal-bottom sm:modal-middle" :open="open">
    <div class="modal-box font-sans max-w-md">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-lg font-bold">{{ t('recurring.title') }}</h3>
        <button class="btn btn-ghost btn-circle btn-sm" @click="emit('close')">
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- ฟอร์มเพิ่ม/แก้ไข -->
      <div v-if="formOpen" class="flex flex-col gap-3">
        <div class="join w-full">
          <button
            class="btn join-item flex-1 btn-sm"
            :class="type === 'expense' ? 'btn-error text-white' : 'btn-ghost bg-base-200'"
            @click="type = 'expense'; category = categories[0]?.id ?? ''"
          >
            {{ t('transactions.filter_expense') }}
          </button>
          <button
            class="btn join-item flex-1 btn-sm"
            :class="type === 'income' ? 'btn-success text-white' : 'btn-ghost bg-base-200'"
            @click="type = 'income'; category = categories[0]?.id ?? ''"
          >
            {{ t('transactions.filter_income') }}
          </button>
        </div>

        <label class="form-control">
          <span class="label-text text-xs mb-1">{{ t('transactions.amount') }}</span>
          <MoneyInput v-model="amount" placeholder="0.00" class="input input-bordered input-sm" />
        </label>

        <label class="form-control">
          <span class="label-text text-xs mb-1">{{ t('transactions.category') }}</span>
          <select v-model="category" class="select select-bordered select-sm">
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ categoryLabel(c, t) }}</option>
          </select>
        </label>

        <label v-if="accountsStore.accounts.length" class="form-control">
          <span class="label-text text-xs mb-1">{{ t('transactions.account') }}</span>
          <select v-model="accountId" class="select select-bordered select-sm">
            <option v-for="a in accountsStore.accounts" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
        </label>

        <div class="grid grid-cols-2 gap-2">
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('recurring.frequency') }}</span>
            <select v-model="frequency" class="select select-bordered select-sm">
              <option v-for="f in FREQUENCIES" :key="f" :value="f">{{ t(`recurring.freq_${f}`) }}</option>
            </select>
          </label>
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('recurring.interval') }}</span>
            <input v-model.number="interval" type="number" min="1" step="1" class="input input-bordered input-sm" />
          </label>
        </div>

        <label class="form-control">
          <span class="label-text text-xs mb-1">{{ t('recurring.next_run') }}</span>
          <input v-model="nextRun" type="date" class="input input-bordered input-sm" />
        </label>

        <label class="form-control">
          <span class="label-text text-xs mb-1">{{ t('transactions.note') }}</span>
          <input v-model="note" type="text" :placeholder="t('transactions.note_placeholder')" class="input input-bordered input-sm" />
        </label>

        <p v-if="errorMsg" class="text-sm text-error">{{ errorMsg }}</p>

        <div class="flex gap-2 justify-end">
          <button class="btn btn-ghost btn-sm" @click="formOpen = false">{{ t('transactions.cancel') }}</button>
          <button class="btn btn-primary btn-sm" :disabled="saving" @click="save">
            <span v-if="saving" class="loading loading-spinner loading-xs"></span>
            {{ t('transactions.save') }}
          </button>
        </div>
      </div>

      <!-- รายการ -->
      <div v-else>
        <p v-if="!recurringStore.rules.length" class="py-6 text-center text-sm opacity-60">
          {{ t('recurring.empty') }}
        </p>
        <ul v-else class="flex flex-col gap-2 max-h-[50vh] overflow-y-auto">
          <li
            v-for="rule in recurringStore.rules"
            :key="rule.id"
            class="flex items-center gap-2 p-2.5 rounded-lg bg-base-200"
          >
            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold truncate">
                {{ rule.note || categoryLabel(categoriesStore.findCategoryById(rule.category), t) }}
              </p>
              <p class="text-xs opacity-60">
                {{ freqLabel(rule) }} · {{ t('recurring.next_run') }}: {{ dateLabel(rule.nextRun) }}
                <template v-if="accountName(rule.accountId)"> · {{ accountName(rule.accountId) }}</template>
              </p>
            </div>
            <span class="text-sm font-semibold" :class="rule.type === 'income' ? 'text-success' : 'text-error'">
              {{ rule.type === 'income' ? '+' : '-' }}{{ formatMoney(rule.amount) }}
            </span>
            <button class="btn btn-circle btn-ghost btn-xs text-info" @click="openForm(rule)">
              <Pencil class="w-3.5 h-3.5" />
            </button>
            <button class="btn btn-circle btn-ghost btn-xs text-error" @click="remove(rule.id)">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </li>
        </ul>

        <button class="btn btn-primary btn-block btn-sm mt-3 gap-1" @click="openForm()">
          <Plus class="w-4 h-4" />
          {{ t('recurring.add') }}
        </button>
      </div>
    </div>
    <div class="modal-backdrop" @click="emit('close')"></div>
  </dialog>
</template>
