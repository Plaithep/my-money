<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTransactionsStore, type NewTransaction } from '../stores/transactions'
import { groupByDate } from '../lib/summary'
import { dateLabel } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { categoryLabel } from '../lib/categories'
import type { Transaction } from '../types'
import { useI18n } from 'vue-i18n'
import { Pencil, Trash2, Plus, Search } from 'lucide-vue-next'
import TransactionModal from '../components/TransactionModal.vue'
import CategoryIcon from '../components/CategoryIcon.vue'
import { useCategoriesStore } from '../stores/categories'

const store = useTransactionsStore()
const categoriesStore = useCategoriesStore()
const modalOpen = ref(false)
const filter = ref<'all' | 'income' | 'expense'>('all')
const viewImage = ref('')
const { t } = useI18n()

const searchQuery = ref('')
const selectedCategory = ref('all')
const editingTransaction = ref<Transaction | null>(null)

const filtered = computed(() => {
  let items = store.items
  
  if (filter.value !== 'all') {
    items = items.filter((t) => t.type === filter.value)
  }
  
  if (selectedCategory.value !== 'all') {
    items = items.filter((t) => t.category === selectedCategory.value)
  }
  
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim()
    items = items.filter((item) => {
      const noteMatch = item.note?.toLowerCase().includes(q)
      const cat = categoriesStore.findCategoryById(item.category)
      const catMatch = categoryLabel(cat, t).toLowerCase().includes(q)
      return noteMatch || catMatch
    })
  }
  
  return items
})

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
}
</script>

<template>
  <div class="flex flex-col gap-4 font-sans">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold">{{ t('transactions.title') }}</h2>
      <div class="join">
        <button
          v-for="f in [
            { value: 'all', label: t('transactions.filter_all') },
            { value: 'income', label: t('transactions.filter_income') },
            { value: 'expense', label: t('transactions.filter_expense') },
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
      <div class="card-body p-4 flex flex-col gap-3 md:flex-row md:items-center">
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
            <span class="flex items-center justify-center w-8 h-8 rounded-full bg-base-200 text-primary">
              <CategoryIcon :name="categoryMeta(t.category).icon" size="18" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">
                {{ t.note || categoryText(t.category) }}
              </p>
              <p class="text-xs opacity-60">
                {{ categoryText(t.category) }}<template v-if="t.time"> · {{ t.time }}<template v-if="$i18n.locale === 'th'"> น.</template></template>
              </p>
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
              :class="t.type === 'income' ? 'text-success' : 'text-error'"
            >
              {{ t.type === 'income' ? '+' : '-' }}{{ formatMoney(t.amount) }}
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
      :on-save="save"
      @close="closeModal"
    />

    <dialog class="modal" :open="!!viewImage" @click="viewImage = ''">
      <div class="modal-box max-w-lg p-2">
        <img v-if="viewImage" :src="viewImage" alt="สลิป" class="w-full rounded" />
      </div>
      <div class="modal-backdrop" @click="viewImage = ''"></div>
    </dialog>
  </div>
</template>
