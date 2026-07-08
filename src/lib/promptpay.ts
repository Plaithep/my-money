import { toSatang } from './money'

/**
 * สร้าง payload มาตรฐาน EMVCo สำหรับ PromptPay QR (พร้อมเพย์)
 * ที่แอปธนาคารไทยสแกนแล้วโอนเงินได้ทันที — คำนวณฝั่ง client ล้วน ไม่ต้องมี backend
 *
 * รองรับ proxy 3 แบบ:
 * - เบอร์มือถือ 10 หลัก เช่น 0812345678
 * - เลขบัตรประชาชน 13 หลัก
 * - เลขกระเป๋าเงิน (e-Wallet ID) 15 หลัก
 */

/** ประกอบ field แบบ TLV: id (2 หลัก) + length (2 หลัก) + value */
function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0')
  return `${id}${len}${value}`
}

/** เอาเฉพาะตัวเลขออกจาก string (ตัดขีด เว้นวรรค ฯลฯ) */
function digitsOnly(input: string): string {
  return input.replace(/\D/g, '')
}

/** ตรวจว่าเป็น PromptPay ID ที่ใช้ได้ไหม (เบอร์ 10 / บัตร ปชช 13 / e-wallet 15) */
export function isValidPromptPayId(id: string): boolean {
  const d = digitsOnly(id)
  return d.length === 10 || d.length === 13 || d.length === 15
}

/**
 * แปลง PromptPay ID เป็นรูปแบบที่ใช้ใน payload
 * - เบอร์มือถือ -> 0066 + เบอร์ตัดศูนย์หน้า (เช่น 0812345678 -> 66812345678) รวม 13 หลัก
 * - เลขบัตร/e-wallet -> ใช้ตัวเลขตรง ๆ
 */
function formatProxy(id: string): { tag: string; value: string } {
  const d = digitsOnly(id)
  if (d.length === 10) {
    // tag 01 = เบอร์มือถือ
    return { tag: '01', value: `0066${d.slice(1)}` }
  }
  if (d.length === 13) {
    // tag 02 = เลขบัตรประชาชน / เลขผู้เสียภาษี
    return { tag: '02', value: d }
  }
  // tag 03 = e-Wallet ID (15 หลัก)
  return { tag: '03', value: d }
}

/** CRC16-CCITT (0xFFFF) ตามสเปก EMVCo — ต่อท้าย payload ด้วย field 63 */
export function crc16(payload: string): string {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/**
 * สร้าง PromptPay QR payload
 * @param id  PromptPay ID (เบอร์/บัตรปชช/e-wallet)
 * @param amount  ยอดเงินบาท (ไม่ใส่ = QR แบบไม่ระบุยอด ให้ผู้โอนกรอกเอง)
 */
export function generatePromptPayPayload(id: string, amount?: number | null): string {
  if (!isValidPromptPayId(id)) throw new Error('PromptPay ID ไม่ถูกต้อง')

  const proxy = formatProxy(id)
  const merchantAccount = tlv(
    '29',
    tlv('00', 'A000000677010111') + tlv(proxy.tag, proxy.value),
  )

  const hasAmount = amount != null && amount > 0
  // 01 = one-time (ระบุยอด), 11 = ใช้ซ้ำได้ (ไม่ระบุยอด)
  const pointOfInitiation = tlv('01', hasAmount ? '12' : '11')

  const parts = [
    tlv('00', '01'), // payload format indicator
    pointOfInitiation,
    merchantAccount,
    tlv('53', '764'), // currency = THB (ISO 4217)
    tlv('58', 'TH'), // country
  ]

  if (hasAmount) {
    // ยอดเงินทศนิยม 2 ตำแหน่งเสมอ คำนวณผ่านสตางค์เพื่อเลี่ยง float error
    const baht = (toSatang(amount as number) / 100).toFixed(2)
    parts.push(tlv('54', baht))
  }

  const withoutCrc = parts.join('') + '6304'
  return withoutCrc + crc16(withoutCrc)
}
