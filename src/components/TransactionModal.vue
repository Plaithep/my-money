<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { categoryLabel } from '../lib/categories'
import { nowTimeStr, todayStr } from '../lib/dates'
import { fileToCompressedDataUrl } from '../lib/image'
import { scanSlip } from '../services/slipScanner'
import type { Transaction, TransactionType } from '../types'
import type { NewTransaction } from '../stores/transactions'
import { useI18n } from 'vue-i18n'
import { Camera, X } from 'lucide-vue-next'
import { useAccountsStore } from '../stores/accounts'
import { useCategoriesStore } from '../stores/categories'

const props = defineProps<{
  open: boolean
  transaction?: Transaction | null
  onSave?: (tx: NewTransaction) => Promise<void> | void
}>()
const emit = defineEmits<{
  close: []
}>()

const accountsStore = useAccountsStore()
const categoriesStore = useCategoriesStore()

const type = ref<TransactionType>('expense')
const amount = ref<number | null>(null)
const category = ref('')
const note = ref('')
const date = ref(todayStr())
const time = ref(nowTimeStr())
const accountId = ref('')
const imageData = ref('')
const saving = ref(false)
const scanning = ref(false)
const scanMessage = ref('')
const errorMsg = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const { t } = useI18n()

const categories = computed(() => categoriesStore.categoriesOfType(type.value))

function defaultCategoryId(typeValue: TransactionType): string {
  return categoriesStore.categoriesOfType(typeValue)[0]?.id
    ?? (typeValue === 'expense' ? 'other-expense' : 'other-income')
}

watch(type, () => {
  category.value = defaultCategoryId(type.value)
})

