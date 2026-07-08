<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGroupsStore } from '../stores/groups'
import { isValidEmail } from '../lib/email'
import type { Group } from '../types'
import { useI18n } from 'vue-i18n'
import { Users, Plus, X, Mail } from 'lucide-vue-next'
import { sendGroupInviteEmail } from '../services/groupInvites'

const route = useRoute()
const router = useRouter()
const groupsStore = useGroupsStore()
const { t } = useI18n()

const modalOpen = ref(false)
const groupName = ref('')
const inviteEmails = ref<string[]>([''])
const creating = ref(false)
const errorMsg = ref('')
const busyInvite = ref('')
const inviteGroupId = computed(() =>
  typeof route.query.invite === 'string' ? route.query.invite : '',
)
const invitedGroupFromLink = computed(() =>
  groupsStore.invitedGroups.find((group) => group.id === inviteGroupId.value),
)
const joinedGroupFromLink = computed(() =>
  groupsStore.groups.find((group) => group.id === inviteGroupId.value),
)

function openModal() {
  groupName.value = ''
  inviteEmails.value = ['']
  errorMsg.value = ''
  modalOpen.value = true
}

function addEmailField() {
  inviteEmails.value.push('')
}

function removeEmailField(index: number) {
  inviteEmails.value.splice(index, 1)
}

async function create() {
  errorMsg.value = ''
  if (!groupName.value.trim()) {
    errorMsg.value = t('groups.name_error')
    return
  }
  const emails = inviteEmails.value.map((e) => e.trim()).filter(Boolean)
  const invalid = emails.find((e) => !isValidEmail(e))
  if (invalid) {
    errorMsg.value = `${t('groupDetail.invite_format_error')}: ${invalid}`
    return
  }
  creating.value = true
  try {
    const id = await groupsStore.createGroup(groupName.value.trim(), emails)
    await Promise.allSettled(
      emails.map((inviteEmail) => sendGroupInviteEmail({ groupId: id, inviteEmail })),
    )
    modalOpen.value = false
    router.push({ name: 'group-detail', params: { id } })
  } catch {
    errorMsg.value = t('groups.create_error')
  } finally {
    creating.value = false
  }
}

async function accept(group: Group) {
  busyInvite.value = group.id
  try {
    await groupsStore.acceptInvite(group.id)
    router.push({ name: 'group-detail', params: { id: group.id } })
  } finally {
    busyInvite.value = ''
  }
}

async function decline(group: Group) {
  if (!confirm(t('groups.decline_confirm', { name: group.name }))) return
  busyInvite.value = group.id
  try {
    await groupsStore.declineInvite(group.id)
  } finally {
    busyInvite.value = ''
  }
}

function ownerName(group: Group): string {
  return group.members[group.ownerUid]?.name ?? 'ไม่ทราบชื่อ'
}
</script>

