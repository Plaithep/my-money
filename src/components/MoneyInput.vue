<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

/**
 * ช่องกรอกจำนวนเงินที่คิดเลขได้ในตัว (Inline Calculator)
 * ใส่ตัวคั่นหลักพันให้อัตโนมัติในโหมดปกติ (1,000.50)
 * และอนุญาตให้พิมพ์สูตรคณิตศาสตร์ได้ (เช่น 100+50-20) โดยคำนวณแบบ Live
 */
defineOptions({
  inheritAttrs: false
})

const props = defineProps<{
  modelValue: number | null | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const inputRef = useTemplateRef<HTMLInputElement>('inputRef')
const display = ref('')

/** ใส่ comma คั่นหลักพันเฉพาะส่วนจำนวนเต็ม */
function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function toDisplay(value: number | null): string {
  if (value == null || Number.isNaN(value)) return ''
  const [intPart, decPart] = String(value).split('.')
  return groupThousands(intPart) + (decPart != null ? '.' + decPart : '')
}

function parse(text: string): number | null {
  const cleaned = text.replace(/,/g, '')
  if (cleaned === '' || cleaned === '.') return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

/** คำนวณสูตรคณิตศาสตร์แบบปลอดภัย */
function evaluateExpression(expr: string): number | null {
  // ลบ comma และช่องว่างออกทั้งหมด
  const clean = expr.replace(/,/g, '').replace(/\s+/g, '')
  // อนุญาตเฉพาะ ตัวเลข, ทศนิยม, เครื่องหมาย +, -, *, /, (, ) เท่านั้น ป้องกันการรันโค้ดประสงค์ร้าย
  if (!/^[0-9.+\-*/()]+$/.test(clean)) return null
  try {
    const fn = new Function(`return (${clean})`)
    const result = fn()
    return typeof result === 'number' && Number.isFinite(result) ? Number(result.toFixed(2)) : null
  } catch {
    return null
  }
}

/** แสดงผลลัพธ์แบบ Live เมื่อพิมพ์สูตร */
const liveResult = computed(() => {
  const text = display.value.trim()
  if (!text) return null
  // หากมีตัวดำเนินการคิดเลข
  if (/[\+\-\*\/]/.test(text)) {
    let expr = text
    // ตัดเครื่องหมายตัวท้ายสุดออก หากพิมพ์ค้างอยู่ เช่น "100 +" -> "100"
    while (expr && /[\+\-\*\/]$/.test(expr)) {
      expr = expr.slice(0, -1)
    }
    if (!expr) return null
    return evaluateExpression(expr)
  }
  return null
})

/** ใช้ผลลัพธ์ที่คำนวณได้ */
function applyResult() {
  if (liveResult.value !== null) {
    const val = liveResult.value
    display.value = toDisplay(val)
    emit('update:modelValue', val)
  }
}

/** จัดรูปแบบข้อความดิบ: ถ้าอยู่ในโหมดคิดเลขจะยังไม่ใส่ comma คั่นหลักพัน เพื่อไม่ให้พิมพ์สะดุด */
function formatRaw(raw: string): string {
  if (/[\+\-\*\/]/.test(raw)) {
    return raw.replace(/[^\d.+\-*/()]/g, '')
  }
  let cleaned = raw.replace(/[^\d.]/g, '')
  const firstDot = cleaned.indexOf('.')
  if (firstDot !== -1) {
    cleaned =
      cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '')
  }
  const [intPart, decPart] = cleaned.split('.')
  let out = groupThousands(intPart ?? '')
  if (decPart !== undefined) out += '.' + decPart.slice(0, 2)
  return out
}

// อัปเดต display เมื่อค่าจากภายนอกเปลี่ยน (หลีกเลี่ยงการอัปเดตทับขณะผู้ใช้กำลังโฟกัสเพื่อความต่อเนื่องในการพิมพ์สูตร)
watch(
  () => props.modelValue,
  (v) => {
    const isFocused = inputRef.value && document.activeElement === inputRef.value
    if (!isFocused || v == null || v === 0) {
      display.value = toDisplay(v ?? null)
    }
  },
  { immediate: true },
)

async function onInput(event: Event) {
  const el = event.target as HTMLInputElement
  const oldValue = el.value
  const oldCursor = el.selectionStart ?? oldValue.length
  const digitsBeforeCursor = oldValue.slice(0, oldCursor).replace(/\D/g, '').length

  const formatted = formatRaw(oldValue)
  display.value = formatted

  // ส่งผลลัพธ์ Live หรือ fallback ไปที่การ parse ปกติ
  const res = liveResult.value
  if (res !== null) {
    emit('update:modelValue', res)
  } else {
    emit('update:modelValue', parse(formatted))
  }

  await nextTick()
  const input = inputRef.value
  if (!input) return
  
  let seen = 0
  let pos = formatted.length
  for (let i = 0; i < formatted.length; i++) {
    if (/[\d+\-*/()]/.test(formatted[i])) seen++
    if (seen >= digitsBeforeCursor) {
      pos = i + 1
      break
    }
  }
  if (digitsBeforeCursor === 0) pos = 0
  input.setSelectionRange(pos, pos)
}

function onBlur() {
  if (liveResult.value !== null) {
    applyResult()
  } else {
    display.value = toDisplay(parse(display.value))
  }
}

function onEnter(event: KeyboardEvent) {
  if (liveResult.value !== null) {
    applyResult()
    event.preventDefault()
  }
}
</script>

<template>
  <div class="relative w-full flex items-center">
    <input
      ref="inputRef"
      :value="display"
      type="text"
      inputmode="text"
      @input="onInput"
      @blur="onBlur"
      @keydown.enter="onEnter"
      placeholder="0.00"
      v-bind="$attrs"
      class="input input-bordered w-full font-sans pr-20"
    />
    <button
      v-if="liveResult !== null"
      type="button"
      class="absolute right-2 btn btn-xs btn-primary font-mono select-none px-2 shadow-sm z-10"
      @click="applyResult"
      title="คลิกเพื่อคำนวณ"
    >
      = {{ toDisplay(liveResult) }}
    </button>
  </div>
</template>
