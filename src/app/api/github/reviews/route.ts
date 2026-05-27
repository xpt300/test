import { NextResponse } from "next/server";

import { getReviewQueue } from "@/lib/github";
import { getGithubToken } from "@/lib/github-session";

export async function GET() {
  const token = await getGithubToken();

  if (!token) {
    return NextResponse.json(
      { error: "GitHub is not connected" },
      { status: 401 },
    );
  }

  return NextResponse.json(await getReviewQueue(token));
}
