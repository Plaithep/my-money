/// <reference lib="webworker" />
import { createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare let self: ServiceWorkerGlobalScope

// precache ไฟล์ที่ build มา (แทนที่ __WB_MANIFEST ตอน build)
precacheAndRoute(self.__WB_MANIFEST)

// navigation fallback สำหรับ offline — ยกเว้นเส้นทาง Firebase auth และ share target
const navigationRoute = new NavigationRoute(createHandlerBoundToURL('index.html'), {
  denylist: [/^\/__\//, /^\/share-target/],
})
registerRoute(navigationRoute)

// ── Web Share Target ────────────────────────────────────────────────────────
// รับรูปสลิปที่ผู้ใช้กด "แชร์" จากแอปอื่น (เช่นแอปธนาคาร) มาที่ /share-target
const SHARE_CACHE = 'my-money-shared'
const SHARE_SLIP_URL = '/__shared-slip'

self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url)
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(handleSharedSlip(event.request))
  }
})

async function handleSharedSlip(request: Request): Promise<Response> {
  try {
    const formData = await request.formData()
    const file = formData.get('slip')
    if (file instanceof File) {
      const cache = await caches.open(SHARE_CACHE)
      await cache.put(
        SHARE_SLIP_URL,
        new Response(file, { headers: { 'content-type': file.type || 'image/jpeg' } }),
      )
    }
  } catch {
    // ถ้าอ่านไฟล์ไม่ได้ ก็แค่พาผู้ใช้กลับหน้าแอปเปล่า ๆ
  }
  // 303 ให้เบราว์เซอร์เปลี่ยนเป็น GET แล้วเปิดแอปพร้อม flag
  return Response.redirect('/?share-target=1', 303)
}

self.addEventListener('activate', () => self.clients.claim())
