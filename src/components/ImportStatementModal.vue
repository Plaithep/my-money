<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseStatementText, parseStatementImage, type ParsedTransaction } from '../services/statementParser'
import { useAccountsStore } from '../stores/accounts'
import { useCategoriesStore } from '../stores/categories'
import { useTransactionsStore } from '../stores/transactions'
import { categoryLabel } from '../lib/categories'
import { fileToCompressedDataUrl } from '../lib/image'
import { X, Sparkles, Check, AlertCircle, Camera } from 'lucide-vue-next'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()
const accountsStore = useAccountsStore()
const categoriesStore = useCategoriesStore()
const transactionsStore = useTransactionsStore()

const textInput = ref('')
const parsing = ref(false)
const parsedItems = ref<(ParsedTransaction & { selected: boolean; accountId: string; categoryId: string })[]>([])
const hasParsed = ref(false)
const errorMsg = ref('')
const successMsg = ref('')
const imageInput = ref<HTMLInputElement | null>(null)
const imageData = ref('')

const accounts = computed(() => accountsStore.accounts)
const expenseCategories = computed(() => categoriesStore.expenseCategories)
const incomeCategories = computed(() => categoriesStore.incomeCategories)

function categoriesForType(type: 'income' | 'expense' | 'transfer') {
  return type === 'income' ? incomeCategories.value : expenseCategories.value
}

async function handleParse() {
  if (!textInput.value.trim()) return
  parsing.value = true
  errorMsg.value = ''
  successMsg.value = ''
  hasParsed.value = false
  parsedItems.value = []
  imageData.value = ''

  try {
    const result = await parseStatementText(textInput.value)
    if (result.transactions && result.transactions.length > 0) {
      const defaultAccountId = accounts.value[0]?.id || ''
      
      parsedItems.value = result.transactions.map((tx) => {
        // Find if suggested category is valid, otherwise set default
        const validCats = categoriesForType(tx.type as any)
        const matchedCat = validCats.find((c) => c.id === tx.suggestedCategory)
        const defaultCatId = validCats[0]?.id || (tx.type === 'income' ? 'other-income' : 'other-expense')

        return {
          ...tx,
          selected: true,
          accountId: defaultAccountId,
          categoryId: matchedCat ? matchedCat.id : defaultCatId,
        }
      })
      hasParsed.value = true
      successMsg.value = t('statementImporter.parse_success')
    } else {
      errorMsg.value = t('statementImporter.parse_fail')
    }
  } catch (err) {
    console.error(err)
    errorMsg.value = t('transactions.generic_error')
  } finally {
    parsing.value = false
  }
}

async function onFileSelected(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (imageInput.value) imageInput.value.value = ''
  if (!file) return
  parsing.value = true
  errorMsg.value = ''
  successMsg.value = ''
  hasParsed.value = false
  parsedItems.value = []

  try {
    imageData.value = await fileToCompressedDataUrl(file)
    const result = await parseStatementImage(imageData.value)
    if (result.transactions && result.transactions.length > 0) {
      const defaultAccountId = accounts.value[0]?.id || ''
      parsedItems.value = result.transactions.map((tx) => {
        const validCats = categoriesForType(tx.type as any)
        const matchedCat = validCats.find((c) => c.id === tx.suggestedCategory)
        const defaultCatId = validCats[0]?.id || (tx.type === 'income' ? 'other-income' : 'other-expense')
        return {
          ...tx,
          selected: true,
          accountId: defaultAccountId,
          categoryId: matchedCat ? matchedCat.id : defaultCatId,
        }
      })
      hasParsed.value = true
      successMsg.value = t('statementImporter.parse_success')
    } else {
      errorMsg.value = t('statementImporter.parse_fail')
    }
  } catch (err) {
    console.error(err)
    errorMsg.value = t('transactions.generic_error')
  } finally {
    parsing.value = false
  }
}

function clearImage() {
  imageData.value = ''
  errorMsg.value = ''
  successMsg.value = ''
}

async function handleImport() {
  const itemsToImport = parsedItems.value.filter((item) => item.selected)
  if (itemsToImport.length === 0) return

  parsing.value = true
  try {
    for (const item of itemsToImport) {
      await transactionsStore.add({
        type: item.type as any,
        amount: item.amount,
        category: item.categoryId,
        note: item.note,
        date: item.date,
        time: item.time || undefined,
        accountId: item.accountId,
      })
    }
    successMsg.value = `นำเข้าสำเร็จทั้งหมด ${itemsToImport.length} รายการ`
    textInput.value = ''
    parsedItems.value = []
    hasParsed.value = false
    setTimeout(() => {
      emit('close')
    }, 1500)
  } catch (err) {
    console.error(err)
    errorMsg.value = 'เกิดข้อผิดพลาดในการบันทึกข้อมูลธุรกรรม'
  } finally {
    parsing.value = false
  }
}

