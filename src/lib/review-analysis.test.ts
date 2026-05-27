import { describe, expect, it } from "vitest";

import {
  buildDependencyGraph,
  deriveReviewSignals,
  extractImports,
  patchToFileContents,
  sortFilesForReview,
} from "@/lib/review-analysis";

describe("review-analysis", () => {
  it("prioritizes risky pull requests clearly", () => {
    expect(
      deriveReviewSignals({
        additions: 800,
        deletions: 240,
        changedFiles: 18,
        commits: 14,
        reviewComments: 2,
        draft: false,
        mergeState: "dirty",
      }),
    ).toMatchObject({
      priority: "high",
      statusLabel: "Needs structured pass",
    });
  });

  it("extracts only local dependencies", () => {
    expect(
      extractImports(`
        import React from "react";
        import { Button } from "./button";
        const module = await import("../data/review");
        const fs = require("node:fs");
      `),
    ).toEqual(["./button", "../data/review"]);
  });

  it("sorts manifest files before tests and docs", () => {
    const files = sortFilesForReview([
      { filename: "README.md", additions: 20, deletions: 1, status: "modified" },
      {
        filename: "src/widget.test.ts",
        additions: 20,
        deletions: 1,
        status: "modified",
      },
      {
        filename: "package.json",
        additions: 2,
        deletions: 1,
        status: "modified",
      },
    ]);

    expect(files.map((file) => file.filename)).toEqual([
      "package.json",
      "src/widget.test.ts",
      "README.md",
    ]);
  });

  it("reconstructs old and new content from a hunk patch", () => {
    expect(
      patchToFileContents(`@@ -1,2 +1,2 @@
 const a = 1;
-const b = 2;
+const b = 3;`),
    ).toEqual({
      oldContent: "const a = 1;\nconst b = 2;",
      newContent: "const a = 1;\nconst b = 3;",
    });
  });

  it("builds progressive graph nodes for files, deps, and symbols", () => {
    const graph = buildDependencyGraph([
      {
        filename: "src/app.ts",
        status: "modified",
        additions: 12,
        deletions: 4,
        imports: ["./auth"],
        symbols: ["loadReview"],
      },
    ]);

    expect(graph.nodes).toHaveLength(3);
    expect(graph.links).toHaveLength(2);
  });
});
