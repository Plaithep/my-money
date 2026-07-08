# 💸 My Money

PWA บันทึกรายรับรายจ่าย + หารค่าใช้จ่ายกับเพื่อน (สไตล์ Splitwise)

สร้างด้วย Vue 3 + Vite + TypeScript, Tailwind CSS v4 + daisyUI 5, Firebase (Auth + Firestore), vite-plugin-pwa, Vitest

## ฟีเจอร์

- **Login แยก user** — อีเมล/รหัสผ่าน และ Google Sign-in ข้อมูลแยกกันต่อ user
- **บันทึกรายรับรายจ่าย** — เลือกหมวดหมู่ วันที่ โน้ต อัปเดตแบบ realtime
- **Dashboard** — ยอดรับ/จ่าย/คงเหลือรายเดือน, กราฟวงกลมรายจ่ายตามหมวด, กราฟแท่งย้อนหลัง 6 เดือน
- **สแกนสลิป** — ถ่ายรูป/แนบสลิปโอนเงิน แล้ว AI (Gemini ผ่าน Firebase AI Logic) อ่านยอดเงิน วันที่ ร้านค้า และเดาหมวดหมู่กรอกฟอร์มให้อัตโนมัติ รูปถูกย่อ/บีบอัดแล้วเก็บใน Firestore กดดูย้อนหลังได้จากลิสต์รายการ
- **หารค่าใช้จ่าย (กลุ่มแบบแชร์ realtime)** — สร้างกลุ่มแล้ว**เชิญเพื่อนด้วยอีเมล** เพื่อนเปิดแอปจะเห็นคำเชิญและกดตอบรับ/ปฏิเสธได้เอง สมาชิกทุกคนลงค่าใช้จ่ายและเห็นยอด "ใครต้องจ่ายใคร เท่าไหร่" sync กันสด ๆ (จับคู่หนี้แบบ greedy ให้โอนน้อยครั้งที่สุด และกระจายเศษสตางค์ไม่ให้ยอดเพี้ยน)
- **ลิงก์เชิญ + อีเมลเชิญ** — คัดลอกลิงก์เชิญเข้ากลุ่มได้ และส่งอีเมลเชิญจริงผ่าน Firebase Functions + Resend ได้
- **PromptPay QR จ่ายคืนหนี้** — ใส่ PromptPay ID (เบอร์/บัตรปชช) แล้วตอนเคลียร์หนี้ในกลุ่ม แอปสร้าง QR PromptPay ยอดตรงตามหนี้ให้เพื่อนสแกนจ่ายได้เลย (สร้าง EMVCo payload + CRC16 ฝั่ง client)
- **หลายกระเป๋าเงิน + โอนระหว่างกระเป๋า** — แยกเงินสด/ธนาคาร/บัตรเครดิต ดูยอดคงเหลือแต่ละกระเป๋า และลงรายการ "โอน" ระหว่างกระเป๋าได้
- **รายการประจำ (recurring)** — ตั้งค่าเช่า/เงินเดือน/ค่าสมาชิก แบบรายวัน/สัปดาห์/เดือน/ปี แอปสร้างรายการให้อัตโนมัติเมื่อถึงกำหนด (สร้างย้อนหลังให้ครบถ้าไม่ได้เปิดแอปนาน)
- **งบประมาณรายหมวด** — ตั้งงบต่อหมวด/รวม ดู progress bar เตือนใน dashboard
- **ค้นหา/กรองขั้นสูง + export CSV** — กรองตามช่วงวันที่ ยอดเงิน กระเป๋า หมวด ประเภท และค้นใน note แล้วดึงออกเป็น CSV (มี BOM เปิด Excel ภาษาไทยไม่เพี้ยน)
- **แชร์สลิปเข้าแอป (Web Share Target)** — กด "แชร์" รูปสลิปจากแอปธนาคารมาที่ My Money แล้วเด้งเข้าฟอร์มเพิ่มรายการ + สแกนอัตโนมัติทันที
- **i18n ไทย/อังกฤษ** — สลับภาษาได้ในหน้าตั้งค่า
- **PWA** — ติดตั้งลงหน้าจอมือถือได้ มี offline cache (ทั้งตัวแอปและข้อมูล Firestore)

> การคำนวณเงินทุกอย่างผ่านโมดูลกลาง [src/lib/money.ts](src/lib/money.ts) (decimal.js + dinero.js) เพื่อไม่ให้ยอดเพี้ยนจาก floating point

## เริ่มต้นใช้งาน

### 1. สร้าง Firebase project

