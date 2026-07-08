<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { categoriesOf } from '../lib/categories'
import { nowTimeStr, todayStr } from '../lib/dates'
import { fileToCompressedDataUrl } from '../lib/image'
import { scanSlip } from '../services/slipScanner'
import type { TransactionType } from '../types'
import type { NewTransaction } from '../stores/transactions'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  close: []
  save: [tx: NewTransaction]
}>()

const type = ref<TransactionType>('expense')
const amount = ref<number | null>(null)
const category = ref('')
const note = ref('')
const date = ref(todayStr())
const time = ref(nowTimeStr())
const imageData = ref('')
const saving = ref(false)
const scanning = ref(false)
const scanMessage = ref('')
const errorMsg = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const categories = computed(() => categoriesOf(type.value))

watch(type, () => {
  category.value = categories.value[0]?.id ?? ''
})

watch(
  () => props.open,
  (open) => {
    if (open) {
      type.value = 'expense'
      amount.value = null
      category.value = categoriesOf('expense')[0].id
      note.value = ''
      date.value = todayStr()
      time.value = nowTimeStr()
      imageData.value = ''
      scanMessage.value = ''
      errorMsg.value = ''
    }
  },
)

async function onFileSelected(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (fileInput.value) fileInput.value.value = ''
  if (!file) return

  scanMessage.value = ''
  errorMsg.value = ''
  scanning.value = true
  try {
    imageData.value = await fileToCompressedDataUrl(file)
  } catch {
    scanning.value = false
    errorMsg.value = 'อ่านไฟล์รูปไม่สำเร็จ'
    return
  }

  // แนบรูปได้แล้ว ต่อไปลองอ่านข้อมูลจากสลิปด้วย AI
  try {
    const slip = await scanSlip(imageData.value)
    type.value = 'expense'
    if (slip.amount) amount.value = slip.amount
    if (slip.date) date.value = slip.date
    if (slip.time) time.value = slip.time
    if (slip.note) note.value = slip.note
    if (slip.category) category.value = slip.category
    scanMessage.value = slip.amount
      ? '✅ อ่านข้อมูลจากสลิปแล้ว เช็คความถูกต้องก่อนบันทึก'
      : 'อ่านยอดเงินจากรูปไม่ได้ กรอกเองได้เลย (รูปยังแนบอยู่)'
  } catch {
    scanMessage.value = 'สแกนไม่สำเร็จ กรอกข้อมูลเองได้เลย (รูปยังแนบอยู่)'
  } finally {
    scanning.value = false
  }
}

function removeImage() {
  imageData.value = ''
  scanMessage.value = ''
}

async function save() {
  errorMsg.value = ''
  if (!amount.value || amount.value <= 0) {
    errorMsg.value = 'กรุณาใส่จำนวนเงินให้ถูกต้อง'
    return
  }
  saving.value = true
  try {
    emit('save', {
      type: type.value,
      amount: amount.value,
      category: category.value,
      note: note.value.trim(),
      date: date.value,
      ...(time.value ? { time: time.value } : {}),
      ...(imageData.value ? { imageData: imageData.value } : {}),
    })
    emit('close')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <dialog class="modal modal-bottom sm:modal-middle" :open="open">
    <div class="modal-box">
      <h3 class="mb-4 text-lg font-bold">เพิ่มรายการ</h3>

      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        capture="environment"
        class="hidden"
        @change="onFileSelected"
      />

      <div v-if="!imageData" class="mb-4">
        <button
          class="btn btn-outline btn-primary w-full"
          :disabled="scanning"
          @click="fileInput?.click()"
        >
          📷 ถ่ายรูป / แนบสลิป ให้กรอกอัตโนมัติ
        </button>
      </div>
      <div v-else class="mb-4 flex items-center gap-3 rounded-lg bg-base-200 p-2">
        <img :src="imageData" alt="สลิป" class="h-16 w-16 rounded object-cover" />
        <div class="min-w-0 flex-1 text-sm">
          <span v-if="scanning" class="flex items-center gap-2">
            <span class="loading loading-spinner loading-sm"></span>
            กำลังอ่านข้อมูลจากสลิป...
          </span>
          <span v-else>{{ scanMessage || 'แนบรูปแล้ว' }}</span>
        </div>
        <button class="btn btn-circle btn-ghost btn-xs" :disabled="scanning" @click="removeImage">
          ✕
        </button>
      </div>

      <div class="join mb-4 w-full">
        <button
          class="btn join-item flex-1"
          :class="type === 'expense' ? 'btn-error text-white' : 'btn-ghost bg-base-200'"
          @click="type = 'expense'"
        >
          รายจ่าย
        </button>
        <button
          class="btn join-item flex-1"
          :class="type === 'income' ? 'btn-success text-white' : 'btn-ghost bg-base-200'"
          @click="type = 'income'"
        >
          รายรับ
        </button>
      </div>

      <div class="flex flex-col gap-3">
        <label class="form-control">
          <span class="label-text mb-1">จำนวนเงิน (บาท)</span>
          <input
            v-model.number="amount"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            class="input input-bordered w-full text-lg"
          />
        </label>

        <label class="form-control">
          <span class="label-text mb-1">หมวดหมู่</span>
          <select v-model="category" class="select select-bordered w-full">
            <option v-for="c in categories" :key="c.id" :value="c.id">
              {{ c.icon }} {{ c.label }}
            </option>
          </select>
        </label>

        <div class="grid grid-cols-2 gap-3">
          <label class="form-control">
            <span class="label-text mb-1">วันที่</span>
            <input v-model="date" type="date" class="input input-bordered w-full" />
          </label>
          <label class="form-control">
            <span class="label-text mb-1">เวลา</span>
            <input v-model="time" type="time" class="input input-bordered w-full" />
          </label>
        </div>

        <label class="form-control">
          <span class="label-text mb-1">บันทึกช่วยจำ (ไม่บังคับ)</span>
          <input
            v-model="note"
            type="text"
            placeholder="เช่น ข้าวมันไก่"
            class="input input-bordered w-full"
          />
        </label>

        <p v-if="errorMsg" class="text-sm text-error">{{ errorMsg }}</p>
      </div>

      <div class="modal-action">
        <button class="btn btn-ghost" @click="emit('close')">ยกเลิก</button>
        <button class="btn btn-primary" :disabled="saving || scanning" @click="save">
          <span v-if="saving" class="loading loading-spinner loading-sm"></span>
          บันทึก
        </button>
      </div>
    </div>
    <div class="modal-backdrop" @click="emit('close')"></div>
  </dialog>
</template>
