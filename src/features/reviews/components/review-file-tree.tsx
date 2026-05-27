"use client";

import type { CSSProperties } from "react";
import type { GitStatusEntry } from "@pierre/trees";
import { FileTree, useFileTree } from "@pierre/trees/react";

import type { ReviewFile } from "@/lib/github";

export function ReviewFileTree({
  files,
  className,
}: {
  files: ReviewFile[];
  className?: string;
}) {
  const paths = files.map((file) => file.filename);
  const gitStatus: GitStatusEntry[] = files.map((file) => ({
    path: file.filename,
    status:
      file.status === "added"
        ? "added"
        : file.status === "removed"
          ? "deleted"
          : file.status === "renamed"
            ? "renamed"
            : "modified",
  }));
  const { model } = useFileTree({
    paths,
    gitStatus,
    search: true,
    icons: { set: "standard", colored: false },
    initialExpandedPaths: ["src", "app", "components", "lib"],
    fileTreeSearchMode: "hide-non-matches",
  });

  return (
    <FileTree
      model={model}
      className={className}
      style={
        {
          "--trees-bg-override": "var(--sidebar)",
          "--trees-bg-muted-override":
            "color-mix(in oklab, var(--foreground) 7%, transparent)",
          "--trees-border-color-override": "var(--border)",
          "--trees-fg-muted-override": "var(--muted-foreground)",
          "--trees-fg-override": "var(--foreground)",
          "--trees-font-family-override": "var(--font-sans)",
          "--trees-input-bg-override": "var(--background)",
          "--trees-search-bg-override": "var(--background)",
          "--trees-search-fg-override": "var(--foreground)",
          "--trees-theme-list-active-selection-bg":
            "color-mix(in oklab, var(--primary) 18%, transparent)",
          "--trees-theme-list-hover-bg":
            "color-mix(in oklab, var(--foreground) 8%, transparent)",
          "--trees-theme-focus-ring": "var(--ring)",
        } as CSSProperties
      }
    />
  );
}
