<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTransactionsStore } from '../stores/transactions'
import { addMonths, currentMonth, lastNMonths, monthLabel, monthKey } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { expenseByCategory, monthlyTotals, totalsByMonth } from '../lib/summary'
import { categoryById } from '../lib/categories'
import ExpenseDoughnut from '../components/ExpenseDoughnut.vue'
import MonthlyBarChart from '../components/MonthlyBarChart.vue'

const store = useTransactionsStore()
const month = ref(currentMonth())

const totals = computed(() => monthlyTotals(store.items, month.value))
const byCategory = computed(() => expenseByCategory(store.items, month.value))
const sixMonths = computed(() => totalsByMonth(store.items, lastNMonths(6)))
const recent = computed(() =>
  store.items.filter((t) => monthKey(t.date) === month.value).slice(0, 5),
)
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex items-center justify-between">
      <button class="btn btn-circle btn-ghost btn-sm" @click="month = addMonths(month, -1)">
        ❮
      </button>
      <h2 class="text-lg font-bold">{{ monthLabel(month) }}</h2>
      <button
        class="btn btn-circle btn-ghost btn-sm"
        :disabled="month >= currentMonth()"
        @click="month = addMonths(month, 1)"
      >
        ❯
      </button>
    </div>

    <div class="stats stats-vertical w-full bg-base-100 shadow sm:stats-horizontal">
      <div class="stat">
        <div class="stat-title">รายรับ</div>
        <div class="stat-value text-xl text-success">{{ formatMoney(totals.income) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">รายจ่าย</div>
        <div class="stat-value text-xl text-error">{{ formatMoney(totals.expense) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">คงเหลือ</div>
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
          <h3 class="card-title text-base">รายจ่ายตามหมวดหมู่</h3>
          <ExpenseDoughnut v-if="byCategory.length" :data="byCategory" />
          <p v-else class="py-8 text-center text-sm opacity-60">
            ยังไม่มีรายจ่ายในเดือนนี้
          </p>
        </div>
      </div>

      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <h3 class="card-title text-base">ย้อนหลัง 6 เดือน</h3>
          <MonthlyBarChart :data="sixMonths" />
        </div>
      </div>

      <div class="card bg-base-100 shadow">
        <div class="card-body">
          <div class="flex items-center justify-between">
            <h3 class="card-title text-base">รายการล่าสุด</h3>
            <router-link :to="{ name: 'transactions' }" class="link link-primary text-sm">
              ดูทั้งหมด
            </router-link>
          </div>
          <p v-if="!recent.length" class="py-4 text-center text-sm opacity-60">
            ยังไม่มีรายการในเดือนนี้
          </p>
          <ul v-else class="divide-y divide-base-200">
            <li v-for="t in recent" :key="t.id" class="flex items-center gap-3 py-2">
              <span class="text-xl">{{ categoryById(t.category).icon }}</span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium">
                  {{ t.note || categoryById(t.category).label }}
                </p>
                <p class="text-xs opacity-60">
                  {{ categoryById(t.category).label }}<template v-if="t.time"> · {{ t.time }} น.</template>
                </p>
              </div>
              <span
                class="text-sm font-semibold"
                :class="t.type === 'income' ? 'text-success' : 'text-error'"
              >
                {{ t.type === 'income' ? '+' : '-' }}{{ formatMoney(t.amount) }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </div>
</template>
