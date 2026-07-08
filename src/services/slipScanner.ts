import { GoogleAIBackend, getAI, getGenerativeModel } from 'firebase/ai'
import { app } from '../firebase'
import { categoriesOf, categoryLabel } from '../lib/categories'
import { dataUrlParts } from '../lib/image'
import { parseSlipResponse, type SlipData } from '../lib/slip'
import type { Category } from '../types'

function buildPrompt(expenseCategories: Category[]): string {
  const categories = expenseCategories
    .map((c) => `- ${c.id}: ${categoryLabel(c, (key) => key)}`)
    .join('\n')
  return `รูปนี้คือสลิปโอนเงิน/ใบเสร็จของไทย อ่านข้อมูลแล้วตอบเป็น JSON เท่านั้น รูปแบบ:
{"amount": ยอดเงินเป็นตัวเลข, "date": "วันที่ทำรายการแบบ YYYY-MM-DD (แปลงปี พ.ศ. เป็น ค.ศ.)", "time": "เวลาทำรายการแบบ HH:mm (24 ชั่วโมง)", "merchant": "ชื่อร้านหรือผู้รับเงินสั้น ๆ", "category": "id หมวดหมู่ที่เดาจากชื่อร้าน"}

category ต้องเป็นค่าใดค่าหนึ่งจากนี้เท่านั้น (ถ้าเดาไม่ได้ให้ใช้ null):
${categories}

ถ้าอ่านค่าไหนไม่ได้ ให้ใส่ null ห้ามเดายอดเงิน`
}

function normalizeScanError(error: unknown): Error {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  const lower = message.toLowerCase()

  if (lower.includes('401') || lower.includes('unauth')) {
    return new Error(
      'SCAN_AUTH_401: Firebase AI Logic ปฏิเสธคำขอ (401) มักเกิดจากเปิด App Check enforcement แต่ยังไม่ได้ตั้งค่า VITE_FIREBASE_APPCHECK_SITE_KEY หรือเปิด authenticated-users mode แล้ว session login ไม่ผ่าน',
    )
  }

  return error instanceof Error ? error : new Error('SCAN_UNKNOWN')
}

/** ส่งรูปสลิปให้ Gemini (ผ่าน Firebase AI Logic) แล้วดึงยอดเงิน/วันที่/ร้านค้า */
export async function scanSlip(
  imageDataUrl: string,
  expenseCategories: Category[] = categoriesOf('expense'),
): Promise<SlipData> {
  try {
    const { mimeType, base64 } = dataUrlParts(imageDataUrl)
    const ai = getAI(app, { backend: new GoogleAIBackend() })
    const model = getGenerativeModel(ai, {
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    })
    const result = await model.generateContent([
      { inlineData: { mimeType, data: base64 } },
      { text: buildPrompt(expenseCategories) },
    ])
    return parseSlipResponse(
      result.response.text(),
      expenseCategories.map((category) => category.id),
    )
  } catch (error) {
    throw normalizeScanError(error)
  }
}
