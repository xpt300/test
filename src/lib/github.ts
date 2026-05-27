import {
  buildDependencyGraph,
  deriveReviewSignals,
  extractImports,
  guessLanguage,
  patchToFileContents,
  sortFilesForReview,
} from "@/lib/review-analysis";

const GITHUB_API_VERSION = "2026-03-10";

type GithubUser = {
  login: string;
  avatar_url: string;
  html_url: string;
};

type SearchItem = {
  number: number;
  title: string;
  html_url: string;
  repository_url: string;
  updated_at: string;
  draft?: boolean;
  pull_request?: {
    url: string;
  };
  user?: GithubUser;
};

type SearchResponse = {
  total_count: number;
  items: SearchItem[];
};

type GithubPull = {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  state: string;
  draft: boolean;
  additions: number;
  deletions: number;
  changed_files: number;
  comments: number;
  review_comments: number;
  commits: number;
  mergeable_state?: string;
  created_at: string;
  updated_at: string;
  user: GithubUser;
  base: {
    ref: string;
    sha: string;
    repo: {
      full_name: string;
      default_branch: string;
    };
  };
  head: {
    ref: string;
    sha: string;
  };
};

export type ReviewQueueItem = {
  id: string;
  owner: string;
  repo: string;
  number: number;
  title: string;
  author: string;
  avatarUrl: string;
  url: string;
  updatedAt: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: number;
  comments: number;
  reviewComments: number;
  draft: boolean;
  mergeState: string;
  priority: "low" | "medium" | "high";
  reasons: string[];
  statusLabel: string;
};

export type ReviewFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
  language: string;
  previousFilename?: string;
  oldContent?: string;
  newContent?: string;
  imports: string[];
  symbols: string[];
};

export type ReviewDetails = {
  pull: ReviewQueueItem & {
    body: string;
    baseRef: string;
    headRef: string;
    baseSha: string;
    headSha: string;
  };
  files: ReviewFile[];
  comments: unknown[];
  reviews: unknown[];
  requestedReviewers: unknown;
  graph: ReturnType<typeof buildDependencyGraph>;
};

export async function githubFetch<T>(
  token: string,
  path: string,
  init: RequestInit = {},
) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub ${response.status}: ${body}`);
  }

  return (await response.json()) as T;
}

export async function getViewer(token: string) {
  return githubFetch<GithubUser>(token, "/user");
}

function parseRepoUrl(repositoryUrl: string) {
  const [, owner, repo] =
    repositoryUrl.match(/repos\/([^/]+)\/([^/]+)$/) ?? [];

  return { owner, repo };
}

function normalizeQueueItem(pull: GithubPull): ReviewQueueItem {
  const [owner, repo] = pull.base.repo.full_name.split("/");
  const signals = deriveReviewSignals({
    additions: pull.additions,
    deletions: pull.deletions,
    changedFiles: pull.changed_files,
    commits: pull.commits,
    reviewComments: pull.review_comments,
    draft: pull.draft,
    mergeState: pull.mergeable_state ?? "unknown",
  });

  return {
    id: `${pull.base.repo.full_name}#${pull.number}`,
    owner,
    repo,
    number: pull.number,
    title: pull.title,
    author: pull.user.login,
    avatarUrl: pull.user.avatar_url,
    url: pull.html_url,
    updatedAt: pull.updated_at,
    additions: pull.additions,
    deletions: pull.deletions,
    changedFiles: pull.changed_files,
    commits: pull.commits,
    comments: pull.comments,
    reviewComments: pull.review_comments,
    draft: pull.draft,
    mergeState: pull.mergeable_state ?? "unknown",
    priority: signals.priority,
    reasons: signals.reasons,
    statusLabel: signals.statusLabel,
  };
}

export async function getReviewQueue(token: string) {
  const viewer = await getViewer(token);
  const orgFilter = process.env.GITHUB_ORG
    ? ` org:${process.env.GITHUB_ORG}`
    : "";
  const query = `is:open is:pr review-requested:${viewer.login}${orgFilter}`;
  const search = await githubFetch<SearchResponse>(
    token,
    `/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=20`,
  );

  const pulls = await Promise.all(
    search.items.slice(0, 12).map(async (item) => {
      const { owner, repo } = parseRepoUrl(item.repository_url);
      return githubFetch<GithubPull>(
        token,
        `/repos/${owner}/${repo}/pulls/${item.number}`,
      );
    }),
  );

  return {
    viewer,
    totalCount: search.total_count,
    items: pulls.map(normalizeQueueItem),
  };
}

