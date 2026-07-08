<script setup lang="ts">
import { computed } from 'vue'
import { Doughnut } from 'vue-chartjs'
import { ArcElement, Chart, Legend, Tooltip, type TooltipItem } from 'chart.js'
import { categoryLabel } from '../lib/categories'
import { formatMoney } from '../lib/money'
import { useCategoriesStore } from '../stores/categories'
import { useI18n } from 'vue-i18n'

Chart.register(ArcElement, Tooltip, Legend)

const categoriesStore = useCategoriesStore()
const { t } = useI18n()

const props = defineProps<{
  data: { category: string; amount: number }[]
}>()

const COLORS = [
  '#059669', '#0ea5e9', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

const chartData = computed(() => ({
  labels: props.data.map((d) => {
    const c = categoriesStore.findCategoryById(d.category)
    return `${c.icon} ${categoryLabel(c, t)}`
  }),
  datasets: [
    {
      data: props.data.map((d) => d.amount),
      backgroundColor: props.data.map((_, i) => COLORS[i % COLORS.length]),
      borderWidth: 0,
    },
  ],
}))

const options = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom' as const, labels: { boxWidth: 14 } },
    tooltip: {
      callbacks: {
        label: (ctx: TooltipItem<'doughnut'>) =>
          ` ${ctx.label}: ${formatMoney(ctx.parsed)}`,
      },
    },
  },
}
</script>

<template>
  <div class="h-72">
    <Doughnut :data="chartData" :options="options" />
  </div>
</template>
