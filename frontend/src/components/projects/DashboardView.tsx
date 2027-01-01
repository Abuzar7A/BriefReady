
import type { CSSProperties } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  Clock3,
  Database,
  FileText,
  FolderKanban,
  Gauge,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn, formatRelativeDate } from "@/lib/utils";
import type {
  DocumentAnalysis,
  HealthResponse,
  ProjectRead,
} from "@/types/project";
import {
  getCategoryLabel,
  STAGE_META,
} from "@/components/projects/projectMeta";

interface DashboardViewProps {
  projects: ProjectRead[];
  totalProjects: number;
  loading: boolean;
  error: string | null;
  onRetryProjects: () => void;
  health: HealthResponse | null;
  healthLoading: boolean;
  healthError: string | null;
  onRefreshHealth: () => void;
  onCreateProject: () => void;
  onBrowseProjects: () => void;
  onOpenProject: (project: ProjectRead) => void;
  onOpenDocuments: () => void;
}

function getReadinessMeta(score: number) {
  if (score >= 80) {
    return {
      label: "Ready to quote",
      chipClass: "bg-ok-bg text-ok",
      barColor: "var(--ok)",
      Icon: CircleCheck,
    };
  }

  if (score >= 40) {
    return {
      label: "Needs answers",
      chipClass: "bg-warn-bg text-warn",
      barColor: "var(--warn)",
      Icon: CircleHelp,
    };
  }

  return {
    label: "Needs more detail",
    chipClass: "bg-miss-bg text-miss",
    barColor: "var(--miss)",
    Icon: CircleDashed,
  };
}

