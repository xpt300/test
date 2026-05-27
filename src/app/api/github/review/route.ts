import { NextRequest, NextResponse } from "next/server";

import { submitReview } from "@/lib/github";
import { getGithubToken } from "@/lib/github-session";

type ReviewRequest = {
  owner?: string;
  repo?: string;
  pullNumber?: number;
  body?: string;
  event?: "COMMENT" | "APPROVE" | "REQUEST_CHANGES";
};

export async function POST(request: NextRequest) {
  const token = await getGithubToken();

  if (!token) {
    return NextResponse.json(
      { error: "GitHub is not connected" },
      { status: 401 },
    );
  }

  const input = (await request.json()) as ReviewRequest;

  if (
    !input.owner ||
    !input.repo ||
    !input.pullNumber ||
    !input.body ||
    !input.event
  ) {
    return NextResponse.json({ error: "Invalid review payload" }, { status: 400 });
  }

  const review = await submitReview(token, {
    owner: input.owner,
    repo: input.repo,
    pullNumber: input.pullNumber,
    body: input.body,
    event: input.event,
  });

  return NextResponse.json({ review });
}
