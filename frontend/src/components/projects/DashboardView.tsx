import type { CSSProperties } from "react";
import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  Database,
  FileEdit,
  FolderKanban,
  Gauge,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { HealthResponse, ProjectRead } from "@/types/project";
import { getCategoryLabel, STAGE_META } from "@/components/projects/projectMeta";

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
    label: "Mostly missing",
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
}: DashboardViewProps) {
  const draftCount = projects.filter((p) => p.status === "draft").length;
  const completedCount = projects.filter(
    (p) => p.status === "intake_complete",
  ).length;
  const averageCompleteness =
    projects.length > 0
      ? Math.round(
          projects.reduce((sum, p) => sum + p.intake_completeness, 0) /
            projects.length,
        )
      : 0;

  const recentProjects = projects.slice(0, 6);
  const isOnline = health?.status === "ok" && !healthLoading;

  return (
    <div className="space-y-8">
      {/* V0 Editorial Hero Banner (night #0c1229 surface) */}
      <section className="v2-stagger relative overflow-hidden rounded-[20px] bg-night px-6 py-7 text-white shadow-[0_24px_60px_-24px_rgb(12_18_41/0.45)] sm:px-8 sm:py-8">
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl space-y-2.5">
            <span className="text-[11px] font-semibold tracking-[0.09em] text-[#9eb2ff] uppercase">
              BriefReady Workspace
            </span>
            <h2 className="text-[clamp(26px,3.6vw,34px)] leading-[1.12] font-bold tracking-[-0.028em] text-white">
              Know what they asked before you quote.
            </h2>
            <p className="text-[15px] leading-relaxed text-white/70">
              Capture raw project ideas, extract PDF and DOCX briefs, and review
              structured Gemini insights in one calm workspace.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button
              type="button"
              onClick={onCreateProject}
              className="h-10 bg-primary px-4 text-white hover:bg-[var(--primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              New brief
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onBrowseProjects}
              className="h-10 border border-white/15 bg-white/5 px-4 text-white hover:bg-white/12 hover:text-white"
            >
              My briefs
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {error && (
        <Alert variant="destructive">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Unable to load workspace metrics</AlertTitle>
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
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {/* V0 .changes style summary strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Total briefs",
            value: loading ? "—" : String(totalProjects),
            note: "Saved in your workspace database",
            Icon: FolderKanban,
          },
          {
            label: "Draft intakes",
            value: loading ? "—" : String(draftCount),
            note: `${completedCount} marked intake complete`,
            Icon: FileEdit,
          },
          {
            label: "Average readiness",
            value: loading ? "—" : `${averageCompleteness}%`,
            note:
              projects.length > 0
                ? `Across ${projects.length} active brief${projects.length === 1 ? "" : "s"}`
                : "Create a brief to begin scoring",
            Icon: Gauge,
          },
        ].map(({ label, value, note, Icon }, idx) => (
          <div
            key={label}
            style={{ "--i": idx + 1 } as CSSProperties}
            className="v2-stagger v2-card v2-lift flex flex-col gap-2 rounded-[14px] border border-border bg-card p-5"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <Icon className="h-4 w-4 text-primary" />
                {label}
              </span>
              <span className="text-[24px] leading-none font-bold tracking-tight text-foreground tabular-nums">
                {value}
              </span>
            </div>
            <span className="text-[13px] text-muted-foreground">{note}</span>
          </div>
        ))}
      </div>

      {/* Recent briefs in V0 .bgrid card layout */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="text-[20px] font-bold tracking-tight text-foreground">
              Recent briefs
            </h3>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Jump back into a saved brief to review readiness or run AI analysis.
            </p>
          </div>
          {projects.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onBrowseProjects}
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {loading ? (
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4"
            aria-label="Loading recent projects"
          >
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-40 animate-pulse rounded-[16px] border border-border bg-card p-5"
              />
            ))}
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="v2-card flex flex-col items-center justify-center rounded-[20px] border border-dashed border-border bg-card px-6 py-12 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-[16px] bg-accent text-primary">
              <FolderKanban className="h-6 w-6" />
            </div>
            <h4 className="mt-4 text-base font-semibold text-foreground">
              No briefs saved yet
            </h4>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Start by capturing a client idea, constraints, and budget bounds to
              create your first structured brief.
            </p>
            <Button type="button" onClick={onCreateProject} className="mt-5">
              <Plus className="h-4 w-4" />
              Create first brief
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4">
            {recentProjects.map((project, idx) => {
              const meta = getReadinessMeta(project.intake_completeness);
              const StatusIcon = meta.Icon;
              const stageInfo = STAGE_META[project.current_stage];
              return (
                <article
                  key={project.id}
                  style={{ "--i": idx + 2 } as CSSProperties}
                  className="v2-stagger v2-card v2-lift relative flex flex-col justify-between gap-4 rounded-[16px] border border-border bg-card p-[18px]"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="text-left text-[15px] font-semibold tracking-tight text-foreground after:absolute after:inset-0 after:rounded-[16px] focus-visible:outline-0 cursor-pointer"
                    >
                      <span className="line-clamp-1">{project.title}</span>
                    </button>
                    <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                      {getCategoryLabel(project.category_hint)} ·{" "}
                      {stageInfo?.label ?? project.current_stage}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline gap-1">
                      <b className="text-[28px] leading-none font-bold tracking-tight text-foreground tabular-nums">
                        {project.intake_completeness}
                      </b>
                      <span className="text-[13px] text-muted-foreground">
                        / 100 readiness
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <i
                        className="v2-grow block h-full rounded-full"
                        style={{
                          width: `${project.intake_completeness}%`,
                          background: meta.barColor,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
                        meta.chipClass,
                      )}
                    >
                      <StatusIcon className="h-3.5 w-3.5 stroke-[2.2]" />
                      {meta.label}
                    </span>
                    <span>{formatRelativeDate(project.updated_at)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Compact system health strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold",
              healthLoading
                ? "bg-secondary text-muted-foreground"
                : isOnline
                  ? "bg-ok-bg text-ok"
                  : "bg-miss-bg text-miss",
            )}
          >
            {isOnline && (
              <span className="v2-pulse h-1.5 w-1.5 rounded-full bg-current" />
            )}
            {healthLoading
              ? "Checking API…"
              : isOnline
                ? "Backend online"
                : "Backend offline"}
          </span>
          {health && !healthError ? (
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Database className="h-3.5 w-3.5 text-muted-foreground" />
              {health.database} ({health.database_dialect}) ·{" "}
              <span className="capitalize">{health.environment}</span>
            </span>
          ) : (
            <span className="text-miss">
              {healthError || "Unable to connect to FastAPI backend"}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefreshHealth}
          disabled={healthLoading}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", healthLoading && "animate-spin")}
          />
          Refresh status
        </button>
      </div>
    </div>
  );
}