<template>
  <div class="flex flex-col gap-4 font-sans">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold">{{ t('groups.title') }}</h2>
      <button class="btn btn-primary btn-sm flex items-center gap-1 font-sans" @click="openModal">
        <Plus class="w-4 h-4" />
        {{ t('groups.create_group') }}
      </button>
    </div>

    <div v-if="groupsStore.error" class="alert alert-error text-sm font-sans">
      {{ t('transactions.generic_error') || 'Failed to load data:' }} {{ groupsStore.error }}
    </div>

    <div
      v-if="inviteGroupId && invitedGroupFromLink"
      class="alert alert-info text-sm font-sans shadow-sm"
    >
      <Mail class="w-4 h-4 shrink-0" />
      <span>{{ t('groups.invite_link_found', { name: invitedGroupFromLink.name }) }}</span>
      <button
        class="btn btn-primary btn-sm ml-auto"
        :disabled="busyInvite === invitedGroupFromLink.id"
        @click="accept(invitedGroupFromLink)"
      >
        {{ t('groups.accept') }}
      </button>
    </div>

    <div
      v-else-if="inviteGroupId && joinedGroupFromLink"
      class="alert alert-success text-sm font-sans shadow-sm"
    >
      <Mail class="w-4 h-4 shrink-0" />
      <span>{{ t('groups.invite_link_joined', { name: joinedGroupFromLink.name }) }}</span>
    </div>

    <div
      v-else-if="inviteGroupId && !groupsStore.loading"
      class="alert alert-warning text-sm font-sans shadow-sm"
    >
      <Mail class="w-4 h-4 shrink-0" />
      <span>{{ t('groups.invite_link_missing') }}</span>
    </div>

    <!-- คำเชิญที่รอตอบรับ -->
    <div v-if="groupsStore.invitedGroups.length" class="card border border-primary/40 bg-base-100 shadow font-sans">
      <div class="card-body p-4">
        <h3 class="card-title text-base flex items-center gap-1">
          <Mail class="w-5 h-5 text-primary" />
          {{ t('groups.group_invites') }}
        </h3>
        <ul class="flex flex-col gap-2">
          <li
            v-for="group in groupsStore.invitedGroups"
            :key="group.id"
            class="flex flex-wrap items-center gap-2 rounded-lg bg-base-200 px-3 py-2"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold">{{ group.name }}</p>
              <p class="text-xs opacity-60">{{ t('groups.owner') }} {{ ownerName(group) }}</p>
            </div>
            <button
              class="btn btn-primary btn-sm font-sans"
              :disabled="busyInvite === group.id"
              @click="accept(group)"
            >
              {{ t('groups.accept') }}
            </button>
            <button
              class="btn btn-ghost btn-sm font-sans"
              :disabled="busyInvite === group.id"
              @click="decline(group)"
            >
              {{ t('groups.decline') }}
            </button>
          </li>
        </ul>
      </div>
    </div>

    <div v-if="groupsStore.loading" class="flex justify-center py-10">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <p
      v-else-if="!groupsStore.groups.length && !groupsStore.invitedGroups.length"
      class="py-10 text-center text-sm opacity-60 font-sans"
    >
      {{ t('groups.no_groups') }}
    </p>

    <router-link
      v-for="group in groupsStore.groups"
      :key="group.id"
      :to="{ name: 'group-detail', params: { id: group.id } }"
      class="card bg-base-100 shadow-sm transition hover:shadow-md font-sans"
    >
      <div class="card-body flex-row items-center p-4">
        <span class="p-2 rounded-full bg-primary/10 text-primary">
          <Users class="w-5 h-5" />
        </span>
        <div class="min-w-0 flex-1 ml-2">
          <p class="truncate font-semibold text-sm">{{ group.name }}</p>
          <p class="truncate text-xs opacity-60">
            {{ group.memberUids.map((uid) => group.members[uid]?.name ?? '?').join(', ') }}
          </p>
        </div>
        <span class="badge badge-ghost text-xs">{{ t('groups.members_badge', { count: group.memberUids.length }) }}</span>
        <span v-if="group.invites.length" class="badge badge-outline badge-sm text-xs">
          {{ t('groups.pending_invites') }} {{ group.invites.length }}
        </span>
      </div>
    </router-link>

    <dialog class="modal modal-bottom sm:modal-middle" :open="modalOpen">
      <div class="modal-box font-sans">
        <h3 class="mb-4 text-lg font-bold">{{ t('groups.create_group_title') }}</h3>

        <label class="form-control mb-3">
          <span class="label-text mb-1">{{ t('groups.group_name') }}</span>
          <input
            v-model="groupName"
            type="text"
            :placeholder="t('groups.group_name_placeholder')"
            class="input input-bordered w-full"
          />
        </label>

        <span class="label-text mb-1 block">{{ t('groups.invite_emails') }}</span>
        <div class="flex flex-col gap-2">
          <div v-for="(_, i) in inviteEmails" :key="i" class="flex gap-2">
            <input
              v-model="inviteEmails[i]"
              type="email"
              :placeholder="t('groups.invite_email_placeholder')"
              class="input input-bordered w-full"
            />
            <button
              v-if="inviteEmails.length > 1"
              class="btn btn-ghost btn-square flex items-center justify-center"
              @click="removeEmailField(i)"
            >
              <X class="w-4 h-4 text-error" />
            </button>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm mt-2 flex items-center gap-1" @click="addEmailField">
          <Plus class="w-3.5 h-3.5" />
          {{ t('groups.add_email') }}
        </button>

        <p v-if="errorMsg" class="mt-2 text-sm text-error">{{ errorMsg }}</p>

        <div class="modal-action">
          <button class="btn btn-ghost" @click="modalOpen = false">{{ t('transactions.cancel') }}</button>
          <button class="btn btn-primary" :disabled="creating" @click="create">
            <span v-if="creating" class="loading loading-spinner loading-sm"></span>
            {{ t('groups.create_group_title') }}
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="modalOpen = false"></div>
    </dialog>
  </div>
</template>
