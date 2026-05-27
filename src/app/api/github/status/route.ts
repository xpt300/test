import { NextResponse } from "next/server";

import { getViewer } from "@/lib/github";
import { getGithubToken } from "@/lib/github-session";

export async function GET() {
  const token = await getGithubToken();

  if (!token) {
    return NextResponse.json({ connected: false });
  }

  try {
    const viewer = await getViewer(token);
    return NextResponse.json({ connected: true, viewer });
  } catch {
    return NextResponse.json({ connected: false });
  }
}
