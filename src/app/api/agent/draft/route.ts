import { NextRequest, NextResponse } from "next/server";

import { createAgentDraft } from "@/lib/review-analysis";

type DraftRequest = {
  persona?: string;
  question?: string;
  title?: string;
  files?: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
  }>;
};

export async function POST(request: NextRequest) {
  const body = (await request.json()) as DraftRequest;

  return NextResponse.json({
    draft: createAgentDraft({
      persona: body.persona ?? "staff engineer",
      question: body.question ?? "",
      title: body.title ?? "Selected pull request",
      files: body.files ?? [],
    }),
  });
}