แนะนำให้สร้าง 2 โปรเจกต์ (dev / prod) ที่ [Firebase Console](https://console.firebase.google.com):

1. สร้าง Web App ในโปรเจกต์ แล้วคัดลอกค่า config
2. เปิดใช้ **Authentication** → Sign-in method → เปิด `Email/Password` และ `Google`
3. เปิดใช้ **Firestore Database** (โหมด production)
4. ตั้ง Security Rules ตามไฟล์ [firestore.rules](firestore.rules)
5. เปิดใช้ **Firebase AI Logic** (เมนู AI Logic ใน Firebase Console) เลือก **Gemini Developer API** (มี free tier ไม่ต้องผูกบัตร) — จำเป็นสำหรับฟีเจอร์สแกนสลิป ถ้าไม่เปิดแอปยังใช้ได้ปกติ แค่สแกนอัตโนมัติไม่ทำงาน (แนบรูป + กรอกเองได้)
6. **App Check**: ถ้าตอนเปิด AI Logic เลือกเปิด App Check enforcement ไว้ จะเจอ error 401 ตอนสแกนสลิป มี 2 ทางเลือก
   - ปิด enforcement: Firebase Console → App Check → APIs → Firebase AI Logic → Unenforce
   - หรือใช้งาน App Check จริง: สร้าง reCAPTCHA v3 site key ผูกกับ web app แล้วใส่ `VITE_FIREBASE_APPCHECK_SITE_KEY` ใน env — ตอนรันบน localhost ครั้งแรก SDK จะพิมพ์ debug token ใน browser console ให้เอาไปลงทะเบียนที่ App Check → Apps → Manage debug tokens
7. ถ้าจะส่งอีเมล invite จริง ให้ deploy Cloud Functions และตั้งค่า Resend:
   - เข้าโฟลเดอร์ `functions/` แล้วรัน `npm install`
   - ตั้งค่า secret `RESEND_API_KEY`
   - ตั้งค่า params `INVITE_EMAIL_FROM` และ `APP_BASE_URL`
   - deploy function `sendGroupInviteEmail`

### 2. ตั้งค่า env

```bash
cp .env.example .env.development   # ใส่ค่า config ของโปรเจกต์ dev
cp .env.example .env.production    # ใส่ค่า config ของโปรเจกต์ prod
```

- `npm run dev` และ `npm run build:dev` ใช้ `.env.development`
- `npm run build` ใช้ `.env.production`
- ถ้า Cloud Functions อยู่ region อื่น ใส่ `VITE_FIREBASE_FUNCTIONS_REGION`

### 3. รัน

```bash
npm install
npm run dev
```

## คำสั่งทั้งหมด

| คำสั่ง | ทำอะไร |
| --- | --- |
| `npm run dev` | dev server (env: development) |
| `npm run build` | build production (env: production) + type-check |
| `npm run build:dev` | build ด้วย env development |
| `npm run preview` | เปิดดูไฟล์ที่ build แล้ว |
| `npm test` | รัน unit test ทั้งหมด (Vitest) |
| `npm run test:watch` | รัน test แบบ watch mode |
| `npm run icons` | generate ไอคอน PWA ใหม่ (public/pwa-*.png) |

## โครงสร้างโค้ด

```
src/
├── firebase.ts          # init Firebase จากค่าใน env
├── router/              # routes + auth guard
├── stores/              # Pinia stores (auth, transactions, groups)
├── lib/                 # pure logic (มี unit test ครบ)
│   ├── money.ts         # แปลงบาท<->สตางค์, หารเงินแบบกระจายเศษ
│   ├── settlement.ts    # คำนวณยอดสุทธิ + ใครต้องจ่ายใคร
│   ├── summary.ts       # สรุปยอดรายเดือน/รายหมวดสำหรับ dashboard
│   ├── dates.ts         # helper วันที่/เดือนภาษาไทย
│   ├── slip.ts          # แปลง/validate ข้อมูลที่ AI อ่านจากสลิป (ปี พ.ศ. -> ค.ศ. ฯลฯ)
│   ├── image.ts         # ย่อ/บีบอัดรูปก่อนเก็บ
│   └── categories.ts    # หมวดหมู่รายรับรายจ่าย
├── services/            # slipScanner.ts เรียก Gemini ผ่าน Firebase AI Logic
│                         # groupInvites.ts สร้างลิงก์เชิญ + เรียกส่งอีเมล
├── components/          # nav, charts, modal ฟอร์ม
└── views/               # Login, Dashboard, Transactions, Groups, GroupDetail
```

## Invite Email Setup

ฝั่งแอป:

- ปุ่ม `คัดลอกลิงก์เชิญ` ใช้ลิงก์ `/groups?invite={groupId}`
- ถ้า login ด้วยอีเมลที่ถูกเชิญ หน้า `Groups` จะจับ invite จาก query string ให้
- การส่งอีเมลใช้ callable function ชื่อ `sendGroupInviteEmail`

ฝั่ง Functions:

```bash
firebase use <your-project-id>
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions
```

ค่าที่ต้องตั้งใน Firebase Functions:

- `RESEND_API_KEY`
- `INVITE_EMAIL_FROM`
- `APP_BASE_URL`

## โครงสร้างข้อมูลใน Firestore

```
users/{uid}/transactions/{id}   # รายรับรายจ่ายส่วนตัว
groups/{groupId}                # กลุ่มหาร: memberUids[], members{uid: {name,email}}, invites[]
groups/{groupId}/expenses/{id}  # ค่าใช้จ่ายของกลุ่ม (paidBy: uid, participants: uid[])
```

การเชิญทำงานผ่าน Firestore ล้วน ๆ: คำเชิญเก็บเป็นอีเมล (lowercase) ใน `invites` ของกลุ่ม
ฝั่งคนถูกเชิญ query กลุ่มที่ `invites` มีอีเมลตัวเอง (จาก auth token) แบบ realtime
กดตอบรับ = ย้ายตัวเองจาก `invites` เข้า `memberUids`/`members` — security rules อนุญาต
ให้เฉพาะสมาชิกหรือคนที่อีเมลตรงกับคำเชิญเท่านั้น

## หมายเหตุการ deploy

build แล้วได้ static files ใน `dist/` เอาไปวางที่ไหนก็ได้ (Firebase Hosting, Netlify, Vercel ฯลฯ) — อย่าลืมเพิ่มโดเมนจริงใน Firebase Console → Authentication → Authorized domains ไม่งั้น Google Sign-in จะไม่ทำงาน
