import { GoogleAIBackend, getAI, getGenerativeModel } from 'firebase/ai'
import { app } from '../firebase'
import { dataUrlParts } from '../lib/image'

export interface ScannedReceiptItem {
  name: string
  price: number
  category: string
}

export interface ReceiptScanResult {
  items: ScannedReceiptItem[]
}

function buildPrompt(): string {
  return `รูปนี้คือใบเสร็จรับเงินหรือบิลค่าอาหาร/สินค้า โปรดอ่านรายละเอียดรายการเมนูหรือสินค้าทั้งหมดพร้อมราคาแต่ละรายการ
ตอบข้อมูลเป็น JSON เท่านั้นในรูปแบบต่อไปนี้:
{
  "items": [
    {
      "name": "ชื่อเมนูหรือชื่อสินค้าภาษาไทย (หรืออังกฤษตามใบเสร็จ)",
      "price": ราคาของสินค้าต่อหน่วยหรือราคารวมของสินค้านั้นเป็นตัวเลข (number/float) ห้ามใส่หน่วยเงิน,
      "category": "เดาหมวดหมู่สั้นๆ สำหรับสินค้าชิ้นนี้ (เช่น อาหาร, เครื่องดื่ม, เดินทาง, ช้อปปิ้ง, ท่องเที่ยว, บันเทิง, สุขภาพ, ที่พัก, ของหวาน)"
    }
  ]
}

โปรดระมัดระวัง:
1. ดึงข้อมูลรายการย่อยแยกกัน (เช่น ถ้ามี ข้าวกะเพรา และ ชาเขียว ให้แยกเป็น 2 รายการ)
2. ห้ามดึงค่า Service Charge หรือ Vat หรือ Total ยอดรวมมาเป็นรายการสินค้าปกติ
3. ตอบเฉพาะ JSON ห้ามใส่ข้อความอธิบายใดๆ นอกเหนือจาก JSON`
}

export async function scanReceipt(imageDataUrl: string): Promise<ReceiptScanResult> {
  try {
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

    const text = result.response.text()
    return JSON.parse(text) as ReceiptScanResult
  } catch (error) {
    console.error('Failed to scan receipt:', error)
    return { items: [] }
  }
}
