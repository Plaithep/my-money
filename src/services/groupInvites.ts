import { httpsCallable } from 'firebase/functions'
import { functions } from '../firebase'

export interface SendGroupInviteEmailPayload {
  groupId: string
  inviteEmail: string
}

function invitePath(groupId: string): string {
  return `/groups?invite=${encodeURIComponent(groupId)}`
}

export function buildGroupInviteLink(groupId: string, origin = window.location.origin): string {
  return new URL(invitePath(groupId), origin).toString()
}

export async function copyGroupInviteLink(groupId: string): Promise<string> {
  const link = buildGroupInviteLink(groupId)
  await navigator.clipboard.writeText(link)
  return link
}

export async function sendGroupInviteEmail(payload: SendGroupInviteEmailPayload) {
  const call = httpsCallable<
    SendGroupInviteEmailPayload & { inviteLink: string },
    { ok: boolean; sentTo: string }
  >(functions, 'sendGroupInviteEmail')

  return call({
    ...payload,
    inviteLink: buildGroupInviteLink(payload.groupId),
  })
}
