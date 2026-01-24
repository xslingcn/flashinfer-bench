"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { ChevronDown, Github } from "lucide-react"

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@flashinfer-bench/ui"

import {
  extractSession,
  neonAuth,
  neonAuthEnabled,
  type NeonAuthSession,
} from "@/lib/neon-auth"

type UserProfileResponse = {
  github_handle?: string | null
  avatar_url?: string | null
  email?: string | null
}

export function AuthButton() {
  const sessionState = neonAuth.useSession()
  const session = extractSession(sessionState?.data ?? sessionState ?? null)
  const userId = session?.user?.id ?? null
  const isPending =
    typeof sessionState === "object" && sessionState !== null
      ? Boolean((sessionState as { isPending?: boolean }).isPending)
      : false
  const [error, setError] = useState<string | null>(null)
  const [githubHandle, setGithubHandle] = useState<string | null>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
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

  useEffect(() => {
    if (!userId) {
      setGithubHandle(null)
      setAvatarUrl(null)
      setEmail(null)
      setProfileLoading(false)
      return
    }
    let canceled = false
    setProfileLoading(true)
    fetch("/api/users/me", { method: "GET", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null
        const body = (await res.json().catch(() => null)) as
          | UserProfileResponse
          | null
        return body
      })
      .then((profile) => {
        if (canceled) return
        const handle =
          profile?.github_handle && typeof profile.github_handle === "string"
            ? profile.github_handle
            : null
        const avatar =
          profile?.avatar_url && typeof profile.avatar_url === "string"
            ? profile.avatar_url
            : null
        const profileEmail =
          profile?.email && typeof profile.email === "string"
            ? profile.email
            : null
        setGithubHandle(handle)
        setAvatarUrl(avatar)
        setEmail(profileEmail)
      })
      .catch(() => {
        if (canceled) return
        setGithubHandle(null)
        setEmail(null)
      })
      .finally(() => {
        if (!canceled) setProfileLoading(false)
      })
    return () => {
      canceled = true
    }
  }, [userId])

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

  const displayHandle = githubHandle || (profileLoading ? "Loading..." : "Unknown")
  const displayAvatarUrl =
    avatarUrl || session.user.image || session.user.avatar_url || session.user.avatarUrl || ""
  const displayEmail = email || session.user.email || ""

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-2 focus-visible:ring-0 focus-visible:ring-offset-0 data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
        >
          {displayAvatarUrl ? (
            <img
              src={displayAvatarUrl}
              alt={displayHandle}
              className="h-7 w-7 rounded-full"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
              {displayHandle.slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="hidden text-sm text-foreground md:inline">
            {displayHandle}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span className="truncate text-sm">{displayHandle}</span>
          {displayEmail ? (
            <span className="truncate text-xs text-muted-foreground">
              {displayEmail}
            </span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
