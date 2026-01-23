"use client"

import { createAuthClient } from "@neondatabase/auth"
import { BetterAuthReactAdapter } from "@neondatabase/auth/react/adapters"

type NeonAuthUser = {
  name?: string | null
  email?: string | null
  image?: string | null
  avatar_url?: string | null
  avatarUrl?: string | null
}

export type NeonAuthSession = {
  user?: NeonAuthUser | null
} & Record<string, unknown>

const authUrl =
  process.env.NEXT_PUBLIC_NEON_AUTH_URL ??
  process.env.NEON_AUTH_URL ??
  ""

const authClient = authUrl
  ? createAuthClient(authUrl, { adapter: BetterAuthReactAdapter() })
  : null

const stubAuth = {
  useSession: () => ({ data: null, isPending: false }),
  signIn: { social: async () => {} },
  signOut: async () => {},
} as unknown as ReturnType<typeof createAuthClient>

export const neonAuth = authClient ?? stubAuth
export const neonAuthEnabled = Boolean(authClient)

export function extractSession(result: unknown): NeonAuthSession | null {
  if (!result || typeof result !== "object") return null
  const record = result as Record<string, unknown>
  const data = record.data as Record<string, unknown> | undefined
  const sessionCandidate =
    (data?.session as NeonAuthSession | undefined) ??
    (record.session as NeonAuthSession | undefined)
  const userCandidate =
    (data?.user as NeonAuthUser | undefined) ??
    (record.user as NeonAuthUser | undefined)

  if (sessionCandidate && typeof sessionCandidate === "object") {
    if (userCandidate && !(sessionCandidate as NeonAuthSession).user) {
      return { ...sessionCandidate, user: userCandidate }
    }
    return sessionCandidate
  }

  if (data && typeof data === "object") {
    const dataRecord = data as NeonAuthSession
    if (dataRecord.user || userCandidate) {
      return { ...dataRecord, user: dataRecord.user ?? userCandidate }
    }
  }

  if (record && typeof record === "object") {
    const recordSession = record as NeonAuthSession
    if (recordSession.user || userCandidate) {
      return { ...recordSession, user: recordSession.user ?? userCandidate }
    }
  }

  return null
}
