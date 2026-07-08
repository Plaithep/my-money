<script setup lang="ts">
import { computed } from 'vue'
import { Bar } from 'vue-chartjs'
import {
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
  type TooltipItem,
} from 'chart.js'
import { monthLabel } from '../lib/dates'
import { formatMoney } from '../lib/money'

Chart.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend)

const props = defineProps<{
  data: { month: string; income: number; expense: number }[]
}>()

const chartData = computed(() => ({
  labels: props.data.map((d) => monthLabel(d.month, true)),
  datasets: [
    {
      label: 'รายรับ',
      data: props.data.map((d) => d.income),
      backgroundColor: '#059669',
      borderRadius: 4,
    },
    {
      label: 'รายจ่าย',
      data: props.data.map((d) => d.expense),
      backgroundColor: '#ef4444',
      borderRadius: 4,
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
        label: (ctx: TooltipItem<'bar'>) =>
          ` ${ctx.dataset.label}: ${formatMoney(ctx.parsed.y ?? 0)}`,
      },
    },
  },
  scales: {
    y: { beginAtZero: true },
  },
}
</script>

<template>
  <div class="h-64">
    <Bar :data="chartData" :options="options" />
  </div>
</template>
