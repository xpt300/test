import { NextResponse } from "next/server";

import { getAppUrl } from "@/lib/env";
import { clearGithubToken } from "@/lib/github-session";

export async function GET() {
  await clearGithubToken();

  return NextResponse.redirect(getAppUrl());
}
