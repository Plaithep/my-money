<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGroupsStore } from '../stores/groups'
import { useAuthStore } from '../stores/auth'
import { memberBalances, settle } from '../lib/settlement'
import { formatMoney } from '../lib/money'
import { dateLabel, todayStr } from '../lib/dates'
import { isValidEmail, normalizeEmail } from '../lib/email'
import type { GroupExpense } from '../types'
import { useI18n } from 'vue-i18n'
import { ChevronLeft, Pencil, Trash2, Plus, X } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const groupsStore = useGroupsStore()
const authStore = useAuthStore()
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
const inviteError = ref('')

async function sendInvite() {
  inviteError.value = ''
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
    inviteEmail.value = ''
  } catch {
    inviteError.value = t('groupDetail.invite_error')
  } finally {
    inviting.value = false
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
const saving = ref(false)
const errorMsg = ref('')
const editingExpenseId = ref<string | null>(null)

function openModal() {
  if (!group.value) return
  description.value = ''
  amount.value = null
  paidBy.value = myUid.value
  participants.value = [...group.value.memberUids]
  date.value = todayStr()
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
  errorMsg.value = ''
  editingExpenseId.value = e.id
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
  saving.value = true
  try {
    const expenseData = {
      description: description.value.trim(),
      amount: amount.value,
      paidBy: paidBy.value,
      participants: [...participants.value],
      date: date.value,
    }
    if (editingExpenseId.value) {
      await groupsStore.updateExpense(groupId.value, editingExpenseId.value, expenseData)
    } else {
      await groupsStore.addExpense(groupId.value, expenseData)
    }
    modalOpen.value = false
  } catch {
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
            <button class="ml-1 flex items-center" :title="t('groupDetail.cancel_invite_confirm', { email })" @click="cancelInvite(email)">
              <X class="w-3 h-3 text-error" />
            </button>
          </span>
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
        <p class="text-xs opacity-50 font-sans">
          {{ t('groupDetail.invite_info') }}
        </p>
      </div>
    </div>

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
            <span class="font-semibold">{{ memberName(t.from) }}</span>
            <span class="opacity-60">{{ $t('groupDetail.paid_to') }}</span>
            <span class="font-semibold">{{ memberName(t.to) }}</span>
            <span class="ml-auto font-bold text-primary">{{ formatMoney(t.amount) }}</span>
          </li>
        </ul>
      </div>
    </div>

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
            class="flex items-center gap-3 py-2 font-sans"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ e.description }}</p>
              <p class="text-xs opacity-60">
                {{ t('groupDetail.paid_by_label') }} {{ memberName(e.paidBy) }} · {{ t('groupDetail.split_for', { count: e.participants.length }) }} ·
                {{ dateLabel(e.date) }}
              </p>
            </div>
            <span class="text-sm font-semibold mr-1">{{ formatMoney(e.amount) }}</span>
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

          <label class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.amount') }}</span>
            <input
              v-model.number="amount"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              class="input input-bordered w-full text-lg font-sans"
            />
          </label>

          <label class="form-control">
            <span class="label-text mb-1">{{ t('groupDetail.paid_by') }}</span>
            <select v-model="paidBy" class="select select-bordered w-full font-sans">
              <option v-for="uid in group.memberUids" :key="uid" :value="uid">
                {{ memberName(uid) }}
              </option>
            </select>
          </label>

          <div>
            <span class="label-text mb-1 block">{{ t('groupDetail.participants') }}</span>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="uid in group.memberUids"
                :key="uid"
                class="btn btn-sm font-sans"
                :class="participants.includes(uid) ? 'btn-primary' : 'btn-ghost bg-base-200'"
                @click="toggleParticipant(uid)"
              >
                {{ memberName(uid) }}
              </button>
            </div>
          </div>

          <label class="form-control">
            <span class="label-text mb-1 font-sans">{{ t('groupDetail.date') }}</span>
            <input v-model="date" type="date" class="input input-bordered w-full font-sans" />
          </label>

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
  </div>
</template>
