import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../firebase'
import { normalizeEmail } from '../lib/email'
import { useAuthStore } from './auth'
import { useProfileStore } from './profile'
import type { Group, GroupExpense, GroupMemberInfo } from '../types'

export const useGroupsStore = defineStore('groups', () => {
  const authStore = useAuthStore()
  const profileStore = useProfileStore()

  /** กลุ่มที่เราเป็นสมาชิกแล้ว */
  const groups = ref<Group[]>([])
  /** กลุ่มที่มีคำเชิญมาถึงเรา (ยังไม่ตอบรับ) */
  const invitedGroups = ref<Group[]>([])
  const loading = ref(false)
  const error = ref('')

  // ค่าใช้จ่ายของกลุ่มที่กำลังเปิดดูอยู่
  const expenses = ref<GroupExpense[]>([])
  const expensesLoading = ref(false)

  let unsubGroups: Unsubscribe | null = null
  let unsubInvites: Unsubscribe | null = null
  let unsubExpenses: Unsubscribe | null = null
  let currentUid = ''
  let currentGroupId = ''

  function me() {
    const user = authStore.user
    if (!user) throw new Error('ยังไม่ได้ login')
    return {
      uid: user.uid,
      email: user.email ? normalizeEmail(user.email) : '',
      name: user.displayName || user.email || 'ผู้ใช้',
    }
  }

  /** ข้อมูลสมาชิกของเราเอง พร้อม PromptPay จากโปรไฟล์ (ถ้ามี) */
  function myMemberInfo(): GroupMemberInfo {
    const { email, name } = me()
    const promptPayId = profileStore.profile.promptPayId?.trim()
    return { name, email, ...(promptPayId ? { promptPayId } : {}) }
  }

  function toGroup(id: string, data: Record<string, unknown>): Group {
    const g = data as Partial<Omit<Group, 'id'>>
    return {
      id,
      name: g.name || '',
      ownerUid: g.ownerUid || '',
      memberUids: g.memberUids || [],
      members: g.members || {},
      invites: g.invites || [],
      createdAt: g.createdAt || 0,
    }
  }

  function subscribe() {
    const user = authStore.user
    if (!user || user.uid === currentUid) return
    stop()
    currentUid = user.uid
    loading.value = true

    const groupsQuery = query(
      collection(db, 'groups'),
      where('memberUids', 'array-contains', user.uid),
    )
    unsubGroups = onSnapshot(
      groupsQuery,
      (snapshot) => {
        groups.value = snapshot.docs
          .map((d) => toGroup(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt)
        loading.value = false
      },
      (err) => {
        error.value = err.message
        loading.value = false
      },
    )

    // ฟังคำเชิญที่ส่งมาที่ email ของเรา
    if (user.email) {
      const invitesQuery = query(
        collection(db, 'groups'),
        where('invites', 'array-contains', normalizeEmail(user.email)),
      )
      unsubInvites = onSnapshot(
        invitesQuery,
        (snapshot) => {
          invitedGroups.value = snapshot.docs
            .map((d) => toGroup(d.id, d.data()))
            .sort((a, b) => b.createdAt - a.createdAt)
        },
        (err) => {
          error.value = err.message
        },
      )
    }
  }

  function subscribeExpenses(groupId: string) {
    if (groupId === currentGroupId) return
    unsubExpenses?.()
    currentGroupId = groupId
    expenses.value = []
    expensesLoading.value = true
    unsubExpenses = onSnapshot(
      collection(db, 'groups', groupId, 'expenses'),
      (snapshot) => {
        expenses.value = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as GroupExpense)
          .sort((a, b) => b.createdAt - a.createdAt)
        expensesLoading.value = false
      },
      (err) => {
        error.value = err.message
        expensesLoading.value = false
      },
    )
  }

  function stop() {
    unsubGroups?.()
    unsubInvites?.()
    unsubExpenses?.()
    unsubGroups = null
    unsubInvites = null
    unsubExpenses = null
    currentUid = ''
    currentGroupId = ''
    groups.value = []
    invitedGroups.value = []
    expenses.value = []
  }

  /** สร้างกลุ่ม: เราเป็นสมาชิกคนแรก แล้วส่งคำเชิญตาม email ที่ใส่มา */
  async function createGroup(name: string, inviteEmails: string[]): Promise<string> {
    const { uid, email } = me()
    const invites = [...new Set(inviteEmails.map(normalizeEmail))].filter(
      (e) => e && e !== email,
    )
    const docRef = await addDoc(collection(db, 'groups'), {
      name,
      ownerUid: uid,
      memberUids: [uid],
      members: { [uid]: myMemberInfo() },
      invites,
      createdAt: Date.now(),
    })
    return docRef.id
  }

  async function invite(groupId: string, inviteEmail: string) {
    await updateDoc(doc(db, 'groups', groupId), {
      invites: arrayUnion(normalizeEmail(inviteEmail)),
    })
  }

  async function cancelInvite(groupId: string, inviteEmail: string) {
    await updateDoc(doc(db, 'groups', groupId), {
      invites: arrayRemove(normalizeEmail(inviteEmail)),
    })
  }

  /** ตอบรับคำเชิญ: ย้ายตัวเองจาก invites เข้า members */
  async function acceptInvite(groupId: string) {
    const { uid, email } = me()
    await updateDoc(doc(db, 'groups', groupId), {
      invites: arrayRemove(email),
      memberUids: arrayUnion(uid),
      [`members.${uid}`]: myMemberInfo(),
    })
  }

  /** ตั้ง/แก้ PromptPay ID ของตัวเองในกลุ่มนี้ */
  async function setMyPromptPay(groupId: string, promptPayId: string) {
    const { uid } = me()
    await updateDoc(doc(db, 'groups', groupId), {
      [`members.${uid}.promptPayId`]: promptPayId.trim(),
    })
  }

  async function declineInvite(groupId: string) {
    const { email } = me()
    await updateDoc(doc(db, 'groups', groupId), { invites: arrayRemove(email) })
  }

  /** ออกจากกลุ่ม (เจ้าของกลุ่มออกไม่ได้ ต้องลบกลุ่มแทน) */
  async function leaveGroup(groupId: string) {
    const { uid } = me()
    await updateDoc(doc(db, 'groups', groupId), {
      memberUids: arrayRemove(uid),
      [`members.${uid}`]: deleteField(),
    })
  }

  async function deleteGroup(groupId: string) {
    // ลบ expenses ในกลุ่มก่อน แล้วค่อยลบตัวกลุ่ม
    const snapshot = await getDocs(collection(db, 'groups', groupId, 'expenses'))
    await Promise.all(snapshot.docs.map((d) => deleteDoc(d.ref)))
    await deleteDoc(doc(db, 'groups', groupId))
  }

  function cleanUndefined(obj: any) {
    const clean: any = {}
    Object.keys(obj).forEach((key) => {
      if (obj[key] !== undefined) {
        clean[key] = obj[key]
      }
    })
    return clean
  }

  async function addExpense(
    groupId: string,
    expense: Omit<GroupExpense, 'id' | 'createdAt'>,
  ) {
    await addDoc(collection(db, 'groups', groupId, 'expenses'), {
      ...cleanUndefined(expense),
      createdAt: Date.now(),
    })
  }

  async function removeExpense(groupId: string, expenseId: string) {
    await deleteDoc(doc(db, 'groups', groupId, 'expenses', expenseId))
  }

  async function updateExpense(
    groupId: string,
    expenseId: string,
    expense: Omit<GroupExpense, 'id' | 'createdAt'>,
  ) {
    const updateData = cleanUndefined(expense)
    if (expense.splitDetails === undefined) {
      updateData.splitDetails = deleteField()
    }
    if (expense.imageData === undefined) {
      updateData.imageData = deleteField()
    }
    if (expense.items === undefined) {
      updateData.items = deleteField()
    }
    await updateDoc(
      doc(db, 'groups', groupId, 'expenses', expenseId),
      updateData,
    )
  }

  return {
    groups,
    invitedGroups,
    loading,
    error,
    expenses,
    expensesLoading,
    subscribe,
    subscribeExpenses,
    stop,
    createGroup,
    invite,
    cancelInvite,
    acceptInvite,
    setMyPromptPay,
    declineInvite,
    leaveGroup,
    deleteGroup,
    addExpense,
    removeExpense,
    updateExpense,
  }
})
