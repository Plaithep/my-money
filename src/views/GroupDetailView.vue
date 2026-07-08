<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGroupsStore } from '../stores/groups'
import { useAuthStore } from '../stores/auth'
import { memberBalances, settle } from '../lib/settlement'
import { formatMoney } from '../lib/money'
import { dateLabel, todayStr } from '../lib/dates'
import { isValidEmail, normalizeEmail } from '../lib/email'

const route = useRoute()
const router = useRouter()
const groupsStore = useGroupsStore()
const authStore = useAuthStore()

const groupId = computed(() => String(route.params.id))
const group = computed(() =>
  groupsStore.groups.find((g) => g.id === groupId.value),
)
const myUid = computed(() => authStore.user?.uid ?? '')
const isOwner = computed(() => group.value?.ownerUid === myUid.value)

watch(groupId, (id) => groupsStore.subscribeExpenses(id), { immediate: true })

function memberName(uid: string): string {
  if (uid === myUid.value) return `${group.value?.members[uid]?.name ?? 'ฉัน'} (ฉัน)`
  return group.value?.members[uid]?.name ?? 'อดีตสมาชิก'
}

const totalSpent = computed(() =>
  groupsStore.expenses.reduce((sum, e) => sum + e.amount, 0),
)

const balances = computed(() => {
  if (!group.value) return {}
  return memberBalances(groupsStore.expenses, group.value.memberUids)
})

const transfers = computed(() => settle(balances.value))

// เชิญสมาชิกเพิ่ม
const inviteEmail = ref('')
const inviting = ref(false)
const inviteError = ref('')

async function sendInvite() {
  inviteError.value = ''
  const email = normalizeEmail(inviteEmail.value)
  if (!isValidEmail(email)) {
    inviteError.value = 'รูปแบบอีเมลไม่ถูกต้อง'
    return
  }
  const memberEmails = Object.values(group.value?.members ?? {}).map((m) => m.email)
  if (memberEmails.includes(email)) {
    inviteError.value = 'คนนี้อยู่ในกลุ่มแล้ว'
    return
  }
  if (group.value?.invites.includes(email)) {
    inviteError.value = 'เชิญอีเมลนี้ไปแล้ว รอตอบรับอยู่'
    return
  }
  inviting.value = true
  try {
    await groupsStore.invite(groupId.value, email)
    inviteEmail.value = ''
  } catch {
    inviteError.value = 'ส่งคำเชิญไม่สำเร็จ ลองใหม่อีกครั้ง'
  } finally {
    inviting.value = false
  }
}

async function cancelInvite(email: string) {
  if (confirm(`ยกเลิกคำเชิญ ${email}?`)) {
    await groupsStore.cancelInvite(groupId.value, email)
  }
}

// ฟอร์มเพิ่มค่าใช้จ่าย
const modalOpen = ref(false)
const description = ref('')
const amount = ref<number | null>(null)
const paidBy = ref('')
const participants = ref<string[]>([])
const date = ref(todayStr())
const saving = ref(false)
const errorMsg = ref('')

function openModal() {
  if (!group.value) return
  description.value = ''
  amount.value = null
  paidBy.value = myUid.value
  participants.value = [...group.value.memberUids]
  date.value = todayStr()
  errorMsg.value = ''
  modalOpen.value = true
}

function toggleParticipant(uid: string) {
  const i = participants.value.indexOf(uid)
  if (i >= 0) participants.value.splice(i, 1)
  else participants.value.push(uid)
}

async function saveExpense() {
  errorMsg.value = ''
  if (!description.value.trim()) {
    errorMsg.value = 'กรุณาใส่รายละเอียด'
    return
  }
  if (!amount.value || amount.value <= 0) {
    errorMsg.value = 'กรุณาใส่จำนวนเงินให้ถูกต้อง'
    return
  }
  if (participants.value.length === 0) {
    errorMsg.value = 'เลือกคนร่วมหารอย่างน้อย 1 คน'
    return
  }
  saving.value = true
  try {
    await groupsStore.addExpense(groupId.value, {
      description: description.value.trim(),
      amount: amount.value,
      paidBy: paidBy.value,
      participants: [...participants.value],
      date: date.value,
    })
    modalOpen.value = false
  } catch {
    errorMsg.value = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'
  } finally {
    saving.value = false
  }
}

