/** ปรับ email ให้เป็นรูปแบบมาตรฐานก่อนเก็บ/เทียบ (ตัดช่องว่าง + lowercase) */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}
