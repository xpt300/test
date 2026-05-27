import { auth } from "../../auth";

import { ReviewApp } from "@/features/reviews";
import { isGithubOAuthConfigured, isOryConfigured } from "@/lib/env";

export default async function Home() {
  const session = await auth();

  return (
    <ReviewApp
      githubConfigured={isGithubOAuthConfigured()}
      oryConfigured={isOryConfigured()}
      user={session?.user}
    />
  );
}
