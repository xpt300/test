import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { getAppUrl, isGithubOAuthConfigured } from "@/lib/env";
import {
  GITHUB_STATE_COOKIE,
  saveGithubToken,
} from "@/lib/github-session";

type TokenResponse = {
  access_token?: string;
  error?: string;
  error_description?: string;
};

export async function GET(request: NextRequest) {
  if (!isGithubOAuthConfigured()) {
    return NextResponse.redirect(`${getAppUrl()}/?setup=github`);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GITHUB_STATE_COOKIE)?.value;
  cookieStore.delete(GITHUB_STATE_COOKIE);

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${getAppUrl()}/?github=state-error`);
  }

  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${getAppUrl()}/api/github/oauth/callback`,
    }),
  });
  const token = (await tokenResponse.json()) as TokenResponse;

  if (!token.access_token) {
    const error = token.error_description ?? token.error ?? "missing-token";
    return NextResponse.redirect(
      `${getAppUrl()}/?github=${encodeURIComponent(error)}`,
    );
  }

  await saveGithubToken(token.access_token);

  return NextResponse.redirect(`${getAppUrl()}/?github=connected`);
}