async function removeExpense(id: string) {
  if (confirm('ลบรายการนี้?')) await groupsStore.removeExpense(groupId.value, id)
}

async function leaveGroup() {
  if (!confirm(`ออกจากกลุ่ม "${group.value?.name}"?`)) return
  await groupsStore.leaveGroup(groupId.value)
  router.push({ name: 'groups' })
}

async function deleteGroup() {
  if (!confirm(`ลบกลุ่ม "${group.value?.name}" และรายการทั้งหมด?`)) return
  await groupsStore.deleteGroup(groupId.value)
  router.push({ name: 'groups' })
}
</script>

<template>
  <div v-if="groupsStore.loading" class="flex justify-center py-10">
    <span class="loading loading-spinner loading-lg text-primary"></span>
  </div>

  <div v-else-if="!group" class="flex flex-col items-center gap-3 py-10">
    <p class="text-sm opacity-60">ไม่พบกลุ่มนี้ หรือคุณไม่ได้เป็นสมาชิกแล้ว</p>
    <router-link :to="{ name: 'groups' }" class="btn btn-sm">กลับไปหน้ากลุ่ม</router-link>
  </div>

  <div v-else class="flex flex-col gap-4">
    <div class="flex items-center gap-2">
      <button class="btn btn-circle btn-ghost btn-sm" @click="router.push({ name: 'groups' })">
        ❮
      </button>
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-lg font-bold">{{ group.name }}</h2>
        <p class="text-xs opacity-60">
          รวมทั้งหมด {{ formatMoney(totalSpent) }} · {{ group.memberUids.length }} คน
        </p>
      </div>
      <button v-if="isOwner" class="btn btn-ghost btn-sm text-error" @click="deleteGroup">
        ลบกลุ่ม
      </button>
      <button v-else class="btn btn-ghost btn-sm text-error" @click="leaveGroup">
        ออกจากกลุ่ม
      </button>
    </div>

    <!-- สมาชิก + เชิญเพิ่ม -->
    <div class="card bg-base-100 shadow">
      <div class="card-body p-4">
        <h3 class="card-title text-base">สมาชิก</h3>
        <div class="flex flex-wrap gap-2">
          <span v-for="uid in group.memberUids" :key="uid" class="badge badge-ghost gap-1">
            {{ memberName(uid) }}
          </span>
          <span
            v-for="email in group.invites"
            :key="email"
            class="badge badge-outline gap-1 opacity-70"
          >
            ⏳ {{ email }}
            <button class="ml-1" title="ยกเลิกคำเชิญ" @click="cancelInvite(email)">✕</button>
          </span>
        </div>
        <form class="mt-2 flex gap-2" @submit.prevent="sendInvite">
          <input
            v-model="inviteEmail"
            type="email"
            placeholder="เชิญเพื่อนด้วยอีเมล"
            class="input input-bordered input-sm flex-1"
          />
          <button type="submit" class="btn btn-primary btn-sm" :disabled="inviting">
            <span v-if="inviting" class="loading loading-spinner loading-xs"></span>
            เชิญ
          </button>
        </form>
        <p v-if="inviteError" class="text-xs text-error">{{ inviteError }}</p>
        <p class="text-xs opacity-50">
          เพื่อนต้องสมัครใช้แอปด้วยอีเมลนี้ แล้วจะเห็นคำเชิญในหน้า "หารกัน"
        </p>
      </div>
    </div>

    <div class="card bg-base-100 shadow">
      <div class="card-body p-4">
        <h3 class="card-title text-base">💰 ใครต้องจ่ายใคร</h3>
        <p v-if="!transfers.length" class="py-2 text-center text-sm opacity-60">
          {{ groupsStore.expenses.length ? 'เคลียร์กันหมดแล้ว 🎉' : 'ยังไม่มีค่าใช้จ่าย' }}
        </p>
        <ul v-else class="flex flex-col gap-2">
          <li
            v-for="(t, i) in transfers"
            :key="i"
            class="flex items-center gap-2 rounded-lg bg-base-200 px-3 py-2 text-sm"
          >
            <span class="font-semibold">{{ memberName(t.from) }}</span>
            <span class="opacity-60">จ่ายให้</span>
            <span class="font-semibold">{{ memberName(t.to) }}</span>
            <span class="ml-auto font-bold text-primary">{{ formatMoney(t.amount) }}</span>
          </li>
        </ul>
      </div>
    </div>

    <div class="card bg-base-100 shadow">
      <div class="card-body p-4">
        <h3 class="card-title text-base">ยอดสุทธิรายคน</h3>
        <ul class="divide-y divide-base-200">
          <li
            v-for="uid in group.memberUids"
            :key="uid"
            class="flex items-center justify-between py-2 text-sm"
          >
            <span>{{ memberName(uid) }}</span>
            <span
              class="font-semibold"
              :class="
                (balances[uid] ?? 0) > 0
                  ? 'text-success'
                  : (balances[uid] ?? 0) < 0
                    ? 'text-error'
                    : 'opacity-60'
              "
            >
              {{ (balances[uid] ?? 0) > 0 ? '+' : '' }}{{ formatMoney(balances[uid] ?? 0) }}
            </span>
          </li>
        </ul>
        <p class="text-xs opacity-50">+ คือมีคนติดเงินอยู่ / − คือติดเงินคนอื่น</p>
      </div>
    </div>

    <div class="card bg-base-100 shadow">
      <div class="card-body p-4">
        <div class="flex items-center justify-between">
          <h3 class="card-title text-base">รายการค่าใช้จ่าย</h3>
          <button class="btn btn-primary btn-sm" @click="openModal">+ เพิ่ม</button>
        </div>

        <div v-if="groupsStore.expensesLoading" class="flex justify-center py-6">
          <span class="loading loading-spinner text-primary"></span>
        </div>
        <p
          v-else-if="!groupsStore.expenses.length"
          class="py-4 text-center text-sm opacity-60"
        >
          ยังไม่มีรายการ
        </p>
        <ul v-else class="divide-y divide-base-200">
          <li
            v-for="e in groupsStore.expenses"
            :key="e.id"
            class="flex items-center gap-3 py-2"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ e.description }}</p>
              <p class="text-xs opacity-60">
                {{ memberName(e.paidBy) }} จ่าย · หาร {{ e.participants.length }} คน ·
                {{ dateLabel(e.date) }}
              </p>
            </div>
            <span class="text-sm font-semibold">{{ formatMoney(e.amount) }}</span>
            <button class="btn btn-circle btn-ghost btn-xs" @click="removeExpense(e.id)">
              ✕
            </button>
          </li>
        </ul>
      </div>
    </div>

    <dialog class="modal modal-bottom sm:modal-middle" :open="modalOpen">
      <div class="modal-box">
        <h3 class="mb-4 text-lg font-bold">เพิ่มค่าใช้จ่าย</h3>

        <div class="flex flex-col gap-3">
          <label class="form-control">
            <span class="label-text mb-1">รายละเอียด</span>
            <input
              v-model="description"
              type="text"
              placeholder="เช่น ค่าที่พักคืนแรก"
              class="input input-bordered w-full"
            />
          </label>

          <label class="form-control">
            <span class="label-text mb-1">จำนวนเงิน (บาท)</span>
            <input
              v-model.number="amount"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              class="input input-bordered w-full text-lg"
            />
          </label>

          <label class="form-control">
            <span class="label-text mb-1">คนที่จ่ายไปก่อน</span>
            <select v-model="paidBy" class="select select-bordered w-full">
              <option v-for="uid in group.memberUids" :key="uid" :value="uid">
                {{ memberName(uid) }}
              </option>
            </select>
          </label>

          <div>
            <span class="label-text mb-1 block">คนร่วมหาร</span>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="uid in group.memberUids"
                :key="uid"
                class="btn btn-sm"
                :class="participants.includes(uid) ? 'btn-primary' : 'btn-ghost bg-base-200'"
                @click="toggleParticipant(uid)"
              >
                {{ memberName(uid) }}
              </button>
            </div>
          </div>

          <label class="form-control">
            <span class="label-text mb-1">วันที่</span>
            <input v-model="date" type="date" class="input input-bordered w-full" />
          </label>

          <p v-if="errorMsg" class="text-sm text-error">{{ errorMsg }}</p>
        </div>

        <div class="modal-action">
          <button class="btn btn-ghost" @click="modalOpen = false">ยกเลิก</button>
          <button class="btn btn-primary" :disabled="saving" @click="saveExpense">
            <span v-if="saving" class="loading loading-spinner loading-sm"></span>
            บันทึก
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="modalOpen = false"></div>
    </dialog>
  </div>
</template>
