"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileCode2,
  Files,
  GitFork,
  GitPullRequest,
  Home,
  Inbox,
  Languages,
  LogIn,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sun,
  TreePine,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DependencyGraph3d } from "@/features/reviews/components/dependency-graph-3d";
import { ReviewDiffView } from "@/features/reviews/components/review-diff-view";
import { ReviewFileTree } from "@/features/reviews/components/review-file-tree";
import { mockDetails, mockQueue } from "@/features/reviews/data/mock-data";
import { dictionaries, type Locale, type Messages } from "@/lib/i18n";
import type { ReviewDetails, ReviewQueueItem } from "@/lib/github";

type GithubStatus = {
  connected: boolean;
  viewer?: {
    login: string;
    avatar_url: string;
  };
};

type View = "home" | "recap" | "review" | "settings";
type AppTheme = "light" | "dark";
const themeStorageKey = "review-cockpit-theme";

export function ReviewApp({
  oryConfigured,
  githubConfigured,
  user,
}: {
  oryConfigured: boolean;
  githubConfigured: boolean;
  user?: { name?: string | null; email?: string | null; image?: string | null };
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  const dict = dictionaries[locale] as Messages;
  const [view, setView] = useState<View>("home");
  const [theme, setTheme] = useState<AppTheme>("dark");
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [queue, setQueue] = useState<ReviewQueueItem[]>(mockQueue);
  const [details, setDetails] = useState<ReviewDetails>(mockDetails);
  const [selectedId, setSelectedId] = useState(mockQueue[0].id);
  const [githubStatus, setGithubStatus] = useState<GithubStatus>({
    connected: false,
  });
  const [loading, setLoading] = useState(false);
  const [usingDemo, setUsingDemo] = useState(true);

  const totalChurn = useMemo(
    () => details.files.reduce((sum, file) => sum + file.changes, 0),
    [details.files],
  );
  const priorityFiles = useMemo(() => details.files.slice(0, 4), [details.files]);

  async function refreshQueue() {
    setLoading(true);

    try {
      const statusResponse = await fetch("/api/github/status", {
        cache: "no-store",
      });
      const status = (await statusResponse.json()) as GithubStatus;
      setGithubStatus(status);

      if (!status.connected) {
        setUsingDemo(true);
        return;
      }

      const queueResponse = await fetch("/api/github/reviews", {
        cache: "no-store",
      });

      if (!queueResponse.ok) {
        throw new Error("Could not load requested reviews.");
      }

      const payload = (await queueResponse.json()) as {
        items: ReviewQueueItem[];
      };
      const nextQueue = payload.items.length > 0 ? payload.items : [];
      setQueue(nextQueue.length > 0 ? nextQueue : mockQueue);
      setUsingDemo(nextQueue.length === 0);

      if (nextQueue[0]) {
        await selectReview(nextQueue[0], false);
      }
    } catch {
      setQueue(mockQueue);
      setDetails(mockDetails);
      setSelectedId(mockQueue[0].id);
      setUsingDemo(true);
    } finally {
      setLoading(false);
    }
  }

  async function selectReview(item: ReviewQueueItem, markLoading = true) {
    setSelectedId(item.id);

    if (item.id.startsWith("acme/")) {
      setDetails({
        ...mockDetails,
        pull: {
          ...mockDetails.pull,
          ...item,
          body: mockDetails.pull.body,
          baseRef: mockDetails.pull.baseRef,
          headRef: mockDetails.pull.headRef,
          baseSha: mockDetails.pull.baseSha,
          headSha: mockDetails.pull.headSha,
        },
      });
      return;
    }

    if (markLoading) {
      setLoading(true);
    }

    try {
      const response = await fetch(
        `/api/github/pull?owner=${encodeURIComponent(item.owner)}&repo=${encodeURIComponent(item.repo)}&number=${item.number}`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error("Could not load PR details.");
      }

      setDetails((await response.json()) as ReviewDetails);
      setUsingDemo(false);
    } finally {
      if (markLoading) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    const themeReadId = window.setTimeout(() => {
      const savedTheme = window.localStorage.getItem(themeStorageKey);

      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }

      setThemeLoaded(true);
    }, 0);

    return () => window.clearTimeout(themeReadId);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;

    if (themeLoaded) {
      window.localStorage.setItem(themeStorageKey, theme);
    }
  }, [theme, themeLoaded]);

  useEffect(() => {
    const refreshId = window.setTimeout(() => {
      void refreshQueue();
    }, 0);

    return () => window.clearTimeout(refreshId);
    // Refreshing once on mount is intentional; later refreshes are user-driven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <AppSidebar
        dict={dict}
        githubConnected={githubStatus.connected}
        githubConfigured={githubConfigured}
        loading={loading}
        locale={locale}
        onRefresh={refreshQueue}
        onSwitchLocale={() => setLocale(locale === "fr" ? "en" : "fr")}
        onViewChange={setView}
        oryConfigured={oryConfigured}
        theme={theme}
        user={user}
        usingDemo={usingDemo}
        view={view}
      />

      <main className="min-w-0">
        {view === "home" ? (
          <HomeView
            dict={dict}
            githubConfigured={githubConfigured}
            githubConnected={githubStatus.connected}
            onOpenDemo={() => setView("recap")}
            oryConfigured={oryConfigured}
            user={user}
          />
        ) : view === "recap" ? (
          <RecapView
            details={details}
            dict={dict}
            loading={loading}
            onEnterReview={() => setView("review")}
            onRefresh={refreshQueue}
            onSelectReview={selectReview}
            priorityFiles={priorityFiles}
            queue={queue}
            selectedId={selectedId}
            totalChurn={totalChurn}
          />
        ) : view === "review" ? (
          <ReviewWorkspace
            details={details}
            dict={dict}
            onBack={() => setView("recap")}
          />
        ) : (
          <SettingsView
            dict={dict}
            onThemeChange={setTheme}
            theme={theme}
          />
        )}
      </main>
    </div>
  );
}

function AppSidebar({
  dict,
  githubConnected,
  githubConfigured,
  loading,
  locale,
  onRefresh,
  onSwitchLocale,
  onViewChange,
  oryConfigured,
  theme,
  user,
  usingDemo,
  view,
}: {
  dict: Messages;
  githubConnected: boolean;
  githubConfigured: boolean;
  loading: boolean;
  locale: Locale;
  onRefresh: () => void;
  onSwitchLocale: () => void;
  onViewChange: (view: View) => void;
  oryConfigured: boolean;
  theme: AppTheme;
  user?: { name?: string | null; email?: string | null; image?: string | null };
  usingDemo: boolean;
  view: View;
}) {
  return (
    <aside className="flex min-h-0 flex-col border-b border-border bg-sidebar/80 lg:min-h-screen lg:border-r lg:border-b-0">
      <div className="flex items-center gap-2 px-3 py-3">
        <div className="flex size-7 items-center justify-center rounded-md border border-border bg-card">
          <GitPullRequest className="size-4" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">{dict.app.name}</h1>
        </div>
      </div>

      <nav className="grid gap-0.5 px-2 pb-2">
        <SidebarButton
          active={view === "home"}
          icon={Home}
          label={dict.navigation.home}
          onClick={() => onViewChange("home")}
        />
        <SidebarButton
          active={view === "recap"}
          icon={Inbox}
          label={dict.navigation.reviews}
          onClick={() => onViewChange("recap")}
        />
        <SidebarButton
          active={view === "review"}
          icon={FileCode2}
          label={dict.navigation.review}
          onClick={() => onViewChange("review")}
        />
        <SidebarButton
          active={view === "settings"}
          icon={Settings}
          label={dict.navigation.settings}
          onClick={() => onViewChange("settings")}
        />
      </nav>

      <div className="mt-auto space-y-3 px-3 py-3">
        <div className="space-y-1.5 text-xs">
          <StatusRow
            label="Ory"
            ok={oryConfigured}
            fallback="Ory"
          />
          <StatusRow
            label="GitHub"
            ok={githubConnected}
            fallback="GitHub"
          />
          {usingDemo ? (
            <Badge variant="secondary" className="h-6 w-fit px-2">
              {dict.status.demo}
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Switch language"
            onClick={onSwitchLocale}
          >
            <Languages className="size-4" />
            <span className="sr-only">{locale}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
          </Button>
          <Badge variant="outline" className="ml-auto h-6 gap-1 px-2">
            {theme === "dark" ? (
              <Moon className="size-3" />
            ) : (
              <Sun className="size-3" />
            )}
          </Badge>
        </div>

        {user ? (
          <div className="truncate rounded-md border border-border bg-card px-2.5 py-1.5 text-xs">
            {user.name ?? user.email}
          </div>
        ) : null}
        {!githubConnected ? (
          <ConnectGithubButton
            dict={dict}
            fullWidth
            githubConfigured={githubConfigured}
          />
        ) : (
          <Button asChild variant="outline" size="sm" className="w-full">
            <a href="/api/github/logout">{dict.actions.disconnectGithub}</a>
          </Button>
        )}
      </div>
    </aside>
  );
}

function SettingsView({
  dict,
  onThemeChange,
  theme,
}: {
  dict: Messages;
  onThemeChange: (theme: AppTheme) => void;
  theme: AppTheme;
}) {
  return (
    <section className="min-h-screen px-4 py-5 lg:px-7">
      <div className="max-w-2xl">
        <h2 className="text-xl font-semibold">{dict.settings.title}</h2>

        <div className="mt-5 rounded-md border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-medium">{dict.settings.themeTitle}</h3>
            <Badge variant="outline">
              {theme === "dark" ? dict.settings.dark : dict.settings.light}
            </Badge>
          </div>

          <div className="grid gap-2 p-3 sm:grid-cols-2">
            <ThemeChoice
              active={theme === "light"}
              icon={Sun}
              label={dict.settings.light}
              onClick={() => onThemeChange("light")}
            />
            <ThemeChoice
              active={theme === "dark"}
              icon={Moon}
              label={dict.settings.dark}
              onClick={() => onThemeChange("dark")}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function HomeView({
  dict,
  githubConnected,
  githubConfigured,
  onOpenDemo,
  oryConfigured,
  user,
}: {
  dict: Messages;
  githubConnected: boolean;
  githubConfigured: boolean;
  onOpenDemo: () => void;
  oryConfigured: boolean;
  user?: { name?: string | null; email?: string | null; image?: string | null };
}) {
  return (
    <section className="min-h-screen px-4 py-5 lg:px-7">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{dict.home.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.home.description}
          </p>
        </div>
        <Button variant="outline" onClick={onOpenDemo}>
          {dict.home.demoCta}
          <ArrowRight className="size-4" />
        </Button>
      </div>

      <div className="mt-5 max-w-2xl rounded-md border border-border bg-card">
        <ConnectionRow
          action={
            oryConfigured && !user ? (
              <Button asChild size="sm">
                <Link href="/api/auth/signin/ory">{dict.actions.signInOry}</Link>
              </Button>
            ) : (
              <Button disabled={!oryConfigured} variant="outline" size="sm">
                {user ? dict.status.connected : dict.status.missing}
              </Button>
            )
          }
          icon={LogIn}
          label="Ory"
          ok={oryConfigured && Boolean(user)}
          statusLabel={
            oryConfigured && Boolean(user)
              ? dict.status.connected
              : dict.status.missing
          }
        />
        <ConnectionRow
          action={
            <ConnectGithubButton
              connected={githubConnected}
              dict={dict}
              githubConfigured={githubConfigured}
            />
          }
          icon={GitFork}
          label="GitHub"
          ok={githubConnected}
          statusLabel={
            githubConnected ? dict.status.connected : dict.status.missing
          }
        />
      </div>
    </section>
  );
}

function RecapView({
  details,
  dict,
  loading,
  onEnterReview,
  onRefresh,
  onSelectReview,
  priorityFiles,
  queue,
  selectedId,
  totalChurn,
}: {
  details: ReviewDetails;
  dict: Messages;
  loading: boolean;
  onEnterReview: () => void;
  onRefresh: () => void;
  onSelectReview: (item: ReviewQueueItem) => void | Promise<void>;
  priorityFiles: ReviewDetails["files"];
  queue: ReviewQueueItem[];
  selectedId: string;
  totalChurn: number;
}) {
  return (
    <section className="min-h-screen px-4 py-5 lg:px-7">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{dict.recap.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {queue.length} {dict.sections.queue.toLowerCase()}
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
        </Button>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="rounded-md border border-border bg-card">
          <div className="flex h-11 items-center justify-between border-b border-border px-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Inbox className="size-4" />
              {dict.sections.queue}
            </div>
            <Badge variant="outline">{queue.length}</Badge>
          </div>
          <ScrollArea className="h-[calc(100vh-8.5rem)] min-h-[360px]">
            <div className="space-y-1 p-2">
              {queue.map((item) => (
                <button
                  key={item.id}
                  onClick={() => void onSelectReview(item)}
                  className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors ${
                    selectedId === item.id
                      ? "border-foreground/20 bg-background"
                      : "border-transparent hover:bg-background/70"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Avatar className="size-6 rounded-md">
                      <AvatarImage src={item.avatarUrl} />
                      <AvatarFallback>{item.author.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs text-muted-foreground">
                        {item.owner}/{item.repo} #{item.number}
                      </div>
                      <div className="mt-0.5 truncate text-sm font-medium">
                        {item.title}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </aside>

        <div className="min-w-0 space-y-4">
          <section className="rounded-md border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>
                    {details.pull.owner}/{details.pull.repo} #{details.pull.number}
                  </span>
                  <span>{details.pull.baseRef} ← {details.pull.headRef}</span>
                  <PriorityBadge priority={details.pull.priority} />
                </div>
                <h3 className="mt-2 text-balance text-xl font-semibold">
                  {details.pull.title}
                </h3>
              </div>
              <Button onClick={onEnterReview}>
                {dict.recap.startReview}
                <ArrowRight className="size-4" />
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
              <Metric label={dict.copy.files} value={details.pull.changedFiles} />
              <Metric label={dict.copy.churn} value={totalChurn} />
              <Metric label={dict.copy.commits} value={details.pull.commits} />
              <Metric label={dict.copy.threads} value={details.pull.reviewComments} />
            </div>
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border border-border bg-card p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <ShieldAlert className="size-4" />
                {dict.recap.risks}
              </div>
              <div className="mt-3 space-y-1.5">
                {details.pull.reasons.map((reason) => (
                  <div
                    key={reason}
                    className="flex items-center justify-between rounded-md bg-background px-2.5 py-2 text-sm"
                  >
                    <span>{reason}</span>
                    <Clock3 className="size-3.5 text-muted-foreground" />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Files className="size-4" />
                {dict.recap.filesToRead}
              </div>
              <div className="mt-3 space-y-1.5">
                {priorityFiles.map((file) => (
                  <div
                    key={file.filename}
                    className="rounded-md bg-background px-2.5 py-2"
                  >
                    <div className="truncate font-mono text-xs">
                      {file.filename}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      +{file.additions} / -{file.deletions}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="hidden h-72 overflow-hidden rounded-md border border-border bg-card xl:block">
            <DependencyGraph3d graph={details.graph} />
          </section>
        </div>
      </div>
    </section>
  );
}

function ReviewWorkspace({
  details,
  dict,
  onBack,
}: {
  details: ReviewDetails;
  dict: Messages;
  onBack: () => void;
}) {
  return (
    <section className="flex h-screen min-h-[720px] flex-col overflow-hidden">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon-sm" onClick={onBack}>
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">
              {details.pull.owner}/{details.pull.repo} #{details.pull.number}
            </p>
            <h2 className="truncate text-sm font-medium">{details.pull.title}</h2>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href={details.pull.url} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" />
            {dict.actions.openGithub}
          </a>
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="min-h-0 border-b border-border bg-sidebar/70 lg:border-r lg:border-b-0">
          <div className="flex h-11 items-center justify-between border-b border-border px-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <TreePine className="size-4" />
              {dict.review.tree}
            </div>
            <Badge variant="outline">{details.files.length}</Badge>
          </div>
          <ReviewFileTree files={details.files} className="h-[260px] lg:h-[calc(100vh-6.75rem)]" />
        </aside>

        <section className="min-h-0 overflow-hidden bg-background">
          <div className="flex h-11 items-center justify-between border-b border-border px-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileCode2 className="size-4" />
              {dict.review.code}
            </div>
            <div className="text-xs text-muted-foreground">
              {details.pull.baseRef} ← {details.pull.headRef}
            </div>
          </div>
          <div className="h-[calc(100%-2.75rem)]">
            <ReviewDiffView
              files={details.files}
              emptyMessage={dict.copy.noDiff}
            />
          </div>
        </section>
      </div>
    </section>
  );
}

function ConnectionRow({
  action,
  icon: Icon,
  label,
  ok,
  statusLabel,
}: {
  action: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  ok: boolean;
  statusLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-3 last:border-b-0">
      <div className="flex items-center gap-3">
        <div className="flex size-8 items-center justify-center rounded-md border border-border bg-background">
          <Icon className="size-4" />
        </div>
        <div>
          <div className="text-sm font-medium">{label}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className={`size-1.5 rounded-full ${
                ok ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {statusLabel}
          </div>
        </div>
      </div>
      {action}
    </div>
  );
}

function ConnectGithubButton({
  connected = false,
  dict,
  fullWidth = false,
  githubConfigured,
}: {
  connected?: boolean;
  dict: Messages;
  fullWidth?: boolean;
  githubConfigured: boolean;
}) {
  const className = fullWidth ? "w-full" : undefined;

  if (connected) {
    return (
      <Button disabled variant="outline" size="sm" className={className}>
        <CheckCircle2 className="size-4" />
        {dict.status.githubConnected}
      </Button>
    );
  }

  if (!githubConfigured) {
    return (
      <Button disabled size="sm" className={className}>
        <GitFork className="size-4" />
        {dict.actions.connectGithub}
      </Button>
    );
  }

  return (
    <Button asChild size="sm" className={className}>
      <a href="/api/github/oauth/start">
        <GitFork className="size-4" />
        {dict.actions.connectGithub}
      </a>
    </Button>
  );
}

function SidebarButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-card text-foreground"
          : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
      }`}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}

function StatusRow({
  fallback,
  label,
  ok,
}: {
  fallback: string;
  label: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <span
        className={`size-1.5 rounded-full ${
          ok ? "bg-emerald-400" : "bg-amber-400"
        }`}
      />
      {ok ? label : fallback}
    </div>
  );
}

function ThemeChoice({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md border p-4 text-left transition-colors ${
        active
          ? "border-foreground/30 bg-background"
          : "border-border bg-background/40 hover:bg-background"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Icon className="size-4" />
          {label}
        </div>
        {active ? <CheckCircle2 className="size-4 text-emerald-500" /> : null}
      </div>
    </button>
  );
}

function PriorityBadge({ priority }: { priority: ReviewQueueItem["priority"] }) {
  const label =
    priority === "high" ? "high" : priority === "medium" ? "medium" : "low";
  const className =
    priority === "high"
      ? "border-red-400/30 bg-red-400/10 text-red-200"
      : priority === "medium"
        ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
        : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200";

  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg font-medium">{value}</div>
    </div>
  );
}
