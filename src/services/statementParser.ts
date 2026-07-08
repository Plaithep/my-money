import { GoogleAIBackend, getAI, getGenerativeModel } from 'firebase/ai'
import { app } from '../firebase'
import type { EntryType } from '../types'
import { dataUrlParts } from '../lib/image'

export interface ParsedTransaction {
  amount: number
  date: string
  time?: string
  type: EntryType
  note: string
  suggestedCategory: string
}

export interface StatementParseResult {
  transactions: ParsedTransaction[]
}

function buildParserPrompt(): string {
  return `คุณคือ AI สำหรับวิเคราะห์และแปลงข้อความแจ้งเตือนธุรกรรมการเงินจากธนาคารไทย (เช่น SMS แจ้งเตือน หรือข้อความคัดลอกจากหน้าประวัติธุรกรรมแอปธนาคารต่างๆ) ให้เป็นโครงสร้างข้อมูล JSON

โปรดอ่านข้อความที่ให้มา แล้วสกัดรายการธุรกรรมทั้งหมดออกมา ตอบเป็น JSON ตามโครงสร้างนี้เท่านั้น:
{
  "transactions": [
    {
      "amount": ยอดเงินเป็นตัวเลข (number),
      "date": "วันที่ทำรายการแบบ YYYY-MM-DD (เช่น 2026-07-08 แปลงปี พ.ศ. หรือ ปี พ.ศ. ย่อ เช่น 69 ให้เป็นปี ค.ศ. ค.ศ. 2026 เสมอ)",
      "time": "เวลาทำรายการแบบ HH:mm (24 ชั่วโมง) ถ้ามี",
      "type": "income" (ถ้ารับเงิน/เงินเข้า) หรือ "expense" (ถ้าจ่ายเงิน/โอนออก/ถอนเงิน),
      "note": "คำอธิบายสั้นๆ เช่น ชื่อผู้รับโอน ชื่อร้าน หรือประเภทธุรกรรม (เช่น ถอนเงินสด, โอนเข้า)",
      "suggestedCategory": "เดา id หมวดหมู่ที่เหมาะสมที่สุด (เช่น food, transport, housing, shopping, entertainment, health, bills, education, travel, salary, bonus, investment, other-expense, other-income)"
    }
  ]
}

หากข้อความไม่มีข้อมูลธุรกรรมที่ชัดเจน ให้ตอบ {"transactions": []}
ตอบข้อมูลเป็น JSON เท่านั้น ห้ามใส่ข้อความอธิบายใดๆ นอกเหนือจาก JSON`
}

export async function parseStatementText(text: string): Promise<StatementParseResult> {
  try {
    const ai = getAI(app, { backend: new GoogleAIBackend() })
    const model = getGenerativeModel(ai, {
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    })

    const result = await model.generateContent([
      { text: buildParserPrompt() },
      { text: `ข้อความธุรกรรมที่จะให้วิเคราะห์:\n${text}` },
    ])

    const jsonText = result.response.text()
    return JSON.parse(jsonText) as StatementParseResult
  } catch (error) {
    console.error('Failed to parse statement text:', error)
    return { transactions: [] }
  }
}

export async function parseStatementImage(imageDataUrl: string): Promise<StatementParseResult> {
  try {
    const { mimeType, base64 } = dataUrlParts(imageDataUrl)
    const ai = getAI(app, { backend: new GoogleAIBackend() })
    const model = getGenerativeModel(ai, {
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    })

    const result = await model.generateContent([
      { inlineData: { mimeType, data: base64 } },
      { text: buildParserPrompt() },
      { text: 'โปรดอ่านข้อมูลรายการธุรกรรมทั้งหมดที่ปรากฏอยู่ในรูปภาพนี้ แล้วแปลงเป็นรายการธุรกรรมตามรูปแบบ JSON' }
    ])

    const jsonText = result.response.text()
    return JSON.parse(jsonText) as StatementParseResult
  } catch (error) {
    console.error('Failed to parse statement image:', error)
    return { transactions: [] }
  }
}
