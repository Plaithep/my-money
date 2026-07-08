<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTransactionsStore, type NewTransaction } from '../stores/transactions'
import { groupByDate } from '../lib/summary'
import { dateLabel, todayStr } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { categoryLabel } from '../lib/categories'
import type { Transaction } from '../types'
import { useI18n } from 'vue-i18n'
import { Pencil, Trash2, Plus, Search, SlidersHorizontal, Download, ArrowLeftRight, Sparkles } from 'lucide-vue-next'
import TransactionModal from '../components/TransactionModal.vue'
import ImportStatementModal from '../components/ImportStatementModal.vue'
import CategoryIcon from '../components/CategoryIcon.vue'
import MoneyInput from '../components/MoneyInput.vue'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { useShareStore } from '../stores/share'
import { filterTransactions, type TransactionFilter } from '../lib/filter'
import { transactionsToCsv, downloadCsv, type CsvColumn } from '../lib/csv'

const store = useTransactionsStore()
const categoriesStore = useCategoriesStore()
const accountsStore = useAccountsStore()
const shareStore = useShareStore()
const modalOpen = ref(false)
const importModalOpen = ref(false)
const filter = ref<'all' | 'income' | 'expense' | 'transfer'>('all')
const viewImage = ref('')
const sharedImage = ref('')
const { t } = useI18n()

const searchQuery = ref('')
const selectedCategory = ref('all')
const editingTransaction = ref<Transaction | null>(null)

// เปิดฟอร์มเพิ่มรายการอัตโนมัติเมื่อมีรูปสลิปถูกแชร์เข้ามา (Web Share Target)
watch(
  () => shareStore.pendingSlipDataUrl,
  (dataUrl) => {
    if (!dataUrl) return
    sharedImage.value = shareStore.consume()
    editingTransaction.value = null
    modalOpen.value = true
  },
  { immediate: true },
)

// ตัวกรองขั้นสูง
const showAdvanced = ref(false)
const fromDate = ref('')
const toDate = ref('')
const minAmount = ref<number | null>(null)
const maxAmount = ref<number | null>(null)
const selectedAccount = ref('all')
const selectedTag = ref('all')

const allTags = computed(() => {
  const set = new Set<string>()
  store.items.forEach((t) => {
    t.tags?.forEach((tag) => set.add(tag))
  })
  return Array.from(set).sort()
})

const activeFilter = computed<TransactionFilter>(() => ({
  type: filter.value,
  category: selectedCategory.value,
  accountId: selectedAccount.value,
  from: fromDate.value || undefined,
  to: toDate.value || undefined,
  minAmount: minAmount.value,
  maxAmount: maxAmount.value,
  search: searchQuery.value,
  tag: selectedTag.value,
}))

const filtered = computed(() => filterTransactions(store.items, activeFilter.value))

const hasAdvancedFilter = computed(
  () =>
    !!fromDate.value ||
    !!toDate.value ||
    minAmount.value != null ||
    maxAmount.value != null ||
    selectedAccount.value !== 'all' ||
    selectedTag.value !== 'all',
)

function clearAdvanced() {
  fromDate.value = ''
  toDate.value = ''
  minAmount.value = null
  maxAmount.value = null
  selectedAccount.value = 'all'
  selectedTag.value = 'all'
}

function accountName(id?: string): string {
  if (!id) return '—'
  return accountsStore.accounts.find((a) => a.id === id)?.name ?? '—'
}

function exportCsv() {
  const columns: CsvColumn[] = [
    { header: t('transactions.date'), value: (tx) => tx.date },
    { header: t('transactions.time'), value: (tx) => tx.time ?? '' },
    { header: t('transactions.type'), value: (tx) => t(`transactions.filter_${tx.type}`) },
    {
      header: t('transactions.category'),
      value: (tx) =>
        tx.type === 'transfer'
          ? t('transactions.filter_transfer')
          : categoryLabel(categoriesStore.findCategoryById(tx.category), t),
    },
    { header: t('transactions.note'), value: (tx) => tx.note },
    { header: t('transactions.amount'), value: (tx) => tx.amount },
    { header: t('transactions.account'), value: (tx) => accountName(tx.accountId) },
    { header: t('transactions.transfer_to'), value: (tx) => (tx.toAccountId ? accountName(tx.toAccountId) : '') },
  ]
  const csv = transactionsToCsv(filtered.value, columns)
  downloadCsv(`my-money-${todayStr()}.csv`, csv)
}

const grouped = computed(() => groupByDate(filtered.value))
const expenseAndIncomeCategories = computed(() => categoriesStore.categories)

