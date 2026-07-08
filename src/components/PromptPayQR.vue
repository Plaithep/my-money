<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import QRCode from 'qrcode'
import { generatePromptPayPayload, isValidPromptPayId } from '../lib/promptpay'

const props = defineProps<{
  promptPayId: string
  amount?: number | null
  size?: number
}>()

const dataUrl = ref('')
const errorMsg = ref('')

watchEffect(async () => {
  errorMsg.value = ''
  dataUrl.value = ''
  if (!isValidPromptPayId(props.promptPayId)) {
    errorMsg.value = 'invalid'
    return
  }
  try {
    const payload = generatePromptPayPayload(props.promptPayId, props.amount)
    dataUrl.value = await QRCode.toDataURL(payload, {
      width: props.size ?? 220,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
  } catch {
    errorMsg.value = 'invalid'
  }
})
</script>

<template>
  <div class="flex flex-col items-center">
    <img
      v-if="dataUrl"
      :src="dataUrl"
      alt="PromptPay QR"
      class="rounded-lg bg-white p-2"
      :width="size ?? 220"
      :height="size ?? 220"
    />
    <div
      v-else-if="errorMsg"
      class="flex items-center justify-center rounded-lg bg-base-200 text-sm opacity-60"
      :style="{ width: `${size ?? 220}px`, height: `${size ?? 220}px` }"
    >
      <slot name="error">—</slot>
    </div>
  </div>
</template>
