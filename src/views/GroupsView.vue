<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGroupsStore } from '../stores/groups'
import { isValidEmail } from '../lib/email'
import type { Group } from '../types'

const router = useRouter()
const groupsStore = useGroupsStore()

const modalOpen = ref(false)
const groupName = ref('')
const inviteEmails = ref<string[]>([''])
const creating = ref(false)
const errorMsg = ref('')
const busyInvite = ref('')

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
    errorMsg.value = 'กรุณาตั้งชื่อกลุ่ม'
    return
  }
  const emails = inviteEmails.value.map((e) => e.trim()).filter(Boolean)
  const invalid = emails.find((e) => !isValidEmail(e))
  if (invalid) {
    errorMsg.value = `รูปแบบอีเมลไม่ถูกต้อง: ${invalid}`
    return
  }
  creating.value = true
  try {
    const id = await groupsStore.createGroup(groupName.value.trim(), emails)
    modalOpen.value = false
    router.push({ name: 'group-detail', params: { id } })
  } catch {
    errorMsg.value = 'สร้างกลุ่มไม่สำเร็จ ลองใหม่อีกครั้ง'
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
  if (!confirm(`ปฏิเสธคำเชิญกลุ่ม "${group.name}"?`)) return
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
  <div class="flex flex-col gap-4">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold">หารค่าใช้จ่าย</h2>
      <button class="btn btn-primary btn-sm" @click="openModal">+ สร้างกลุ่ม</button>
    </div>

    <div v-if="groupsStore.error" class="alert alert-error text-sm">
      โหลดข้อมูลไม่สำเร็จ: {{ groupsStore.error }}
    </div>

    <!-- คำเชิญที่รอตอบรับ -->
    <div v-if="groupsStore.invitedGroups.length" class="card border border-primary/40 bg-base-100 shadow">
      <div class="card-body p-4">
        <h3 class="card-title text-base">📨 คำเชิญเข้ากลุ่ม</h3>
        <ul class="flex flex-col gap-2">
          <li
            v-for="group in groupsStore.invitedGroups"
            :key="group.id"
            class="flex flex-wrap items-center gap-2 rounded-lg bg-base-200 px-3 py-2"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold">{{ group.name }}</p>
              <p class="text-xs opacity-60">ชวนโดย {{ ownerName(group) }}</p>
            </div>
            <button
              class="btn btn-primary btn-sm"
              :disabled="busyInvite === group.id"
              @click="accept(group)"
            >
              ตอบรับ
            </button>
            <button
              class="btn btn-ghost btn-sm"
              :disabled="busyInvite === group.id"
              @click="decline(group)"
            >
              ปฏิเสธ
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
      class="py-10 text-center text-sm opacity-60"
    >
      ยังไม่มีกลุ่ม สร้างกลุ่มแล้วเชิญเพื่อนผ่านอีเมลได้เลย
    </p>

    <router-link
      v-for="group in groupsStore.groups"
      :key="group.id"
      :to="{ name: 'group-detail', params: { id: group.id } }"
      class="card bg-base-100 shadow-sm transition hover:shadow-md"
    >
      <div class="card-body flex-row items-center p-4">
        <span class="text-2xl">👥</span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold">{{ group.name }}</p>
          <p class="truncate text-xs opacity-60">
            {{ group.memberUids.map((uid) => group.members[uid]?.name ?? '?').join(', ') }}
          </p>
        </div>
        <span class="badge badge-ghost">{{ group.memberUids.length }} คน</span>
        <span v-if="group.invites.length" class="badge badge-outline badge-sm">
          รอตอบรับ {{ group.invites.length }}
        </span>
      </div>
    </router-link>

    <dialog class="modal modal-bottom sm:modal-middle" :open="modalOpen">
      <div class="modal-box">
        <h3 class="mb-4 text-lg font-bold">สร้างกลุ่มใหม่</h3>

        <label class="form-control mb-3">
          <span class="label-text mb-1">ชื่อกลุ่ม</span>
          <input
            v-model="groupName"
            type="text"
            placeholder="เช่น ทริปเชียงใหม่"
            class="input input-bordered w-full"
          />
        </label>

        <span class="label-text mb-1 block">เชิญเพื่อนด้วยอีเมล (เพิ่มทีหลังได้)</span>
        <div class="flex flex-col gap-2">
          <div v-for="(_, i) in inviteEmails" :key="i" class="flex gap-2">
            <input
              v-model="inviteEmails[i]"
              type="email"
              placeholder="friend@example.com"
              class="input input-bordered w-full"
            />
            <button
              v-if="inviteEmails.length > 1"
              class="btn btn-ghost btn-square"
              @click="removeEmailField(i)"
            >
              ✕
            </button>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm mt-2" @click="addEmailField">
          + เพิ่มอีเมล
        </button>

        <p v-if="errorMsg" class="mt-2 text-sm text-error">{{ errorMsg }}</p>

        <div class="modal-action">
          <button class="btn btn-ghost" @click="modalOpen = false">ยกเลิก</button>
          <button class="btn btn-primary" :disabled="creating" @click="create">
            <span v-if="creating" class="loading loading-spinner loading-sm"></span>
            สร้างกลุ่ม
          </button>
        </div>
      </div>
      <div class="modal-backdrop" @click="modalOpen = false"></div>
    </dialog>
  </div>
</template>
