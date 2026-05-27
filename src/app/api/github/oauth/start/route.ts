import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { getAppUrl, isGithubOAuthConfigured } from "@/lib/env";
import { createOAuthState, GITHUB_STATE_COOKIE } from "@/lib/github-session";

export async function GET() {
  if (!isGithubOAuthConfigured()) {
    return NextResponse.redirect(`${getAppUrl()}/?setup=github`);
  }

  const state = createOAuthState();
  const cookieStore = await cookies();
  cookieStore.set(GITHUB_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });

  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID ?? "",
    redirect_uri: `${getAppUrl()}/api/github/oauth/callback`,
    scope: process.env.GITHUB_OAUTH_SCOPES || "repo read:org user:email",
    state,
  });

  return NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`,
  );
}
