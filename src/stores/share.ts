import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * เก็บรูปสลิปที่ถูกแชร์เข้ามาผ่าน Web Share Target ชั่วคราว
 * App.vue ดึงจาก cache ของ service worker มาใส่ที่นี่ แล้ว TransactionsView
 * จะเปิดฟอร์มเพิ่มรายการพร้อมรูปให้อัตโนมัติ
 */
export const useShareStore = defineStore('share', () => {
  const pendingSlipDataUrl = ref('')

  function setPendingSlip(dataUrl: string) {
    pendingSlipDataUrl.value = dataUrl
  }

  function consume(): string {
    const value = pendingSlipDataUrl.value
    pendingSlipDataUrl.value = ''
    return value
  }

  return { pendingSlipDataUrl, setPendingSlip, consume }
})
