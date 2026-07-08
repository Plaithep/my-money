<script setup lang="ts">
import { computed } from 'vue'
import {
  Utensils,
  Bus,
  Home,
  ShoppingBag,
  Clapperboard,
  Activity,
  Receipt,
  GraduationCap,
  Plane,
  Box,
  Briefcase,
  Gift,
  Store,
  TrendingUp,
  Coins,
  HelpCircle
} from 'lucide-vue-next'

const props = defineProps<{
  name: string
  size?: number | string
  className?: string
}>()

const sizeNum = computed(() => {
  if (props.size === undefined) return 20
  return typeof props.size === 'number' ? props.size : parseInt(props.size, 10) || 20
})

const iconComponent = computed(() => {
  switch (props.name) {
    case 'Utensils': return Utensils
    case 'Bus': return Bus
    case 'Home': return Home
    case 'ShoppingBag': return ShoppingBag
    case 'Clapperboard': return Clapperboard
    case 'Pill':
    case 'Activity': return Activity
    case 'Receipt': return Receipt
    case 'GraduationCap': return GraduationCap
    case 'Plane': return Plane
    case 'Box': return Box
    case 'Briefcase': return Briefcase
    case 'Gift': return Gift
    case 'Store': return Store
    case 'TrendingUp': return TrendingUp
    case 'Coins': return Coins
    default: return HelpCircle
  }
})
</script>

<template>
  <component :is="iconComponent" :size="sizeNum" :class="className" />
</template>