function categoryMeta(categoryId: string) {
  return categoriesStore.findCategoryById(categoryId)
}

function categoryText(categoryId: string) {
  return categoryLabel(categoryMeta(categoryId), t)
}

async function save(tx: NewTransaction) {
  if (editingTransaction.value) {
    await store.update(editingTransaction.value.id, tx)
  } else {
    await store.add(tx)
  }
}

async function remove(id: string) {
  if (confirm('ลบรายการนี้?')) await store.remove(id)
}

function edit(t: Transaction) {
  editingTransaction.value = t
  modalOpen.value = true
}

function closeModal() {
  modalOpen.value = false
  editingTransaction.value = null
  sharedImage.value = ''
}
</script>

<template>
  <div class="flex flex-col gap-4 font-sans">
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-bold">{{ t('transactions.title') }}</h2>
      <div class="join">
        <button
          v-for="f in [
            { value: 'all', label: t('transactions.filter_all') },
            { value: 'income', label: t('transactions.filter_income') },
            { value: 'expense', label: t('transactions.filter_expense') },
            { value: 'transfer', label: t('transactions.filter_transfer') },
          ] as const"
          :key="f.value"
          class="btn join-item btn-sm"
          :class="filter === f.value ? 'btn-primary' : 'btn-ghost bg-base-100'"
          @click="filter = f.value"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <!-- ค้นหาและกรองข้อมูล -->
    <div class="card bg-base-100 shadow-sm">
      <div class="card-body p-4 flex flex-col gap-3">
        <div class="flex flex-col gap-3 md:flex-row md:items-center">
          <label class="input input-bordered input-sm flex flex-1 items-center gap-2">
            <Search class="w-4 h-4 opacity-50" />
            <input
              v-model="searchQuery"
              type="text"
              :placeholder="t('transactions.search_placeholder')"
              class="grow font-sans"
            />
          </label>
          <select v-model="selectedCategory" class="select select-bordered select-sm w-full md:w-48 font-sans">
            <option value="all">{{ t('transactions.select_category') }}</option>
            <option v-for="c in expenseAndIncomeCategories" :key="c.id" :value="c.id">
              {{ categoryLabel(c, t) }}
            </option>
          </select>
        </div>

        <div class="flex items-center justify-between gap-2">
          <button
            class="btn btn-ghost btn-sm gap-1"
            :class="{ 'text-primary': hasAdvancedFilter }"
            @click="showAdvanced = !showAdvanced"
          >
            <SlidersHorizontal class="w-4 h-4" />
            {{ t('transactions.advanced_filter') }}
            <span v-if="hasAdvancedFilter" class="badge badge-primary badge-xs"></span>
          </button>
          <div class="flex gap-1">
            <button class="btn btn-ghost btn-sm gap-1 text-primary" @click="importModalOpen = true">
              <Sparkles class="w-4 h-4 text-warning fill-warning" />
              {{ t('statementImporter.title') }}
            </button>
            <button class="btn btn-ghost btn-sm gap-1" :disabled="!filtered.length" @click="exportCsv">
              <Download class="w-4 h-4" />
              {{ t('transactions.export_csv') }}
            </button>
          </div>
        </div>

        <div v-if="showAdvanced" class="grid grid-cols-2 gap-3 border-t border-base-200 pt-3">
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('transactions.date_from') }}</span>
            <input v-model="fromDate" type="date" class="input input-bordered input-sm font-sans" />
          </label>
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('transactions.date_to') }}</span>
            <input v-model="toDate" type="date" class="input input-bordered input-sm font-sans" />
          </label>
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('transactions.min_amount') }}</span>
            <MoneyInput v-model="minAmount" placeholder="0" class="input input-bordered input-sm font-sans" />
          </label>
          <label class="form-control">
            <span class="label-text text-xs mb-1">{{ t('transactions.max_amount') }}</span>
            <MoneyInput v-model="maxAmount" placeholder="∞" class="input input-bordered input-sm font-sans" />
          </label>
          <label v-if="accountsStore.accounts.length > 0" class="form-control col-span-2">
            <span class="label-text text-xs mb-1">{{ t('transactions.account') }}</span>
            <select v-model="selectedAccount" class="select select-bordered select-sm font-sans">
              <option value="all">{{ t('transactions.filter_all') }}</option>
              <option v-for="acc in accountsStore.accounts" :key="acc.id" :value="acc.id">
                {{ acc.name }}
              </option>
            </select>
          </label>
          <label v-if="allTags.length > 0" class="form-control col-span-2">
            <span class="label-text text-xs mb-1">กรองตามแท็ก (Filter by Tag)</span>
            <select v-model="selectedTag" class="select select-bordered select-sm font-sans">
              <option value="all">ทั้งหมด (All Tags)</option>
              <option v-for="tag in allTags" :key="tag" :value="tag">
                #{{ tag }}
              </option>
            </select>
          </label>
          <button v-if="hasAdvancedFilter" class="btn btn-ghost btn-xs col-span-2" @click="clearAdvanced">
            {{ t('transactions.clear_filter') }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="store.error" class="alert alert-error text-sm">
      {{ t('transactions.generic_error') || 'Failed to load data:' }} {{ store.error }}
    </div>

    <div v-if="store.loading" class="flex justify-center py-10">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <p v-else-if="!grouped.length" class="py-10 text-center text-sm opacity-60">
      {{ t('transactions.no_transactions_found') }}
    </p>

    <div v-for="group in grouped" v-else :key="group.date" class="card bg-base-100 shadow-sm">
      <div class="card-body p-4">
        <h3 class="text-sm font-semibold opacity-70">{{ dateLabel(group.date) }}</h3>
        <ul class="divide-y divide-base-200">
          <li v-for="t in group.items" :key="t.id" class="flex items-center gap-3 py-2">
            <span
              class="flex items-center justify-center w-8 h-8 rounded-full"
              :class="t.type === 'transfer' ? 'bg-primary/10 text-primary' : 'bg-base-200 text-primary'"
            >
              <ArrowLeftRight v-if="t.type === 'transfer'" class="w-4 h-4" />
              <CategoryIcon v-else :name="categoryMeta(t.category).icon" size="18" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">
                <template v-if="t.type === 'transfer'">
                  {{ t.note || $t('transactions.filter_transfer') }}
                </template>
                <template v-else>{{ t.note || categoryText(t.category) }}</template>
              </p>
              <p class="text-xs opacity-60">
                <template v-if="t.type === 'transfer'">
                  {{ accountName(t.accountId) }} → {{ accountName(t.toAccountId) }}
                </template>
                <template v-else>{{ categoryText(t.category) }}</template>
                <template v-if="t.time"> · {{ t.time }}<template v-if="$i18n.locale === 'th'"> น.</template></template>
              </p>
              <!-- Tags list -->
              <div v-if="t.tags && t.tags.length > 0" class="flex flex-wrap gap-1 mt-1.5">
                <span v-for="tag in t.tags" :key="tag" class="badge badge-secondary badge-outline text-[10px] h-4 font-sans select-none">
                  #{{ tag }}
                </span>
              </div>
            </div>
            <button
              v-if="t.imageData"
              class="shrink-0 mr-1"
              :title="$t('transactions.image_upload')"
              @click="viewImage = t.imageData"
            >
              <img
                :src="t.imageData"
                alt="สลิป"
                class="h-9 w-9 rounded border border-base-300 object-cover"
              />
            </button>
            <span
              class="text-sm font-semibold mr-1"
              :class="t.type === 'income' ? 'text-success' : t.type === 'transfer' ? 'text-base-content' : 'text-error'"
            >
              {{ t.type === 'income' ? '+' : t.type === 'transfer' ? '' : '-' }}{{ formatMoney(t.amount) }}
            </span>
            <button class="btn btn-circle btn-ghost btn-xs text-info" :title="$t('transactions.edit_transaction')" @click="edit(t)">
              <Pencil class="w-3.5 h-3.5" />
            </button>
            <button class="btn btn-circle btn-ghost btn-xs text-error" :title="$t('transactions.delete_confirm')" @click="remove(t.id)">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </li>
        </ul>
      </div>
    </div>

    <button
      class="btn btn-circle btn-primary fixed right-5 bottom-20 z-20 h-14 w-14 text-2xl shadow-lg animate-bounce flex items-center justify-center"
      @click="editingTransaction = null; modalOpen = true"
    >
      <Plus class="w-6 h-6 text-white" />
    </button>

    <TransactionModal
      :open="modalOpen"
      :transaction="editingTransaction"
      :initial-image="sharedImage"
      :on-save="save"
      @close="closeModal"
    />

    <ImportStatementModal
      :open="importModalOpen"
      @close="importModalOpen = false"
    />

    <dialog class="modal" :open="!!viewImage" @click="viewImage = ''">
      <div class="modal-box max-w-lg p-2">
        <img v-if="viewImage" :src="viewImage" alt="สลิป" class="w-full rounded" />
      </div>
      <div class="modal-backdrop" @click="viewImage = ''"></div>
    </dialog>
  </div>
</template>
