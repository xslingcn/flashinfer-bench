"use client"

import { useCallback, useMemo, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { Github } from "lucide-react"

import { Button } from "@flashinfer-bench/ui"

import {
  extractSession,
  neonAuth,
  neonAuthEnabled,
  type NeonAuthSession,
} from "@/lib/neon-auth"

function getDisplayName(user?: NeonAuthSession["user"]) {
  return user?.name || user?.email || "Signed in"
}

function getAvatarUrl(user?: NeonAuthSession["user"]) {
  return user?.image || user?.avatar_url || user?.avatarUrl || ""
}

export function AuthButton() {
  const sessionState = neonAuth.useSession()
  const session = extractSession(sessionState?.data ?? sessionState ?? null)
  const isPending =
    typeof sessionState === "object" && sessionState !== null
      ? Boolean((sessionState as { isPending?: boolean }).isPending)
      : false
  const [error, setError] = useState<string | null>(null)
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const currentPath = useMemo(() => {
    const query = searchParams.toString()
    return query ? `${pathname}?${query}` : pathname
  }, [pathname, searchParams])

  const handleSignIn = useCallback(async () => {
    if (!neonAuthEnabled) {
      setError("Neon Auth is not configured. Set NEXT_PUBLIC_NEON_AUTH_URL.")
      return
    }
    setError(null)
    await neonAuth.signIn.social({
      provider: "github",
      callbackURL: `${window.location.origin}/auth/callback?next=${encodeURIComponent(currentPath)}`,
    })
  }, [currentPath])

  const handleSignOut = useCallback(async () => {
    if (!neonAuthEnabled) return
    setError(null)
    try {
      await neonAuth.signOut()
    } catch (err) {
      console.error("Failed to sign out", err)
      setError("Sign out failed. Please retry.")
    }
  }, [])

  if (!neonAuthEnabled) {
    return (
      <Button variant="outline" size="sm" disabled>
        GitHub sign-in unavailable
      </Button>
    )
  }

  if (isPending) {
    return (
      <Button variant="outline" size="sm" disabled>
        Checking sign-in...
      </Button>
    )
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleSignIn}>
          <Github className="mr-2 h-4 w-4" />
          Sign in with GitHub
        </Button>
        {error ? (
          <span className="hidden text-xs text-destructive md:inline">
            {error}
          </span>
        ) : null}
      </div>
    )
  }

  const displayName = getDisplayName(session.user)
  const avatarUrl = getAvatarUrl(session.user)

  return (
    <div className="flex items-center gap-3">
      <div className="hidden items-center gap-2 md:flex">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className="h-7 w-7 rounded-full"
          />
        ) : (
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            {displayName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <span className="text-sm text-foreground">{displayName}</span>
      </div>
      <Button variant="ghost" size="sm" onClick={handleSignOut}>
        Sign out
      </Button>
    </div>
  )
}