export function DashboardView({
  projects,
  totalProjects,
  loading,
  error,
  onRetryProjects,
  health,
  healthLoading,
  healthError,
  onRefreshHealth,
  onCreateProject,
  onBrowseProjects,
  onOpenProject,
  onOpenDocuments,
}: DashboardViewProps) {
  const draftCount = projects.filter(
    (project) => project.status === "draft",
  ).length;

  const completedCount = projects.filter(
    (project) => project.status === "intake_complete",
  ).length;

  const averageCompleteness =
    projects.length > 0
      ? Math.round(
          projects.reduce(
            (sum, project) => sum + project.intake_completeness,
            0,
          ) / projects.length,
        )
      : 0;

  const recentProjects = projects.slice(0, 6);
  const isOnline = health?.status === "ok" && !healthLoading;

  const stats = [
    {
      label: "Total briefs",
      value: loading ? "—" : String(totalProjects),
      description: "All saved projects",
      Icon: FolderKanban,
    },
    {
      label: "In progress",
      value: loading ? "—" : String(draftCount),
      description: `${completedCount} completed intakes`,
      Icon: FileText,
    },
    {
      label: "Average readiness",
      value: loading ? "—" : `${averageCompleteness}%`,
      description: "Across loaded briefs",
      Icon: Gauge,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-8 pb-8">
      {/* Welcome section */}
      <section className="relative overflow-hidden rounded-[24px] bg-night px-6 py-8 text-white shadow-[0_24px_60px_-24px_rgb(12_18_41/0.4)] sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-white/[0.07]" />
        <div className="pointer-events-none absolute -right-8 -top-16 h-64 w-64 rounded-full border border-white/[0.07]" />
        <div className="pointer-events-none absolute -bottom-32 right-32 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-[600px] space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#b9c8ff] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Your workspace
            </div>

            <div className="space-y-2">
              <h1 className="text-[clamp(30px,4vw,43px)] leading-[1.08] font-semibold tracking-[-0.04em]">
                Turn ideas into
                <br />
                <span className="text-[#a9baff]">clear project briefs.</span>
              </h1>

              <p className="max-w-[490px] text-sm leading-7 text-white/65 sm:text-[15px]">
                Your project requirements, documents, and AI insights —
                organised in one place. Pick up where you left off or start
                something new.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                onClick={onCreateProject}
                className="h-11 rounded-xl bg-primary px-5 text-white shadow-lg shadow-black/15 hover:bg-[var(--primary-hover)]"
              >
                <Plus className="h-4 w-4" />
                Create a brief
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={onBrowseProjects}
                className="h-11 rounded-xl border border-white/15 bg-white/[0.06] px-5 text-white hover:bg-white/10 hover:text-white"
              >
                Browse briefs
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative hidden min-w-[190px] rounded-2xl border border-white/10 bg-white/[0.06] p-5 lg:block">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
              <Activity className="h-5 w-5 text-[#b9c8ff]" />
            </div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {loading ? "—" : totalProjects}
            </p>
            <p className="mt-1 text-xs text-white/55">
              Saved in your workspace
            </p>
            <div className="mt-4 h-px bg-white/10" />
            <p className="mt-3 text-xs text-white/65">
              Keep every project moving.
            </p>
          </div>
        </div>
      </section>

      {/* Intake workspace shortcut */}
      <section className="v2-card flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Start with a document or project idea</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Add a PDF, DOCX or pasted text. Review the extracted content, run Gemini analysis and discover competitors together in one workspace.
            </p>
          </div>
        </div>
        <Button type="button" onClick={onOpenDocuments} className="shrink-0 rounded-xl">
          Open Documents
          <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      {/* Project loading error */}
      {error && (
        <Alert variant="destructive" className="rounded-2xl">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Couldn't load your briefs</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRetryProjects}
              className="shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {/* Overview statistics */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Workspace overview
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            A quick look at your project activity.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stats.map(({ label, value, description, Icon }, index) => (
            <article
              key={label}
              style={{ "--i": index + 1 } as CSSProperties}
              className="v2-stagger v2-card v2-lift rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
                  <Icon className="h-[18px] w-[18px]" />
                </div>

                <span className="text-[30px] leading-none font-semibold tracking-tight tabular-nums">
                  {value}
                </span>
              </div>

              <div className="mt-5">
                <h3 className="text-sm font-semibold">{label}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recent briefs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight">
                Recent briefs
              </h2>
              {totalProjects > 0 && (
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                  {totalProjects}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Your latest saved projects, ready when you are.
            </p>
          </div>

          {projects.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onBrowseProjects}
              className="rounded-lg"
            >
              View all briefs
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        {loading ? (
          <div
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
            aria-label="Loading recent briefs"
          >
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-[190px] animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="v2-card rounded-[22px] border border-dashed border-border bg-card px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <FolderKanban className="h-6 w-6" />
            </div>

            <h3 className="mt-5 text-lg font-semibold tracking-tight">
              Your workspace starts here
            </h3>

            <p className="mx-auto mt-2 max-w-[390px] text-sm leading-6 text-muted-foreground">
              You haven't saved a brief yet. Start with a project idea or
              upload a document, and turn it into structured requirements.
            </p>

            <Button
              type="button"
              onClick={onCreateProject}
              className="mt-6 h-10 rounded-xl px-5"
            >
              <Plus className="h-4 w-4" />
              Create your first brief
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentProjects.map((project, index) => {
              const meta = getReadinessMeta(project.intake_completeness);
              const StatusIcon = meta.Icon;
              const stageInfo = STAGE_META[project.current_stage];

              return (
                <article
                  key={project.id}
                  style={{ "--i": index + 1 } as CSSProperties}
                  className="v2-stagger v2-card v2-lift group relative flex min-h-[190px] flex-col justify-between rounded-2xl border border-border bg-card p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                        <FileText className="h-[18px] w-[18px]" />
                      </div>

                      <span className="text-[11px] text-muted-foreground">
                        {formatRelativeDate(project.updated_at)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="mt-4 block w-full cursor-pointer text-left focus-visible:outline-offset-4"
                    >
                      <span className="line-clamp-1 text-[15px] font-semibold tracking-tight group-hover:text-primary">
                        {project.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {getCategoryLabel(project.category_hint)}
                        {" · "}
                        {stageInfo?.label ?? project.current_stage}
                      </span>
                    </button>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <span className="text-2xl font-semibold tracking-tight tabular-nums">
                          {project.intake_completeness}%
                        </span>
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          readiness
                        </span>
                      </div>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold",
                          meta.chipClass,
                        )}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {meta.label}
                      </span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="v2-grow h-full rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, project.intake_completeness),
                          )}%`,
                          background: meta.barColor,
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex w-full items-center justify-between border-t border-border pt-3 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                    >
                      Open brief
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom workspace information */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Clock3 className="h-[18px] w-[18px]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Keep projects moving</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Review incomplete intakes and clarify missing details.
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <div>
              <p className="text-xl font-semibold tabular-nums">
                {loading ? "—" : draftCount}
              </p>
              <p className="text-xs text-muted-foreground">
                Draft briefs
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onBrowseProjects}
              className="rounded-lg"
            >
              Review briefs
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground">
                <Database className="h-[18px] w-[18px]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">System status</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Connection to your BriefReady backend.
                </p>
              </div>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                healthLoading
                  ? "bg-secondary text-muted-foreground"
                  : isOnline
                    ? "bg-ok-bg text-ok"
                    : "bg-miss-bg text-miss",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  healthLoading
                    ? "bg-muted-foreground"
                    : isOnline
                      ? "v2-pulse bg-ok"
                      : "bg-miss",
                )}
              />
              {healthLoading
                ? "Checking"
                : isOnline
                  ? "Connected"
                  : "Disconnected"}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="min-w-0 text-xs text-muted-foreground">
              {health && !healthError ? (
                <span>
                  Database:{" "}
                  <strong className="font-semibold text-foreground">
                    {health.database}
                  </strong>
                  {" · "}
                  <span className="capitalize">
                    {health.environment}
                  </span>
                </span>
              ) : (
                <span className="text-miss">
                  {healthError || "Backend connection unavailable"}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={healthLoading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  healthLoading && "animate-spin",
                )}
              />
              Refresh
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
