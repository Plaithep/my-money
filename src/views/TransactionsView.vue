<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTransactionsStore, type NewTransaction } from '../stores/transactions'
import { groupByDate } from '../lib/summary'
import { dateLabel } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { categoryById } from '../lib/categories'
import TransactionModal from '../components/TransactionModal.vue'

const store = useTransactionsStore()
const modalOpen = ref(false)
const filter = ref<'all' | 'income' | 'expense'>('all')
const viewImage = ref('')

const filtered = computed(() =>
  filter.value === 'all'
    ? store.items
    : store.items.filter((t) => t.type === filter.value),
)
const grouped = computed(() => groupByDate(filtered.value))

async function save(tx: NewTransaction) {
  await store.add(tx)
}

async function remove(id: string) {
  if (confirm('ลบรายการนี้?')) await store.remove(id)
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold">รายการทั้งหมด</h2>
      <div class="join">
        <button
          v-for="f in [
            { value: 'all', label: 'ทั้งหมด' },
            { value: 'income', label: 'รับ' },
            { value: 'expense', label: 'จ่าย' },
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

    <div v-if="store.error" class="alert alert-error text-sm">
      โหลดข้อมูลไม่สำเร็จ: {{ store.error }}
    </div>

    <div v-if="store.loading" class="flex justify-center py-10">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <p v-else-if="!grouped.length" class="py-10 text-center text-sm opacity-60">
      ยังไม่มีรายการ กดปุ่ม + เพื่อเพิ่มรายการแรก
    </p>

    <div v-for="group in grouped" v-else :key="group.date" class="card bg-base-100 shadow-sm">
      <div class="card-body p-4">
        <h3 class="text-sm font-semibold opacity-70">{{ dateLabel(group.date) }}</h3>
        <ul class="divide-y divide-base-200">
          <li v-for="t in group.items" :key="t.id" class="flex items-center gap-3 py-2">
            <span class="text-xl">{{ categoryById(t.category).icon }}</span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">
                {{ t.note || categoryById(t.category).label }}
              </p>
              <p class="text-xs opacity-60">
                {{ categoryById(t.category).label }}<template v-if="t.time"> · {{ t.time }} น.</template>
              </p>
            </div>
            <button
              v-if="t.imageData"
              class="shrink-0"
              title="ดูรูปสลิป"
              @click="viewImage = t.imageData"
            >
              <img
                :src="t.imageData"
                alt="สลิป"
                class="h-9 w-9 rounded border border-base-300 object-cover"
              />
            </button>
            <span
              class="text-sm font-semibold"
              :class="t.type === 'income' ? 'text-success' : 'text-error'"
            >
              {{ t.type === 'income' ? '+' : '-' }}{{ formatMoney(t.amount) }}
            </span>
            <button class="btn btn-circle btn-ghost btn-xs" @click="remove(t.id)">✕</button>
          </li>
        </ul>
      </div>
    </div>

    <button
      class="btn btn-circle btn-primary fixed right-5 bottom-20 z-20 h-14 w-14 text-2xl shadow-lg"
      @click="modalOpen = true"
    >
      +
    </button>

    <TransactionModal :open="modalOpen" @close="modalOpen = false" @save="save" />

    <dialog class="modal" :open="!!viewImage" @click="viewImage = ''">
      <div class="modal-box max-w-lg p-2">
        <img v-if="viewImage" :src="viewImage" alt="สลิป" class="w-full rounded" />
      </div>
      <div class="modal-backdrop" @click="viewImage = ''"></div>
    </dialog>
  </div>
</template>