watch(
  () => props.open,
  (open) => {
    if (open) {
      if (props.transaction) {
        type.value = props.transaction.type
        amount.value = props.transaction.amount
        category.value = props.transaction.category
        note.value = props.transaction.note
        date.value = props.transaction.date
        time.value = props.transaction.time || ''
        accountId.value = props.transaction.accountId || accountsStore.accounts[0]?.id || ''
        imageData.value = props.transaction.imageData || ''
        scanMessage.value = props.transaction.imageData ? t('transactions.remove_image') || 'แนบรูปแล้ว' : ''
        errorMsg.value = ''
      } else {
        type.value = 'expense'
        amount.value = null
        category.value = defaultCategoryId('expense')
        note.value = ''
        date.value = todayStr()
        time.value = nowTimeStr()
        accountId.value = accountsStore.accounts[0]?.id || ''
        imageData.value = ''
        scanMessage.value = ''
        errorMsg.value = ''
      }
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
    errorMsg.value = t('transactions.file_error')
    return
  }

  // แนบรูปได้แล้ว ต่อไปลองอ่านข้อมูลจากสลิปด้วย AI
  try {
    const slip = await scanSlip(imageData.value, categoriesStore.expenseCategories)
    type.value = 'expense'
    if (slip.amount) amount.value = slip.amount
    if (slip.date) date.value = slip.date
    if (slip.time) time.value = slip.time
    if (slip.note) note.value = slip.note
    if (slip.category) category.value = slip.category
    scanMessage.value = slip.amount
      ? t('transactions.scan_success')
      : t('transactions.scan_fail')
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    scanMessage.value = message.includes('SCAN_AUTH_401')
      ? t('transactions.scan_auth_error')
      : t('transactions.scan_fail')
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
    errorMsg.value = t('groupDetail.amount_error') || 'กรุณาใส่จำนวนเงินให้ถูกต้อง'
    return
  }
  saving.value = true
  try {
    const payload: NewTransaction = {
      type: type.value,
      amount: amount.value,
      category: category.value,
      note: note.value.trim(),
      date: date.value,
      ...(accountId.value ? { accountId: accountId.value } : {}),
      ...(time.value ? { time: time.value } : {}),
      ...(imageData.value ? { imageData: imageData.value } : {}),
    }
    if (props.onSave) {
      await props.onSave(payload)
    }
    emit('close')
  } catch {
    errorMsg.value = t('transactions.generic_error') || 'บันทึกรายการไม่สำเร็จ'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <dialog class="modal modal-bottom sm:modal-middle" :open="open">
    <div class="modal-box font-sans">
      <h3 class="mb-4 text-lg font-bold">
        {{ transaction ? t('transactions.edit_transaction') : t('transactions.add_transaction') }}
      </h3>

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
          class="btn btn-outline btn-primary w-full flex items-center justify-center gap-2 font-sans"
          :disabled="scanning"
          @click="fileInput?.click()"
        >
          <Camera class="w-4 h-4" />
          {{ t('transactions.image_upload') }}
        </button>
      </div>
      <div v-else class="mb-4 flex items-center gap-3 rounded-lg bg-base-200 p-2">
        <img :src="imageData" alt="สลิป" class="h-16 w-16 rounded object-cover" />
        <div class="min-w-0 flex-1 text-sm">
          <span v-if="scanning" class="flex items-center gap-2">
            <span class="loading loading-spinner loading-sm"></span>
            {{ t('transactions.scanning') }}
          </span>
          <span v-else>{{ scanMessage || t('transactions.remove_image') }}</span>
        </div>
        <button class="btn btn-circle btn-ghost btn-xs flex items-center justify-center" :disabled="scanning" @click="removeImage">
          <X class="w-4 h-4 text-error" />
        </button>
      </div>

      <div class="join mb-4 w-full">
        <button
          class="btn join-item flex-1 font-sans"
          :class="type === 'expense' ? 'btn-error text-white' : 'btn-ghost bg-base-200'"
          @click="type = 'expense'"
        >
          {{ t('transactions.filter_expense') }}
        </button>
        <button
          class="btn join-item flex-1 font-sans"
          :class="type === 'income' ? 'btn-success text-white' : 'btn-ghost bg-base-200'"
          @click="type = 'income'"
        >
          {{ t('transactions.filter_income') }}
        </button>
      </div>

      <div class="flex flex-col gap-3">
        <label class="form-control">
          <span class="label-text mb-1 font-sans">{{ t('transactions.amount') }}</span>
          <input
            v-model.number="amount"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            class="input input-bordered w-full text-lg font-sans"
          />
        </label>

        <label class="form-control">
            <span class="label-text mb-1 font-sans">{{ t('transactions.category') }}</span>
          <select v-model="category" class="select select-bordered w-full font-sans">
            <option v-for="c in categories" :key="c.id" :value="c.id">
              {{ categoryLabel(c, t) }}
            </option>
          </select>
        </label>

        <label class="form-control" v-if="accountsStore.accounts.length > 0">
          <span class="label-text mb-1 font-sans">{{ t('transactions.account') || 'กระเป๋าเงิน / บัญชี' }}</span>
          <select v-model="accountId" class="select select-bordered w-full font-sans">
            <option v-for="acc in accountsStore.accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
        </label>

        <div class="grid grid-cols-2 gap-3">
          <label class="form-control">
            <span class="label-text mb-1 font-sans">{{ t('transactions.date') }}</span>
            <input v-model="date" type="date" class="input input-bordered w-full font-sans" />
          </label>
          <label class="form-control">
            <span class="label-text mb-1 font-sans">{{ t('transactions.time') }}</span>
            <input v-model="time" type="time" class="input input-bordered w-full font-sans" />
          </label>
        </div>

        <label class="form-control">
          <span class="label-text mb-1 font-sans">{{ t('transactions.note') }}</span>
          <input
            v-model="note"
            type="text"
            :placeholder="t('transactions.note_placeholder')"
            class="input input-bordered w-full font-sans"
          />
        </label>

        <p v-if="errorMsg" class="text-sm text-error font-sans">{{ errorMsg }}</p>
      </div>

      <div class="modal-action">
        <button class="btn btn-ghost font-sans" @click="emit('close')">{{ t('transactions.cancel') }}</button>
        <button class="btn btn-primary font-sans" :disabled="saving || scanning" @click="save">
          <span v-if="saving" class="loading loading-spinner loading-sm"></span>
          {{ t('transactions.save') }}
        </button>
      </div>
    </div>
    <div class="modal-backdrop" @click="emit('close')"></div>
  </dialog>
</template>
