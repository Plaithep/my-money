<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGroupsStore } from '../stores/groups'
import { useAuthStore } from '../stores/auth'
import { useCategoriesStore } from '../stores/categories'
import { memberBalances, settle } from '../lib/settlement'
import { formatMoney } from '../lib/money'
import { dateLabel, todayStr } from '../lib/dates'
import { isValidEmail, normalizeEmail } from '../lib/email'
import type { GroupExpense } from '../types'
import { useI18n } from 'vue-i18n'
import { ChevronLeft, Pencil, Trash2, Plus, X, Copy, Mail } from 'lucide-vue-next'
import { fileToCompressedDataUrl } from '../lib/image'
import { categoryLabel } from '../lib/categories'
import ExpenseDoughnut from '../components/ExpenseDoughnut.vue'
import { copyGroupInviteLink, sendGroupInviteEmail } from '../services/groupInvites'

const route = useRoute()
const router = useRouter()
const groupsStore = useGroupsStore()
const authStore = useAuthStore()
const categoriesStore = useCategoriesStore()
const { t } = useI18n()

const groupId = computed(() => String(route.params.id))
const group = computed(() =>
  groupsStore.groups.find((g) => g.id === groupId.value),
)
const myUid = computed(() => authStore.user?.uid ?? '')
const isOwner = computed(() => group.value?.ownerUid === myUid.value)

watch(groupId, (id) => groupsStore.subscribeExpenses(id), { immediate: true })

