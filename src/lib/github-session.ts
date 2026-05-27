import { randomBytes } from "crypto";

import { cookies } from "next/headers";

import { decryptText, encryptText } from "@/lib/crypto";

export const GITHUB_TOKEN_COOKIE = "review_cockpit_gh";
export const GITHUB_STATE_COOKIE = "review_cockpit_gh_state";

export function createOAuthState() {
  return randomBytes(24).toString("base64url");
}

export async function saveGithubToken(token: string) {
  const cookieStore = await cookies();

  cookieStore.set(GITHUB_TOKEN_COOKIE, encryptText(token), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getGithubToken() {
  const cookieStore = await cookies();
  const value = cookieStore.get(GITHUB_TOKEN_COOKIE)?.value;

  if (!value) {
    return null;
  }

  try {
    return decryptText(value);
  } catch {
    return null;
  }
}

export async function clearGithubToken() {
  const cookieStore = await cookies();
  cookieStore.delete(GITHUB_TOKEN_COOKIE);
}
