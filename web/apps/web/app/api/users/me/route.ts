import { NextResponse } from "next/server"
import { createAuthServer } from "@neondatabase/auth/next/server"
import { neon } from "@neondatabase/serverless"

export async function GET() {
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

  const sql = neon(databaseUrl)
  await sql`
    update users
    set last_seen_at = now()
    where auth_user_id = ${session.user.id}
  `
  const rows = await sql`
    select github_handle, avatar_url, email
    from users
    where auth_user_id = ${session.user.id}
    limit 1
  `

  if (!rows.length) {
    return NextResponse.json(
      { error: "User profile not found." },
      { status: 404 }
    )
  }

  const user = rows[0]
  return NextResponse.json({
    github_handle: user.github_handle,
    avatar_url: user.avatar_url,
    email: user.email,
  })
}
