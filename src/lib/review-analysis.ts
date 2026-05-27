type SignalInput = {
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: number;
  reviewComments: number;
  draft: boolean;
  mergeState: string;
};

type FileLike = {
  filename: string;
  additions: number;
  deletions: number;
  status: string;
};

type GraphFile = FileLike & {
  imports?: string[];
  symbols?: string[];
};

export function deriveReviewSignals(input: SignalInput) {
  const churn = input.additions + input.deletions;
  const reasons: string[] = [];
  let score = 0;

  if (input.draft) {
    score -= 2;
    reasons.push("Draft");
  }

  if (input.mergeState === "dirty" || input.mergeState === "blocked") {
    score += 3;
    reasons.push("Merge blocked");
  }

  if (input.changedFiles > 12) {
    score += 2;
    reasons.push("Large surface");
  }

  if (churn > 900) {
    score += 3;
    reasons.push("High churn");
  } else if (churn > 300) {
    score += 2;
    reasons.push("Medium churn");
  }

  if (input.commits > 10) {
    score += 1;
    reasons.push("Many commits");
  }

  if (input.reviewComments > 12) {
    score += 1;
    reasons.push("Active thread");
  }

  if (reasons.length === 0) {
    reasons.push("Ready for first pass");
  }

  const priority: "low" | "medium" | "high" =
    score >= 4 ? "high" : score >= 2 ? "medium" : ("low" as const);

  return {
    priority,
    reasons,
    statusLabel:
      priority === "high"
        ? "Needs structured pass"
        : priority === "medium"
          ? "Worth a careful read"
          : "Quick review candidate",
  };
}

export function sortFilesForReview<T extends FileLike>(files: T[]) {
  const weights = new Map<string, number>([
    ["package.json", -20],
    ["pnpm-lock.yaml", 30],
    ["package-lock.json", 30],
    ["yarn.lock", 30],
  ]);

  return [...files].sort((a, b) => {
    const aWeight =
      weights.get(a.filename) ??
      (a.filename.includes("/test") || a.filename.includes(".test.")
        ? 10
        : a.filename.endsWith(".md")
          ? 20
          : 0);
    const bWeight =
      weights.get(b.filename) ??
      (b.filename.includes("/test") || b.filename.includes(".test.")
        ? 10
        : b.filename.endsWith(".md")
          ? 20
          : 0);

    return aWeight - bWeight || b.additions + b.deletions - (a.additions + a.deletions);
  });
}

export function extractImports(contents = "") {
  const imports = new Set<string>();
  const patterns = [
    /import\s+(?:type\s+)?(?:[\s\S]*?)\s+from\s+["']([^"']+)["']/g,
    /import\s*\(\s*["']([^"']+)["']\s*\)/g,
    /require\(\s*["']([^"']+)["']\s*\)/g,
    /export\s+(?:type\s+)?(?:[\s\S]*?)\s+from\s+["']([^"']+)["']/g,
  ];

  for (const pattern of patterns) {
    for (const match of contents.matchAll(pattern)) {
      const value = match[1];

      if (value?.startsWith(".")) {
        imports.add(value);
      }
    }
  }

  return [...imports].slice(0, 30);
}

export function guessLanguage(filename: string) {
  if (filename.endsWith(".tsx")) return "tsx";
  if (filename.endsWith(".ts")) return "ts";
  if (filename.endsWith(".jsx")) return "jsx";
  if (filename.endsWith(".js")) return "js";
  if (filename.endsWith(".json")) return "json";
  if (filename.endsWith(".css")) return "css";
  if (filename.endsWith(".md")) return "md";
  return "text";
}

export function patchToFileContents(patch: string) {
  const oldLines: string[] = [];
  const newLines: string[] = [];

  for (const line of patch.split("\n")) {
    if (line.startsWith("@@")) {
      continue;
    }

    if (line.startsWith("+")) {
      newLines.push(line.slice(1));
      continue;
    }

    if (line.startsWith("-")) {
      oldLines.push(line.slice(1));
      continue;
    }

    const context = line.startsWith(" ") ? line.slice(1) : line;
    oldLines.push(context);
    newLines.push(context);
  }

  return {
    oldContent: oldLines.join("\n"),
    newContent: newLines.join("\n"),
  };
}

export function buildDependencyGraph(files: GraphFile[]) {
  const nodes = new Map<
    string,
    { id: string; label: string; group: string; value: number; color: string }
  >();
  const links: Array<{ source: string; target: string; label: string }> = [];

  for (const file of files.slice(0, 24)) {
    nodes.set(file.filename, {
      id: file.filename,
      label: file.filename.split("/").at(-1) ?? file.filename,
      group: "changed",
      value: Math.max(2, Math.min(12, file.additions + file.deletions)),
      color:
        file.status === "added"
          ? "#42d392"
          : file.status === "removed"
            ? "#ff6b6b"
            : "#8ab4f8",
    });

    for (const imported of file.imports ?? []) {
      const importId = `${file.filename}:${imported}`;
      nodes.set(importId, {
        id: importId,
        label: imported,
        group: "dependency",
        value: 2,
        color: "#d2a85f",
      });
      links.push({
        source: file.filename,
        target: importId,
        label: "imports",
      });
    }

    for (const symbol of (file.symbols ?? []).slice(0, 6)) {
      const symbolId = `${file.filename}#${symbol}`;
      nodes.set(symbolId, {
        id: symbolId,
        label: symbol,
        group: "symbol",
        value: 1.5,
        color: "#b8f2e6",
      });
      links.push({
        source: file.filename,
        target: symbolId,
        label: "declares",
      });
    }
  }

  return {
    nodes: [...nodes.values()],
    links,
  };
}

export function createAgentDraft(input: {
  persona: string;
  question: string;
  files: FileLike[];
  title: string;
}) {
  const churn = input.files.reduce(
    (sum, file) => sum + file.additions + file.deletions,
    0,
  );
  const hotFiles = sortFilesForReview(input.files)
    .slice(0, 4)
    .map((file) => `- ${file.filename} (+${file.additions}/-${file.deletions})`)
    .join("\n");

  return [
    `Persona: ${input.persona}`,
    `Question: ${input.question || "What should I verify first?"}`,
    "",
    `Draft review angle for "${input.title}":`,
    `Start with the files carrying most product or runtime risk, then verify tests around the changed path. Total visible churn: ${churn} lines.`,
    "",
    "Suggested pass:",
    "1. Read the entry point and data-flow changes first.",
    "2. Check whether public behavior changed without tests.",
    "3. Look for permission, loading, and error-state regressions.",
    "4. Leave narrow comments that name the observed risk and the expected fix.",
    "",
    "Files to inspect first:",
    hotFiles || "- No files loaded yet.",
  ].join("\n");
}