function handleClose() {
  textInput.value = ''
  parsedItems.value = []
  hasParsed.value = false
  errorMsg.value = ''
  successMsg.value = ''
  emit('close')
}
</script>

<template>
  <dialog class="modal modal-bottom sm:modal-middle" :open="open">
    <div class="modal-box font-sans max-w-2xl">
      <!-- Title -->
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-lg font-bold flex items-center gap-1.5 text-primary">
          <Sparkles class="w-5 h-5 text-warning fill-warning" />
          {{ t('statementImporter.title') }}
        </h3>
        <button class="btn btn-ghost btn-circle btn-sm" @click="handleClose">
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Instructions & Input TextArea -->
      <div v-if="!hasParsed" class="flex flex-col gap-3">
        <p class="text-xs opacity-75 leading-relaxed bg-base-200/50 p-2.5 rounded-lg border border-base-300">
          {{ t('statementImporter.desc') }}
        </p>

        <!-- Hidden Image Input -->
        <input
          ref="imageInput"
          type="file"
          accept="image/*"
          class="hidden"
          @change="onFileSelected"
        />

        <div class="flex gap-2">
          <button
            type="button"
            class="btn btn-outline btn-primary btn-sm flex-1 font-sans flex items-center justify-center gap-1.5"
            :disabled="parsing"
            @click="imageInput?.click()"
          >
            <Camera class="w-4 h-4" />
            ถ่ายรูปสลิป / อัปโหลดรูปภาพ
          </button>
        </div>

        <!-- Image preview card -->
        <div v-if="imageData" class="relative rounded-lg overflow-hidden border border-base-300 p-2 flex items-center gap-3 bg-base-200/50">
          <img :src="imageData" alt="สลิปนำเข้า" class="h-16 w-16 rounded object-cover border border-base-300" />
          <div class="min-w-0 flex-1 text-xs opacity-75">
            <span v-if="parsing" class="flex items-center gap-1.5 font-semibold text-primary">
              <span class="loading loading-spinner loading-xs"></span>
              กำลังวิเคราะห์ด้วย AI...
            </span>
            <span v-else class="text-success font-semibold">✓ แนบรูปภาพสำหรับการวิเคราะห์เรียบร้อยแล้ว</span>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-circle btn-xs text-error"
            :disabled="parsing"
            @click="clearImage"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Normal Text Input Area (only visible when not in image mode) -->
        <textarea
          v-if="!imageData"
          v-model="textInput"
          rows="6"
          :placeholder="t('statementImporter.textarea_placeholder')"
          class="textarea textarea-bordered w-full font-sans text-sm focus:textarea-primary"
          :disabled="parsing"
        ></textarea>

        <div v-if="errorMsg" class="alert alert-error text-xs py-2 flex items-center gap-1">
          <AlertCircle class="w-4 h-4" />
          {{ errorMsg }}
        </div>

        <!-- Text Parse Button (only visible when not in image mode) -->
        <button
          v-if="!imageData"
          class="btn btn-primary w-full flex items-center gap-1.5"
          :disabled="parsing || !textInput.trim()"
          @click="handleParse"
        >
          <span v-if="parsing" class="loading loading-spinner loading-xs"></span>
          <Sparkles v-else class="w-4 h-4 text-warning-content" />
          {{ parsing ? t('statementImporter.parsing') : t('statementImporter.parse_btn') }}
        </button>
      </div>

      <!-- Parse Results Table -->
      <div v-else class="flex flex-col gap-4">
        <div v-if="successMsg" class="alert alert-success text-xs py-2 flex items-center gap-1">
          <Check class="w-4 h-4" />
          {{ successMsg }}
        </div>

        <!-- Desktop view (Table) -->
        <div class="hidden sm:block overflow-x-auto max-h-[50vh] border border-base-200 rounded-lg">
          <table class="table table-xs w-full">
            <thead>
              <tr class="bg-base-200 text-base-content/70">
                <th class="w-8"></th>
                <th class="w-24">{{ t('statementImporter.col_date') }}</th>
                <th>{{ t('statementImporter.col_note') }}</th>
                <th class="w-20">{{ t('statementImporter.col_type') }}</th>
                <th class="w-20">{{ t('statementImporter.col_amount') }}</th>
                <th class="w-28">{{ t('statementImporter.col_account') }}</th>
                <th class="w-28">{{ t('statementImporter.col_category') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in parsedItems" :key="idx" class="hover:bg-base-200/40">
                <!-- Checkbox -->
                <td>
                  <input type="checkbox" v-model="item.selected" class="checkbox checkbox-primary checkbox-xs" />
                </td>
                <!-- Date -->
                <td>
                  <input type="date" v-model="item.date" class="input input-bordered input-xs w-full font-mono" />
                </td>
                <!-- Note -->
                <td>
                  <input type="text" v-model="item.note" class="input input-bordered input-xs w-full" />
                </td>
                <!-- Type -->
                <td>
                  <select v-model="item.type" class="select select-bordered select-xs w-full">
                    <option value="expense">{{ t('transactions.filter_expense') }}</option>
                    <option value="income">{{ t('transactions.filter_income') }}</option>
                  </select>
                </td>
                <!-- Amount -->
                <td>
                  <input type="number" v-model.number="item.amount" step="any" min="0" class="input input-bordered input-xs w-full text-right font-mono" />
                </td>
                <!-- Account -->
                <td>
                  <select v-model="item.accountId" class="select select-bordered select-xs w-full">
                    <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
                      {{ acc.name }}
                    </option>
                  </select>
                </td>
                <!-- Category -->
                <td>
                  <select v-model="item.categoryId" class="select select-bordered select-xs w-full">
                    <option v-for="cat in categoriesForType(item.type)" :key="cat.id" :value="cat.id">
                      {{ categoryLabel(cat, t) }}
                    </option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile view (Card stack) -->
        <div class="flex flex-col gap-3 sm:hidden max-h-[50vh] overflow-y-auto pr-1">
          <div
            v-for="(item, idx) in parsedItems"
            :key="idx"
            class="card bg-base-200/50 border border-base-300 p-3.5 flex flex-col gap-2.5 rounded-xl relative"
            :class="{ 'border-primary/50 bg-primary/5': item.selected }"
          >
            <!-- Card Header: Checkbox + Number -->
            <div class="flex items-center justify-between">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" v-model="item.selected" class="checkbox checkbox-primary checkbox-xs" />
                <span class="text-xs font-bold text-base-content/75">รายการที่ {{ idx + 1 }}</span>
              </label>
              <span class="badge badge-sm font-semibold uppercase font-sans py-1" :class="item.type === 'income' ? 'badge-success text-success-content' : 'badge-error text-error-content'">
                {{ item.type === 'income' ? t('transactions.filter_income') : t('transactions.filter_expense') }}
              </span>
            </div>

            <!-- Row 1: Date + Amount -->
            <div class="grid grid-cols-2 gap-2">
              <label class="form-control">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_date') }}</span>
                <input type="date" v-model="item.date" class="input input-bordered input-sm w-full font-mono text-xs px-2" />
              </label>
              <label class="form-control">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_amount') }}</span>
                <input type="number" v-model.number="item.amount" step="any" min="0" class="input input-bordered input-sm w-full font-mono text-xs text-right px-2" />
              </label>
            </div>

            <!-- Row 2: Note + Type -->
            <div class="grid grid-cols-3 gap-2">
              <label class="form-control col-span-2">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_note') }}</span>
                <input type="text" v-model="item.note" class="input input-bordered input-sm w-full text-xs px-2" />
              </label>
              <label class="form-control col-span-1">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_type') }}</span>
                <select v-model="item.type" class="select select-bordered select-sm w-full text-xs px-1">
                  <option value="expense">{{ t('transactions.filter_expense') }}</option>
                  <option value="income">{{ t('transactions.filter_income') }}</option>
                </select>
              </label>
            </div>

            <!-- Row 3: Account + Category -->
            <div class="grid grid-cols-2 gap-2">
              <label class="form-control">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_account') }}</span>
                <select v-model="item.accountId" class="select select-bordered select-sm w-full text-xs px-1">
                  <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
                    {{ acc.name }}
                  </option>
                </select>
              </label>
              <label class="form-control">
                <span class="label-text text-xxs font-bold mb-0.5">{{ t('statementImporter.col_category') }}</span>
                <select v-model="item.categoryId" class="select select-bordered select-sm w-full text-xs px-1">
                  <option v-for="cat in categoriesForType(item.type)" :key="cat.id" :value="cat.id">
                    {{ categoryLabel(cat, t) }}
                  </option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <div v-if="errorMsg" class="alert alert-error text-xs py-2 flex items-center gap-1">
          <AlertCircle class="w-4 h-4" />
          {{ errorMsg }}
        </div>

        <div class="flex gap-2">
          <button class="btn btn-ghost flex-1" :disabled="parsing" @click="hasParsed = false">
            ย้อนกลับ
          </button>
          <button
            class="btn btn-primary flex-1 flex items-center gap-1.5"
            :disabled="parsing || parsedItems.filter(i => i.selected).length === 0"
            @click="handleImport"
          >
            <span v-if="parsing" class="loading loading-spinner loading-xs"></span>
            {{ t('statementImporter.import_btn', { count: parsedItems.filter(i => i.selected).length }) }}
          </button>
        </div>
      </div>
    </div>
    <div class="modal-backdrop" @click="handleClose"></div>
  </dialog>
</template>