async function getFileContents(
  token: string,
  owner: string,
  repo: string,
  path: string,
  ref: string,
) {
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(path).replaceAll("%2F", "/")}?ref=${ref}`,
    {
      headers: {
        Accept: "application/vnd.github.raw",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
      },
    },
  );

  if (!response.ok) {
    return undefined;
  }

  return response.text();
}

export async function getPullDetails(
  token: string,
  owner: string,
  repo: string,
  number: string,
): Promise<ReviewDetails> {
  const pull = await githubFetch<GithubPull>(
    token,
    `/repos/${owner}/${repo}/pulls/${number}`,
  );
  const [files, comments, reviews, requestedReviewers] = await Promise.all([
    githubFetch<
      Array<{
        filename: string;
        status: string;
        additions: number;
        deletions: number;
        changes: number;
        patch?: string;
        previous_filename?: string;
      }>
    >(token, `/repos/${owner}/${repo}/pulls/${number}/files?per_page=100`),
    githubFetch<unknown[]>(
      token,
      `/repos/${owner}/${repo}/pulls/${number}/comments?per_page=100`,
    ),
    githubFetch<unknown[]>(
      token,
      `/repos/${owner}/${repo}/pulls/${number}/reviews?per_page=100`,
    ),
    githubFetch<unknown>(
      token,
      `/repos/${owner}/${repo}/pulls/${number}/requested_reviewers`,
    ),
  ]);

  const orderedFiles = sortFilesForReview(files);
  const filesWithContents = await Promise.all(
    orderedFiles.map(async (file, index) => {
      const shouldFetchContent =
        index < 10 && /\.(tsx?|jsx?)$/.test(file.filename);
      const [oldContent, newContent] = shouldFetchContent
        ? await Promise.all([
            file.status === "added"
              ? Promise.resolve("")
              : getFileContents(
                  token,
                  owner,
                  repo,
                  file.previous_filename ?? file.filename,
                  pull.base.sha,
                ),
            file.status === "removed"
              ? Promise.resolve("")
              : getFileContents(token, owner, repo, file.filename, pull.head.sha),
          ])
        : [undefined, undefined];

      const fallback = patchToFileContents(file.patch ?? "");
      const finalOldContent = oldContent ?? fallback.oldContent;
      const finalNewContent = newContent ?? fallback.newContent;

      return {
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        changes: file.changes,
        patch: file.patch,
        language: guessLanguage(file.filename),
        previousFilename: file.previous_filename,
        oldContent: finalOldContent,
        newContent: finalNewContent,
        imports: extractImports(finalNewContent),
        symbols: extractSymbols(finalNewContent),
      };
    }),
  );

  const queueItem = normalizeQueueItem(pull);

  return {
    pull: {
      ...queueItem,
      body: pull.body ?? "",
      baseRef: pull.base.ref,
      headRef: pull.head.ref,
      baseSha: pull.base.sha,
      headSha: pull.head.sha,
    },
    files: filesWithContents,
    comments,
    reviews,
    requestedReviewers,
    graph: buildDependencyGraph(filesWithContents),
  };
}

function extractSymbols(contents = "") {
  const symbols = new Set<string>();
  const symbolPattern =
    /\b(?:function|class|interface|type|const|let|var)\s+([A-Za-z_$][\w$]*)/g;

  for (const match of contents.matchAll(symbolPattern)) {
    if (match[1] && symbols.size < 20) {
      symbols.add(match[1]);
    }
  }

  return [...symbols];
}

export async function submitReview(
  token: string,
  input: {
    owner: string;
    repo: string;
    pullNumber: number;
    body: string;
    event: "COMMENT" | "APPROVE" | "REQUEST_CHANGES";
  },
) {
  return githubFetch<unknown>(
    token,
    `/repos/${input.owner}/${input.repo}/pulls/${input.pullNumber}/reviews`,
    {
      method: "POST",
      body: JSON.stringify({
        body: input.body,
        event: input.event,
      }),
    },
  );
}
