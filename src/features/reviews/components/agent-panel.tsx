"use client";

import { useMemo, useState } from "react";
import { Bot, CheckCircle2, Send, ShieldCheck, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ReviewDetails } from "@/lib/github";
import type { Messages } from "@/lib/i18n";

const personas = [
  "staff engineer",
  "software engineer",
  "frontend",
  "performance",
  "maintainability",
  "product",
  "security",
];

export function AgentPanel({
  details,
  dict,
  githubConnected,
}: {
  details: ReviewDetails;
  dict: Messages;
  githubConnected: boolean;
}) {
  const [persona, setPersona] = useState(personas[0]);
  const [question, setQuestion] = useState("");
  const [draft, setDraft] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [status, setStatus] = useState("");
  const files = useMemo(
    () =>
      details.files.map((file) => ({
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
      })),
    [details.files],
  );

  async function askAgent() {
    setStatus("");
    const response = await fetch("/api/agent/draft", {
      method: "POST",
      body: JSON.stringify({
        persona,
        question,
        title: details.pull.title,
        files,
      }),
    });
    const payload = (await response.json()) as { draft: string };
    setDraft(payload.draft);
    setReviewBody(payload.draft);
  }

  async function publish(event: "COMMENT" | "APPROVE" | "REQUEST_CHANGES") {
    if (!githubConnected) {
      setStatus(dict.copy.connectBeforePublish);
      return;
    }

    setPublishing(true);
    setStatus("");

    try {
      const response = await fetch("/api/github/review", {
        method: "POST",
        body: JSON.stringify({
          owner: details.pull.owner,
          repo: details.pull.repo,
          pullNumber: details.pull.number,
          body: reviewBody,
          event,
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      setStatus(dict.copy.reviewPublished);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : dict.copy.publishFailed);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <aside className="flex min-h-[680px] flex-col border-t border-border bg-sidebar/60 lg:min-h-0 lg:border-t-0 lg:border-l">
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Bot className="size-4" />
          {dict.sections.agent}
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {dict.copy.agentHint}
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-auto px-4 py-4">
        <div className="grid grid-cols-2 gap-2">
          {personas.map((item) => (
            <Button
              key={item}
              variant={persona === item ? "default" : "outline"}
              size="sm"
              onClick={() => setPersona(item)}
              className="justify-start"
            >
              <ShieldCheck className="size-3.5" />
              {item}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          <Textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={dict.copy.agentQuestionPlaceholder}
            className="min-h-24 resize-none"
          />
          <Button onClick={askAgent} className="w-full">
            <Sparkles className="size-4" />
            {dict.actions.askAgent}
          </Button>
        </div>

        <Textarea
          value={reviewBody}
          onChange={(event) => setReviewBody(event.target.value)}
          placeholder={dict.copy.draftPlaceholder}
          className="min-h-80 resize-none font-mono text-xs leading-5"
        />

        {draft ? (
          <div className="rounded-md border border-border bg-background/70 p-3 text-xs leading-5 text-muted-foreground">
            <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-400" />
            {dict.copy.draftGenerated}
          </div>
        ) : null}

        {status ? (
          <div className="rounded-md border border-border bg-background/70 p-3 text-xs leading-5 text-muted-foreground">
            {status}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-border p-3">
        <Button
          variant="outline"
          size="sm"
          disabled={publishing || !reviewBody}
          onClick={() => publish("COMMENT")}
        >
          <Send className="size-3.5" />
          {dict.actions.comment}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={publishing || !reviewBody}
          onClick={() => publish("REQUEST_CHANGES")}
        >
          {dict.actions.requestChanges}
        </Button>
        <Button
          size="sm"
          disabled={publishing}
          onClick={() => publish("APPROVE")}
        >
          {dict.actions.approve}
        </Button>
      </div>
    </aside>
  );
}
