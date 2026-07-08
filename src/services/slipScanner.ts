import { GoogleAIBackend, getAI, getGenerativeModel } from 'firebase/ai'
import { app } from '../firebase'
import { categoriesOf } from '../lib/categories'
import { dataUrlParts } from '../lib/image'
import { parseSlipResponse, type SlipData } from '../lib/slip'

function buildPrompt(): string {
  const categories = categoriesOf('expense')
    .map((c) => `- ${c.id}: ${c.label}`)
    .join('\n')
  return `รูปนี้คือสลิปโอนเงิน/ใบเสร็จของไทย อ่านข้อมูลแล้วตอบเป็น JSON เท่านั้น รูปแบบ:
{"amount": ยอดเงินเป็นตัวเลข, "date": "วันที่ทำรายการแบบ YYYY-MM-DD (แปลงปี พ.ศ. เป็น ค.ศ.)", "time": "เวลาทำรายการแบบ HH:mm (24 ชั่วโมง)", "merchant": "ชื่อร้านหรือผู้รับเงินสั้น ๆ", "category": "id หมวดหมู่ที่เดาจากชื่อร้าน"}

category ต้องเป็นค่าใดค่าหนึ่งจากนี้เท่านั้น (ถ้าเดาไม่ได้ให้ใช้ null):
${categories}

ถ้าอ่านค่าไหนไม่ได้ ให้ใส่ null ห้ามเดายอดเงิน`
}

/** ส่งรูปสลิปให้ Gemini (ผ่าน Firebase AI Logic) แล้วดึงยอดเงิน/วันที่/ร้านค้า */
export async function scanSlip(imageDataUrl: string): Promise<SlipData> {
  const { mimeType, base64 } = dataUrlParts(imageDataUrl)
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    model: 'gemini-2.5-flash',
    generationConfig: { responseMimeType: 'application/json' },
  })
  const result = await model.generateContent([
    { inlineData: { mimeType, data: base64 } },
    { text: buildPrompt() },
  ])
  return parseSlipResponse(result.response.text())
}
