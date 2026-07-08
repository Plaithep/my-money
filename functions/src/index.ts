import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { defineSecret, defineString } from 'firebase-functions/params'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { Resend } from 'resend'

if (!getApps().length) {
  initializeApp()
}

const resendApiKey = defineSecret('RESEND_API_KEY')
const inviteEmailFrom = defineString('INVITE_EMAIL_FROM')
const appBaseUrl = defineString('APP_BASE_URL')

interface GroupMemberInfo {
  name?: string
  email?: string
}

interface GroupDoc {
  name?: string
  memberUids?: string[]
  members?: Record<string, GroupMemberInfo>
  invites?: string[]
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function isValidInviteLink(link: string, groupId: string): boolean {
  try {
    const url = new URL(link)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && url.searchParams.get('invite') === groupId
  } catch {
    return false
  }
}

export const sendGroupInviteEmail = onCall(
  { secrets: [resendApiKey] },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Please sign in first.')
    }

    const groupId = typeof request.data?.groupId === 'string' ? request.data.groupId.trim() : ''
    const rawEmail =
      typeof request.data?.inviteEmail === 'string' ? request.data.inviteEmail : ''
    const inviteEmail = normalizeEmail(rawEmail)
    const providedLink =
      typeof request.data?.inviteLink === 'string' ? request.data.inviteLink.trim() : ''

    if (!groupId || !inviteEmail) {
      throw new HttpsError('invalid-argument', 'groupId and inviteEmail are required.')
    }

    const snapshot = await getFirestore().collection('groups').doc(groupId).get()
    if (!snapshot.exists) {
      throw new HttpsError('not-found', 'Group not found.')
    }

    const group = snapshot.data() as GroupDoc
    const members = group.members ?? {}
    const memberUids = group.memberUids ?? []
    const invites = group.invites ?? []

    if (!memberUids.includes(request.auth.uid)) {
      throw new HttpsError('permission-denied', 'Only members can send invites.')
    }

    const memberEmails = Object.values(members)
      .map((member) => normalizeEmail(member.email ?? ''))
      .filter(Boolean)

    if (memberEmails.includes(inviteEmail)) {
      throw new HttpsError('failed-precondition', 'This email is already a member.')
    }

    if (!invites.includes(inviteEmail)) {
      throw new HttpsError('failed-precondition', 'This email does not have a pending invite.')
    }

    const fallbackLink = `${appBaseUrl.value().replace(/\/$/, '')}/groups?invite=${encodeURIComponent(groupId)}`
    const inviteLink = isValidInviteLink(providedLink, groupId) ? providedLink : fallbackLink
    const senderName = members[request.auth.uid]?.name || request.auth.token.email || 'A friend'
    const groupName = group.name || 'My Money group'

    const resend = new Resend(resendApiKey.value())
    await resend.emails.send({
      from: inviteEmailFrom.value(),
      to: inviteEmail,
      subject: `${senderName} invited you to join "${groupName}" on My Money`,
      text:
        `${senderName} invited you to join "${groupName}" on My Money.\n\n` +
        `Open this link to view the invite:\n${inviteLink}\n\n` +
        `Sign in with ${inviteEmail} to accept it.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="margin-bottom: 12px;">You're invited to split expenses on My Money</h2>
          <p><strong>${escapeHtml(senderName)}</strong> invited you to join <strong>${escapeHtml(groupName)}</strong>.</p>
          <p>Open the link below, then sign in with <strong>${escapeHtml(inviteEmail)}</strong> to accept the invite.</p>
          <p style="margin: 24px 0;">
            <a href="${escapeHtml(inviteLink)}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 18px; border-radius: 10px;">View invite</a>
          </p>
          <p style="font-size: 14px; color: #6b7280;">If the button does not work, use this link:</p>
          <p style="font-size: 14px; word-break: break-all;">
            <a href="${escapeHtml(inviteLink)}">${escapeHtml(inviteLink)}</a>
          </p>
        </div>
      `,
    })

    return { ok: true, sentTo: inviteEmail }
  },
)
