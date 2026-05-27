"use client";

import { useMemo } from "react";
import { parseDiffFromFile, type CodeViewItem } from "@pierre/diffs";
import { CodeView } from "@pierre/diffs/react";

import type { ReviewFile } from "@/lib/github";

export function ReviewDiffView({
  emptyMessage,
  files,
}: {
  emptyMessage: string;
  files: ReviewFile[];
}) {
  const items = useMemo<CodeViewItem[]>(() => {
    return files
      .filter((file) => file.oldContent != null || file.newContent != null)
      .map((file) => ({
        id: `diff:${file.filename}`,
        type: "diff",
        fileDiff: parseDiffFromFile(
          {
            name: file.previousFilename ?? file.filename,
            contents: file.oldContent ?? "",
            cacheKey: `${file.filename}:old:${file.deletions}`,
          },
          {
            name: file.filename,
            contents: file.newContent ?? "",
            cacheKey: `${file.filename}:new:${file.additions}`,
          },
        ),
      }));
  }, [files]);

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <CodeView
      items={items}
      className="h-full overflow-auto"
      options={{
        theme: { dark: "pierre-dark", light: "pierre-light" },
        themeType: "dark",
        stickyHeaders: true,
        diffStyle: "split",
        overflow: "scroll",
        lineDiffType: "word-alt",
        enableGutterUtility: true,
        hunkSeparators: "line-info-basic",
        layout: { paddingTop: 8, paddingBottom: 24, gap: 12 },
      }}
    />
  );
}
