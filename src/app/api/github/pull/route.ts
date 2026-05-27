import { NextRequest, NextResponse } from "next/server";

import { getPullDetails } from "@/lib/github";
import { getGithubToken } from "@/lib/github-session";

export async function GET(request: NextRequest) {
  const token = await getGithubToken();

  if (!token) {
    return NextResponse.json(
      { error: "GitHub is not connected" },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const owner = url.searchParams.get("owner");
  const repo = url.searchParams.get("repo");
  const number = url.searchParams.get("number");

  if (!owner || !repo || !number) {
    return NextResponse.json(
      { error: "Missing owner, repo, or number" },
      { status: 400 },
    );
  }

  return NextResponse.json(await getPullDetails(token, owner, repo, number));
}
