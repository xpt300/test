import { buildDependencyGraph } from "@/lib/review-analysis";
import type { ReviewDetails, ReviewQueueItem } from "@/lib/github";

export const mockQueue: ReviewQueueItem[] = [
  {
    id: "acme/web#1842",
    owner: "acme",
    repo: "web",
    number: 1842,
    title: "Refactor review timeline into streamed panels",
    author: "nora",
    avatarUrl: "https://github.com/identicons/nora.png",
    url: "https://github.com/acme/web/pull/1842",
    updatedAt: new Date().toISOString(),
    additions: 428,
    deletions: 171,
    changedFiles: 9,
    commits: 7,
    comments: 8,
    reviewComments: 14,
    draft: false,
    mergeState: "blocked",
    priority: "high",
    reasons: ["Active thread", "Medium churn", "Merge blocked"],
    statusLabel: "Needs structured pass",
  },
  {
    id: "acme/api#1799",
    owner: "acme",
    repo: "api",
    number: 1799,
    title: "Add policy checks before publishing review comments",
    author: "max",
    avatarUrl: "https://github.com/identicons/max.png",
    url: "https://github.com/acme/api/pull/1799",
    updatedAt: new Date(Date.now() - 1000 * 60 * 36).toISOString(),
    additions: 112,
    deletions: 34,
    changedFiles: 4,
    commits: 3,
    comments: 2,
    reviewComments: 3,
    draft: false,
    mergeState: "clean",
    priority: "medium",
    reasons: ["Permission-sensitive path"],
    statusLabel: "Worth a careful read",
  },
];

const files = [
  {
    filename: "src/reviews/timeline.tsx",
    status: "modified",
    additions: 210,
    deletions: 82,
    changes: 292,
    language: "tsx",
    oldContent: `import { ReviewEvent } from "./types";

export function ReviewTimeline({ events }: { events: ReviewEvent[] }) {
  return (
    <div>
      {events.map((event) => (
        <article key={event.id}>{event.body}</article>
      ))}
    </div>
  );
}`,
    newContent: `import { ReviewEvent } from "./types";
import { groupByFile } from "./utils";

export function ReviewTimeline({ events }: { events: ReviewEvent[] }) {
  const groups = groupByFile(events);

  return (
    <section aria-label="Review timeline">
      {groups.map((group) => (
        <article key={group.path} data-density="compact">
          <h3>{group.path}</h3>
          {group.events.map((event) => (
            <p key={event.id}>{event.body}</p>
          ))}
        </article>
      ))}
    </section>
  );
}`,
    imports: ["./types", "./utils"],
    symbols: ["ReviewTimeline", "groups"],
  },
  {
    filename: "src/reviews/utils.ts",
    status: "added",
    additions: 72,
    deletions: 0,
    changes: 72,
    language: "ts",
    oldContent: "",
    newContent: `import type { ReviewEvent } from "./types";

export function groupByFile(events: ReviewEvent[]) {
  const map = new Map<string, ReviewEvent[]>();

  for (const event of events) {
    const key = event.path ?? "conversation";
    map.set(key, [...(map.get(key) ?? []), event]);
  }

  return [...map.entries()].map(([path, groupedEvents]) => ({
    path,
    events: groupedEvents,
  }));
}`,
    imports: ["./types"],
    symbols: ["groupByFile", "map"],
  },
  {
    filename: "src/reviews/types.ts",
    status: "modified",
    additions: 18,
    deletions: 4,
    changes: 22,
    language: "ts",
    oldContent: `export type ReviewEvent = {
  id: string;
  body: string;
};`,
    newContent: `export type ReviewEvent = {
  id: string;
  body: string;
  path?: string;
  severity?: "note" | "risk" | "blocker";
};`,
    imports: [],
    symbols: ["ReviewEvent"],
  },
];

export const mockDetails: ReviewDetails = {
  pull: {
    ...mockQueue[0],
    body: "This PR makes the review conversation easier to scan by grouping comments and file activity.",
    baseRef: "main",
    headRef: "review-timeline-panels",
    baseSha: "base-sha",
    headSha: "head-sha",
  },
  files,
  comments: [],
  reviews: [],
  requestedReviewers: {},
  graph: buildDependencyGraph(files),
};
