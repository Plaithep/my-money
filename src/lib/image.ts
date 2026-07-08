/** แยก data URL เป็น mimeType กับ base64 สำหรับส่งให้โมเดล AI */
export function dataUrlParts(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s)
  if (!match) throw new Error('data URL ไม่ถูกต้อง')
  return { mimeType: match[1], base64: match[2] }
}

/**
 * ย่อและบีบอัดรูปเป็น JPEG data URL ให้เล็กพอเก็บใน Firestore
 * (จำกัดเอกสารละ 1MB เลยย่อด้านยาวสุดเหลือ maxDim px)
 */
export async function fileToCompressedDataUrl(
  file: File,
  maxDim = 1024,
  quality = 0.72,
): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('ไม่รองรับ canvas')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  return canvas.toDataURL('image/jpeg', quality)
}
