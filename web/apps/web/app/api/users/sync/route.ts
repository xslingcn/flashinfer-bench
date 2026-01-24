import { NextResponse } from "next/server"
import { createAuthServer } from "@neondatabase/auth/next/server"
import { neon } from "@neondatabase/serverless"

type GithubAccountInfo = {
  login?: string
}

export async function POST() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500 }
    )
  }

  let authServer
  try {
    authServer = createAuthServer()
  } catch (err) {
    return NextResponse.json(
      { error: "NEON_AUTH_BASE_URL is not configured." },
      { status: 500 }
    )
  }

  const { data: session, error: sessionError } = await authServer.getSession()
  if (sessionError || !session?.user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  const { data: accounts, error: accountsError } =
    await authServer.listAccounts()
  if (accountsError || !Array.isArray(accounts)) {
    return NextResponse.json(
      { error: "Unable to list connected accounts." },
      { status: 403 }
    )
  }

  const githubAccount = accounts.find(
    (account) =>
      typeof account?.providerId === "string" &&
      account.providerId.toLowerCase().includes("github")
  )
  if (!githubAccount || !githubAccount.providerId || !githubAccount.accountId) {
    return NextResponse.json(
      { error: "GitHub account is not linked." },
      { status: 403 }
    )
  }

  const { data: accountInfo, error: accountInfoError } =
    await authServer.accountInfo({
      query: { accountId: githubAccount.accountId },
    })
  if (accountInfoError || !accountInfo?.data) {
    return NextResponse.json(
      { error: "Unable to fetch GitHub account info." },
      { status: 403 }
    )
  }

  const githubData = accountInfo.data as GithubAccountInfo | null
  const githubHandle =
    githubData?.login && typeof githubData.login === "string"
      ? githubData.login
      : null
  if (!githubHandle) {
    return NextResponse.json(
      { error: "Unable to fetch GitHub username. Sign-in was canceled." },
      { status: 403 }
    )
  }

  const sql = neon(databaseUrl)
  await sql`
    insert into users (auth_user_id, github_handle, avatar_url, email, last_seen_at)
    values (${session.user.id}, ${githubHandle}, ${session.user.image ?? null}, ${session.user.email ?? null}, now())
    on conflict (auth_user_id) do nothing
  `
  await sql`
    update users
    set last_seen_at = now()
    where auth_user_id = ${session.user.id}
  `

  return NextResponse.json({ ok: true, github_handle: githubHandle })
}