function memberName(uid: string): string {
  if (uid === myUid.value) {
    const meLabel = group.value?.members[uid]?.name || t('groupDetail.me')
    return `${meLabel} (${t('groupDetail.me_label')})`
  }
  return group.value?.members[uid]?.name ?? t('groupDetail.former_member')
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
const inviteBusyEmail = ref('')
const inviteError = ref('')
const inviteSuccess = ref('')

async function sendInvite() {
  inviteError.value = ''
  inviteSuccess.value = ''
  const email = normalizeEmail(inviteEmail.value)
  if (!isValidEmail(email)) {
    inviteError.value = t('groupDetail.invite_format_error')
    return
  }
  const memberEmails = Object.values(group.value?.members ?? {}).map((m) => m.email)
  if (memberEmails.includes(email)) {
    inviteError.value = t('groupDetail.invite_exist')
    return
  }
  if (group.value?.invites.includes(email)) {
    inviteError.value = t('groupDetail.invite_pending')
    return
  }
  inviting.value = true
  try {
    await groupsStore.invite(groupId.value, email)
    try {
      await sendGroupInviteEmail({ groupId: groupId.value, inviteEmail: email })
      inviteSuccess.value = t('groupDetail.invite_email_sent', { email })
    } catch {
      inviteError.value = t('groupDetail.invite_saved_but_email_failed', { email })
    }
    inviteEmail.value = ''
  } catch {
    inviteError.value = t('groupDetail.invite_error')
  } finally {
    inviting.value = false
  }
}

async function copyInviteLink() {
  inviteError.value = ''
  inviteSuccess.value = ''
  try {
    await copyGroupInviteLink(groupId.value)
    inviteSuccess.value = t('groupDetail.invite_link_copied')
  } catch {
    inviteError.value = t('groupDetail.invite_link_copy_error')
  }
}

async function resendInviteEmail(email: string) {
  inviteError.value = ''
  inviteSuccess.value = ''
  inviteBusyEmail.value = email
  try {
    await sendGroupInviteEmail({ groupId: groupId.value, inviteEmail: email })
    inviteSuccess.value = t('groupDetail.invite_email_sent', { email })
  } catch {
    inviteError.value = t('groupDetail.invite_email_send_error', { email })
  } finally {
    inviteBusyEmail.value = ''
  }
}

async function cancelInvite(email: string) {
  if (confirm(t('groupDetail.cancel_invite_confirm', { email }))) {
    await groupsStore.cancelInvite(groupId.value, email)
  }
}

// ฟอร์มเพิ่ม/แก้ไขค่าใช้จ่าย
const modalOpen = ref(false)
const description = ref('')
const amount = ref<number | null>(null)
const paidBy = ref('')
const participants = ref<string[]>([])
const date = ref(todayStr())
const category = ref('other-expense')
const splitType = ref<'equal' | 'amount' | 'percentage' | 'share'>('equal')
const splitDetails = ref<Record<string, number>>({})
const expenseSlipData = ref('')
const saving = ref(false)
const errorMsg = ref('')
const editingExpenseId = ref<string | null>(null)

const expenseFileInput = ref<HTMLInputElement | null>(null)
const activeTab = ref<'expenses' | 'analytics'>('expenses')

// จ่ายคืนหนี้
const settleModalOpen = ref(false)
const settleFrom = ref('')
const settleTo = ref('')
const settleAmount = ref<number | null>(null)
const settleSlipData = ref('')
const settleFileInput = ref<HTMLInputElement | null>(null)
const settling = ref(false)
const settleErrorMsg = ref('')

// พรีวิวรูปภาพ
const previewImage = ref('')
const previewTitle = ref('')
const previewOpen = ref(false)
const expenseCategories = computed(() => categoriesStore.expenseCategories)

function defaultExpenseCategoryId() {
  return expenseCategories.value[0]?.id ?? 'other-expense'
}

function viewImage(url: string, title: string) {
  previewImage.value = url
  previewTitle.value = title
  previewOpen.value = true
}

async function onExpenseFileSelected(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (expenseFileInput.value) expenseFileInput.value.value = ''
  if (!file) return
  try {
    expenseSlipData.value = await fileToCompressedDataUrl(file)
  } catch {
    errorMsg.value = t('transactions.file_error')
  }
}

async function onSettleFileSelected(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (settleFileInput.value) settleFileInput.value.value = ''
  if (!file) return
  try {
    settleSlipData.value = await fileToCompressedDataUrl(file)
  } catch {
    settleErrorMsg.value = t('transactions.file_error')
  }
}

function openSettleModal(fromUid: string, toUid: string, amt: number) {
  settleFrom.value = fromUid
  settleTo.value = toUid
  settleAmount.value = amt
  settleSlipData.value = ''
  settleErrorMsg.value = ''
  settleModalOpen.value = true
}

async function saveSettlement() {
  settleErrorMsg.value = ''
  if (!settleAmount.value || settleAmount.value <= 0) {
    settleErrorMsg.value = t('groupDetail.amount_error')
    return
  }
  settling.value = true
  try {
    const toName = group.value?.members[settleTo.value]?.name || 'เพื่อน'
    const expenseData = {
      description: t('groupDetail.debt_settled_msg', { to: toName }),
      amount: settleAmount.value,
      paidBy: settleFrom.value,
      participants: [settleTo.value],
      date: todayStr(),
      category: 'other-expense',
      isSettlement: true,
      imageData: settleSlipData.value || undefined,
    }
    await groupsStore.addExpense(groupId.value, expenseData)
    settleModalOpen.value = false
  } catch {
    settleErrorMsg.value = t('groups.create_error')
  } finally {
    settling.value = false
  }
}

function distributeEqually() {
  if (splitType.value === 'percentage') {
    const defaultPct = Math.round(100 / participants.value.length)
    participants.value.forEach((uid) => {
      splitDetails.value[uid] = defaultPct
    })
  } else if (splitType.value === 'share') {
    participants.value.forEach((uid) => {
      splitDetails.value[uid] = 1
    })
  } else if (splitType.value === 'amount') {
    const defaultAmt = Number(((amount.value || 0) / participants.value.length).toFixed(2))
    participants.value.forEach((uid) => {
      splitDetails.value[uid] = defaultAmt
    })
  }
}

watch(splitType, () => {
  distributeEqually()
})

function openModal() {
  if (!group.value) return
  description.value = ''
  amount.value = null
  paidBy.value = myUid.value
  participants.value = [...group.value.memberUids]
  date.value = todayStr()
  category.value = defaultExpenseCategoryId()
  splitType.value = 'equal'
  splitDetails.value = {}
  expenseSlipData.value = ''
  errorMsg.value = ''
  editingExpenseId.value = null
  modalOpen.value = true
}

function editExpense(e: GroupExpense) {
  if (!group.value) return
  description.value = e.description
  amount.value = e.amount
  paidBy.value = e.paidBy
  participants.value = [...e.participants]
  date.value = e.date
  category.value = e.category || defaultExpenseCategoryId()
  splitType.value = e.splitType || 'equal'
  splitDetails.value = { ...(e.splitDetails || {}) }
  expenseSlipData.value = e.imageData || ''
  errorMsg.value = ''
  editingExpenseId.value = e.id
  modalOpen.value = true
}

function toggleParticipant(uid: string) {
  const i = participants.value.indexOf(uid)
  if (i >= 0) {
    participants.value.splice(i, 1)
    delete splitDetails.value[uid]
  } else {
    participants.value.push(uid)
    if (splitDetails.value[uid] === undefined) {
      if (splitType.value === 'percentage') splitDetails.value[uid] = 0
      else if (splitType.value === 'share') splitDetails.value[uid] = 1
      else splitDetails.value[uid] = 0
    }
  }
}

async function saveExpense() {
  errorMsg.value = ''
  if (!description.value.trim()) {
    errorMsg.value = t('groupDetail.expense_desc_error')
    return
  }
  if (!amount.value || amount.value <= 0) {
    errorMsg.value = t('groupDetail.amount_error')
    return
  }
  if (participants.value.length === 0) {
    errorMsg.value = t('groupDetail.participant_error')
    return
  }

  // Validations for unequal splits
  if (splitType.value === 'amount') {
    const sumAmt = participants.value.reduce((s, uid) => s + (splitDetails.value[uid] || 0), 0)
    if (Math.abs(sumAmt - amount.value) > 0.01) {
      errorMsg.value = `${t('groupDetail.split_total')}: ${formatMoney(sumAmt)} / ${t('groupDetail.amount')}: ${formatMoney(amount.value)}`
      return
    }
  } else if (splitType.value === 'percentage') {
    const sumPct = participants.value.reduce((s, uid) => s + (splitDetails.value[uid] || 0), 0)
    if (Math.abs(sumPct - 100) > 0.01) {
      errorMsg.value = `รวมเปอร์เซ็นต์ต้องเท่ากับ 100% (ตอนนี้ได้ ${sumPct}%)`
      return
    }
  } else if (splitType.value === 'share') {
    const sumShares = participants.value.reduce((s, uid) => s + (splitDetails.value[uid] || 0), 0)
    if (sumShares <= 0) {
      errorMsg.value = `สัดส่วนรวมต้องมากกว่า 0`
      return
    }
  }

  saving.value = true
  try {
    const sanitizedSplitDetails =
      splitType.value === 'equal'
        ? undefined
        : Object.fromEntries(
            participants.value.map((uid) => [uid, Number(splitDetails.value[uid] ?? 0)]),
          )
    const expenseData = {
      description: description.value.trim(),
      amount: amount.value,
      paidBy: paidBy.value,
      participants: [...participants.value],
      date: date.value,
      category: category.value,
      splitType: splitType.value,
      splitDetails: sanitizedSplitDetails,
      imageData: expenseSlipData.value || undefined,
    }
    if (editingExpenseId.value) {
      await groupsStore.updateExpense(groupId.value, editingExpenseId.value, expenseData)
    } else {
      await groupsStore.addExpense(groupId.value, expenseData)
    }
    modalOpen.value = false
  } catch (error) {
    console.log(error)
    errorMsg.value = t('groups.create_error')
  } finally {
    saving.value = false
  }
}

async function removeExpense(id: string) {
  if (confirm(t('groupDetail.delete_expense_confirm'))) {
    await groupsStore.removeExpense(groupId.value, id)
  }
}

async function leaveGroup() {
  if (!confirm(t('groupDetail.leave_group_confirm'))) return
  await groupsStore.leaveGroup(groupId.value)
  router.push({ name: 'groups' })
}

async function deleteGroup() {
  if (!confirm(t('groupDetail.delete_group_confirm'))) return
  await groupsStore.deleteGroup(groupId.value)
  router.push({ name: 'groups' })
}

// Analytics computed values
const categorySpend = computed(() => {
  const spend: Record<string, number> = {}
  groupsStore.expenses
    .filter((e) => !e.isSettlement)
    .forEach((e) => {
      const cat = e.category || 'other-expense'
      spend[cat] = (spend[cat] || 0) + e.amount
    })
  return Object.entries(spend).map(([category, amount]) => ({ category, amount }))
})

const memberSpent = computed(() => {
  if (!group.value) return []
  const spent: Record<string, number> = {}
  group.value.memberUids.forEach((uid) => {
    spent[uid] = 0
  })
  groupsStore.expenses
    .filter((e) => !e.isSettlement)
    .forEach((e) => {
      spent[e.paidBy] = (spent[e.paidBy] || 0) + e.amount
    })
  return group.value.memberUids.map((uid) => ({
    uid,
    name: memberName(uid),
    amount: spent[uid],
  })).sort((a, b) => b.amount - a.amount)
})

const maxSpent = computed(() => {
  const max = Math.max(...memberSpent.value.map((m) => m.amount), 0)
  return max > 0 ? max : 100
})

const totalSettlements = computed(() => {
  return groupsStore.expenses
    .filter((e) => e.isSettlement)
    .reduce((sum, e) => sum + e.amount, 0)
})
</script>

<template>
  <div v-if="groupsStore.loading" class="flex justify-center py-10 font-sans">
    <span class="loading loading-spinner loading-lg text-primary"></span>
  </div>

  <div v-else-if="!group" class="flex flex-col items-center gap-3 py-10 font-sans">
    <p class="text-sm opacity-60">{{ t('groupDetail.no_group_error') }}</p>
    <router-link :to="{ name: 'groups' }" class="btn btn-sm">{{ t('groupDetail.back_to_groups') }}</router-link>
  </div>

  <div v-else class="flex flex-col gap-4 font-sans">
    <div class="flex items-center gap-2">
      <button class="btn btn-circle btn-ghost btn-sm" @click="router.push({ name: 'groups' })">
        <ChevronLeft class="w-5 h-5" />
      </button>
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-lg font-bold">{{ group.name }}</h2>
        <p class="text-xs opacity-60">
          {{ t('groupDetail.total_spent') }} {{ formatMoney(totalSpent) }} · {{ t('groups.members_badge', { count: group.memberUids.length }) }}
        </p>
      </div>
      <button v-if="isOwner" class="btn btn-ghost btn-sm text-error font-sans" @click="deleteGroup">
        {{ t('groupDetail.delete_group') }}
      </button>
      <button v-else class="btn btn-ghost btn-sm text-error font-sans" @click="leaveGroup">
        {{ t('groupDetail.leave_group') }}
      </button>
    </div>

    <!-- สมาชิก + เชิญเพิ่ม -->
    <div class="card bg-base-100 shadow">
      <div class="card-body p-4">
        <h3 class="card-title text-base">{{ t('groupDetail.members_title') }}</h3>
        <div class="flex flex-wrap gap-2">
          <span v-for="uid in group.memberUids" :key="uid" class="badge badge-ghost gap-1 font-sans">
            {{ memberName(uid) }}
          </span>
          <span
            v-for="email in group.invites"
            :key="email"
            class="badge badge-outline gap-1 opacity-70 font-sans"
          >
            ⏳ {{ email }}
            <button
              class="ml-1 flex items-center"
              :title="t('groupDetail.copy_invite_link')"
              @click="copyInviteLink"
            >
              <Copy class="w-3 h-3 text-primary" />
            </button>
            <button
              class="ml-1 flex items-center"
              :title="t('groupDetail.resend_invite_email')"
              :disabled="inviteBusyEmail === email"
              @click="resendInviteEmail(email)"
            >
              <Mail class="w-3 h-3 text-info" />
            </button>
            <button class="ml-1 flex items-center" :title="t('groupDetail.cancel_invite_confirm', { email })" @click="cancelInvite(email)">
              <X class="w-3 h-3 text-error" />
            </button>
          </span>
        </div>
        <div class="mt-2">
          <button type="button" class="btn btn-outline btn-sm gap-2 font-sans" @click="copyInviteLink">
            <Copy class="w-4 h-4" />
            {{ t('groupDetail.copy_invite_link') }}
          </button>
        </div>
        <form class="mt-2 flex gap-2" @submit.prevent="sendInvite">
          <input
            v-model="inviteEmail"
            type="email"
            :placeholder="t('groupDetail.invite_placeholder')"
            class="input input-bordered input-sm flex-1 font-sans"
          />
          <button type="submit" class="btn btn-primary btn-sm font-sans" :disabled="inviting">
            <span v-if="inviting" class="loading loading-spinner loading-xs"></span>
            {{ t('groupDetail.invite_btn') }}
          </button>
        </form>
        <p v-if="inviteError" class="text-xs text-error font-sans">{{ inviteError }}</p>
        <p v-else-if="inviteSuccess" class="text-xs text-success font-sans">{{ inviteSuccess }}</p>
        <p class="text-xs opacity-50 font-sans">
          {{ t('groupDetail.invite_info') }}
        </p>
      </div>
    </div>

    <div class="tabs tabs-boxed bg-base-200 p-1 w-full flex justify-stretch mb-2">
      <button
        class="tab flex-1 text-sm font-semibold rounded-lg"
        :class="{ 'tab-active bg-primary text-primary-content': activeTab === 'expenses' }"
        @click="activeTab = 'expenses'"
      >
        {{ t('groupDetail.expenses_tab') }}
      </button>
      <button
        class="tab flex-1 text-sm font-semibold rounded-lg"
        :class="{ 'tab-active bg-primary text-primary-content': activeTab === 'analytics' }"
        @click="activeTab = 'analytics'"
      >
        {{ t('groupDetail.analytics_tab') }}
      </button>
    </div>

    <div v-if="activeTab === 'expenses'" class="flex flex-col gap-4">
      <!-- ใครต้องจ่ายใคร -->
      <div class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <h3 class="card-title text-base font-sans">{{ t('groupDetail.who_owes_whom') }}</h3>
          <p v-if="!transfers.length" class="py-2 text-center text-sm opacity-60 font-sans">
            {{ groupsStore.expenses.length ? t('groupDetail.settle_all') : t('groupDetail.no_expenses_settle') }}
          </p>
          <ul v-else class="flex flex-col gap-2">
            <li
              v-for="(t, i) in transfers"
              :key="i"
              class="flex items-center gap-2 rounded-lg bg-base-200 px-3 py-2 text-sm font-sans"
            >
              <div class="min-w-0 flex-1">
                <span class="font-semibold">{{ memberName(t.from) }}</span>
                <span class="opacity-60 mx-1">{{ $t('groupDetail.paid_to') }}</span>
                <span class="font-semibold">{{ memberName(t.to) }}</span>
              </div>
              <span class="font-bold text-primary mr-2">{{ formatMoney(t.amount) }}</span>
              <button
                class="btn btn-primary btn-xs font-sans px-2"
                @click="openSettleModal(t.from, t.to, t.amount)"
              >
                {{ $t('groupDetail.settle_btn') }}
              </button>
            </li>
          </ul>
        </div>
      </div>

      <!-- ยอดสุทธิรายคน -->
      <div class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <h3 class="card-title text-base font-sans">{{ t('groupDetail.net_balances') }}</h3>
          <ul class="divide-y divide-base-200">
            <li
              v-for="uid in group.memberUids"
              :key="uid"
              class="flex items-center justify-between py-2 text-sm font-sans"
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
          <p class="text-xs opacity-50 font-sans">{{ t('groupDetail.net_balances_desc') }}</p>
        </div>
      </div>

      <!-- รายการค่าใช้จ่าย -->
      <div class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <div class="flex items-center justify-between">
            <h3 class="card-title text-base font-sans">{{ t('groupDetail.expenses_list') }}</h3>
            <button class="btn btn-primary btn-sm flex items-center gap-1 font-sans" @click="openModal">
              <Plus class="w-4 h-4" />
              {{ t('groupDetail.add_expense') }}
            </button>
          </div>

          <div v-if="groupsStore.expensesLoading" class="flex justify-center py-6">
            <span class="loading loading-spinner text-primary"></span>
          </div>
          <p
            v-else-if="!groupsStore.expenses.length"
            class="py-4 text-center text-sm opacity-60 font-sans"
          >
            {{ t('groupDetail.no_expenses') }}
          </p>
          <ul v-else class="divide-y divide-base-200">
            <li
              v-for="e in groupsStore.expenses"
              :key="e.id"
              class="flex items-center gap-3 py-2.5 font-sans"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span v-if="e.isSettlement" class="text-xs">🤝</span>
                  <p class="truncate text-sm font-medium" :class="{ 'opacity-70 italic': e.isSettlement }">
                    {{ e.description }}
                  </p>
                  <button
                    v-if="e.imageData"
                    class="text-primary flex items-center hover:scale-105 transition"
                    @click="viewImage(e.imageData, e.description)"
                  >
                    <span class="badge badge-primary badge-xs py-1 px-1 flex items-center gap-0.5">
                      📎
                    </span>
                  </button>
                </div>
                <p class="text-xs opacity-60 mt-0.5">
                  {{ t('groupDetail.paid_by_label') }} {{ memberName(e.paidBy) }}
                  <template v-if="!e.isSettlement">
                    · {{ t('groupDetail.split_for', { count: e.participants.length }) }}
                    <span v-if="e.splitType && e.splitType !== 'equal'" class="badge badge-ghost badge-xs scale-90">
                      {{ t(`groupDetail.split_${e.splitType}`) }}
                    </span>
                  </template>
                  · {{ dateLabel(e.date) }}
                </p>
              </div>
              <span class="text-sm font-semibold mr-1" :class="e.isSettlement ? 'text-primary' : ''">
                {{ formatMoney(e.amount) }}
              </span>
              <button class="btn btn-circle btn-ghost btn-xs text-info" :title="$t('transactions.edit_transaction')" @click="editExpense(e)">
                <Pencil class="w-3.5 h-3.5" />
              </button>
              <button class="btn btn-circle btn-ghost btn-xs text-error" :title="$t('transactions.delete_confirm')" @click="removeExpense(e.id)">
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- แดชบอร์ดวิเคราะห์ค่าใช้จ่ายกลุ่ม -->
    <div v-else class="flex flex-col gap-4">
      <!-- สรุปตัวเลข -->
      <div class="grid grid-cols-2 gap-3">
        <div class="card bg-base-100 p-3 shadow text-center">
          <span class="text-xs opacity-60">{{ t('groupDetail.total_spent') }}</span>
          <span class="text-lg font-bold text-primary mt-1">{{ formatMoney(totalSpent - totalSettlements) }}</span>
        </div>
        <div class="card bg-base-100 p-3 shadow text-center">
          <span class="text-xs opacity-60">{{ t('groupDetail.total_settlements') }}</span>
          <span class="text-lg font-bold text-success mt-1">{{ formatMoney(totalSettlements) }}</span>
        </div>
      </div>

      <!-- กราฟวงกลมหมวดหมู่ -->
      <div class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <h3 class="card-title text-base font-sans mb-2">{{ t('groupDetail.categories_chart') }}</h3>
          <div v-if="categorySpend.length === 0" class="py-10 text-center text-sm opacity-60">
            {{ t('groupDetail.no_expenses') }}
          </div>
          <ExpenseDoughnut v-else :data="categorySpend" />
        </div>
      </div>

      <!-- สถิติการจ่ายสะสมของสมาชิก -->
      <div class="card bg-base-100 shadow">
        <div class="card-body p-4">
          <h3 class="card-title text-base font-sans mb-3">{{ t('groupDetail.net_spent_chart') }}</h3>
          <div class="flex flex-col gap-3">
            <div v-for="m in memberSpent" :key="m.uid" class="flex flex-col gap-1">
              <div class="flex justify-between text-xs font-medium">
                <span>{{ m.name }}</span>
                <span>{{ formatMoney(m.amount) }}</span>
              </div>
              <progress
                class="progress progress-primary w-full h-2.5"
                :value="m.amount"
                :max="maxSpent"
              ></progress>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- โมดัล เพิ่ม/แก้ไข ค่าใช้จ่าย -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="modalOpen">
      <div class="modal-box font-sans">
        <h3 class="mb-4 text-lg font-bold">
          {{ editingExpenseId ? t('groupDetail.edit_expense') : t('groupDetail.add_expense') }}
        </h3>

        <div class="flex flex-col gap-3">
          <label class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.expense_desc') }}</span>
            <input
              v-model="description"
              type="text"
              :placeholder="t('groupDetail.expense_desc_placeholder')"
              class="input input-bordered w-full font-sans"
            />
          </label>

          <div class="grid grid-cols-2 gap-2">
            <label class="form-control">
              <span class="label-text mb-1">{{ t('groupDetail.amount') }}</span>
              <input
                v-model.number="amount"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                class="input input-bordered w-full font-sans"
              />
            </label>

            <label class="form-control">
              <span class="label-text mb-1">{{ t('groupDetail.categories_chart') }}</span>
              <select v-model="category" class="select select-bordered w-full font-sans">
                <option v-for="cat in expenseCategories" :key="cat.id" :value="cat.id">
                  {{ categoryLabel(cat, t) }}
                </option>
              </select>
            </label>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <label class="form-control">
              <span class="label-text mb-1">{{ t('groupDetail.paid_by') }}</span>
              <select v-model="paidBy" class="select select-bordered w-full font-sans">
                <option v-for="uid in group.memberUids" :key="uid" :value="uid">
                  {{ memberName(uid) }}
                </option>
              </select>
            </label>

            <label class="form-control">
              <span class="label-text mb-1 font-sans">{{ t('groupDetail.date') }}</span>
              <input v-model="date" type="date" class="input input-bordered w-full font-sans" />
            </label>
          </div>

          <!-- การตั้งประเภทการหารเงิน -->
          <div class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.split_type') }}</span>
            <select v-model="splitType" class="select select-bordered w-full font-sans">
              <option value="equal">{{ t('groupDetail.split_equal') }}</option>
              <option value="amount">{{ t('groupDetail.split_amount') }}</option>
              <option value="percentage">{{ t('groupDetail.split_percentage') }}</option>
              <option value="share">{{ t('groupDetail.split_share') }}</option>
            </select>
          </div>

          <!-- ติ๊กเลือกคนร่วมหาร -->
          <div>
            <span class="label-text mb-1 block">{{ t('groupDetail.participants') }}</span>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="uid in group.memberUids"
                :key="uid"
                type="button"
                class="btn btn-xs font-sans"
                :class="participants.includes(uid) ? 'btn-primary' : 'btn-ghost bg-base-200'"
                @click="toggleParticipant(uid)"
              >
                {{ memberName(uid) }}
              </button>
            </div>
          </div>

          <!-- ช่องกรอกสัดส่วนไม่เท่ากัน -->
          <div v-if="splitType !== 'equal'" class="flex flex-col gap-2 bg-base-200 p-3 rounded-lg">
            <div class="flex justify-between items-center mb-1">
              <span class="text-xs font-semibold">{{ t('groupDetail.split_type') }}</span>
              <button type="button" class="btn btn-ghost btn-xs text-primary font-sans px-1" @click="distributeEqually">
                แบ่งเฉลี่ย
              </button>
            </div>
            <div v-for="uid in participants" :key="uid" class="flex items-center justify-between gap-2">
              <span class="text-xs truncate max-w-[150px]">{{ memberName(uid) }}</span>
              <div class="flex items-center gap-1">
                <input
                  v-model.number="splitDetails[uid]"
                  type="number"
                  inputmode="decimal"
                  min="0"
                  step="any"
                  class="input input-bordered input-xs w-24 text-right font-sans"
                />
                <span class="text-xs w-6 text-left opacity-75">
                  {{ splitType === 'amount' ? '฿' : splitType === 'percentage' ? '%' : t('groupDetail.share_unit') }}
                </span>
              </div>
            </div>
          </div>

          <!-- แนบรูปภาพสลิป -->
          <div>
            <span class="label-text mb-1 block">{{ t('groupDetail.settle_slip') }} (ไม่บังคับ)</span>
            <input
              ref="expenseFileInput"
              type="file"
              accept="image/*"
              class="hidden"
              @change="onExpenseFileSelected"
            />

            <div v-if="!expenseSlipData">
              <button
                type="button"
                class="btn btn-outline btn-block btn-sm flex items-center gap-1 font-sans"
                @click="expenseFileInput?.click()"
              >
                <Plus class="w-4 h-4" />
                {{ t('groupDetail.upload_slip_btn') }}
              </button>
            </div>

            <div v-else class="relative flex items-center justify-between p-2 rounded-lg bg-base-200">
              <span class="text-xs text-success flex items-center gap-1 font-semibold font-sans">
                ✓ {{ t('transactions.remove_image') || 'แนบรูปสลิปแล้ว' }}
              </span>
              <button
                type="button"
                class="btn btn-ghost btn-circle btn-xs text-error"
                @click="expenseSlipData = ''"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p v-if="errorMsg" class="text-sm text-error font-sans">{{ errorMsg }}</p>
        </div>

        <div class="modal-action">
          <button class="btn btn-ghost font-sans" @click="modalOpen = false">{{ t('groupDetail.cancel') }}</button>
          <button class="btn btn-primary font-sans" :disabled="saving" @click="saveExpense">
            <span v-if="saving" class="loading loading-spinner loading-sm font-sans"></span>
            {{ t('groupDetail.save') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="modalOpen = false"></div>
    </dialog>

    <!-- โมดัล จ่ายคืนหนี้ (Settle Debt Modal) -->
    <dialog class="modal modal-bottom sm:modal-middle" :open="settleModalOpen">
      <div class="modal-box font-sans">
        <h3 class="mb-4 text-lg font-bold">
          {{ t('groupDetail.settle_modal_title') }}
        </h3>

        <div class="flex flex-col gap-3">
          <div class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.settle_from') }}</span>
            <input type="text" class="input input-bordered w-full font-sans" :value="memberName(settleFrom)" disabled />
          </div>

          <div class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.settle_to') }}</span>
            <input type="text" class="input input-bordered w-full font-sans" :value="memberName(settleTo)" disabled />
          </div>

          <div class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.settle_amount') }}</span>
            <input
              v-model.number="settleAmount"
              type="number"
              inputmode="decimal"
              min="0.01"
              step="0.01"
              class="input input-bordered w-full text-lg font-sans font-bold"
            />
          </div>

          <div>
            <span class="label-text mb-1 block font-sans">{{ t('groupDetail.settle_slip') }}</span>
            <input
              ref="settleFileInput"
              type="file"
              accept="image/*"
              class="hidden"
              @change="onSettleFileSelected"
            />

            <div v-if="!settleSlipData">
              <button
                type="button"
                class="btn btn-outline btn-block btn-sm flex items-center gap-1 font-sans"
                @click="settleFileInput?.click()"
              >
                <Plus class="w-4 h-4" />
                {{ t('groupDetail.upload_slip_btn') }}
              </button>
            </div>

            <div v-else class="relative flex items-center justify-between p-2 rounded-lg bg-base-200">
              <span class="text-xs text-success flex items-center gap-1 font-semibold font-sans">
                ✓ {{ t('transactions.remove_image') || 'แนบรูปสลิปแล้ว' }}
              </span>
              <button
                type="button"
                class="btn btn-ghost btn-circle btn-xs text-error"
                @click="settleSlipData = ''"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p v-if="settleErrorMsg" class="text-sm text-error font-sans">{{ settleErrorMsg }}</p>
        </div>

        <div class="modal-action">
          <button class="btn btn-ghost font-sans" @click="settleModalOpen = false">{{ t('groupDetail.cancel') }}</button>
          <button class="btn btn-primary font-sans" :disabled="settling" @click="saveSettlement">
            <span v-if="settling" class="loading loading-spinner loading-sm"></span>
            {{ t('groupDetail.save') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="settleModalOpen = false"></div>
    </dialog>

    <!-- พรีวิวหลักฐานการโอน (Preview Receipt Modal) -->
    <dialog class="modal" :open="previewOpen">
      <div class="modal-box p-4 max-w-sm">
        <div class="flex justify-between items-center mb-2">
          <h3 class="font-bold text-sm truncate font-sans">{{ previewTitle }}</h3>
          <button class="btn btn-ghost btn-circle btn-xs" @click="previewOpen = false">
            <X class="w-4 h-4" />
          </button>
        </div>
        <img :src="previewImage" class="w-full h-auto rounded-lg shadow-inner max-h-[70vh] object-contain" />
      </div>
      <div class="modal-backdrop" @click="previewOpen = false"></div>
    </dialog>
  </div>
</template>
