"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@flashinfer-bench/ui"

import { extractSession, neonAuth, neonAuthEnabled } from "@/lib/neon-auth"

export default function AuthCallbackPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncAttempted, setSyncAttempted] = useState(false)
  const sessionState = neonAuth.useSession()
  const session = extractSession(sessionState?.data ?? sessionState ?? null)
  const isPending =
    typeof sessionState === "object" && sessionState !== null
      ? Boolean((sessionState as { isPending?: boolean }).isPending)
      : false

  const nextPath = useMemo(() => {
    const next = searchParams.get("next")
    return next && next.startsWith("/") ? next : "/"
  }, [searchParams])

  useEffect(() => {
    if (!neonAuthEnabled) {
      setError("Neon Auth is not configured. Set NEXT_PUBLIC_NEON_AUTH_URL.")
      return
    }
    if (!session?.user) {
      if (!isPending) {
        setError("Sign-in failed. Please try again.")
      }
      return
    }
    if (syncing || syncAttempted) return
    setSyncAttempted(true)
    setSyncing(true)
    fetch("/api/users/sync", { method: "POST" })
      .then(async (res) => {
        if (res.ok) {
          router.replace(nextPath)
          return
        }
        const body = await res.json().catch(() => null)
        const message =
          body?.error ??
          "Unable to fetch GitHub username. Sign-in was canceled."
        setError(message)
        await neonAuth.signOut()
      })
      .catch((err) => {
        console.error("User sync failed", err)
        setError("Unable to sync user profile. Sign-in was canceled.")
        neonAuth.signOut().catch(() => {})
      })
      .finally(() => setSyncing(false))
  }, [isPending, nextPath, router, session, syncAttempted, syncing])

  if (!error) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-[720px] flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-2xl font-semibold">Completing sign-in...</h1>
        <p className="text-sm text-muted-foreground">
          If the page does not redirect automatically, please wait a moment.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-[720px] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold">Sign-in not completed</h1>
      <p className="text-sm text-muted-foreground">{error}</p>
      <Button variant="outline" onClick={() => router.replace("/")}>
        Back to home
      </Button>
    </div>
  )
}
