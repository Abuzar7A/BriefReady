import { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Calendar,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock,
  DollarSign,
  Edit3,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn, formatCurrencyRange, formatRelativeDate } from "@/lib/utils";
import type {
  ProjectRead,
  ProjectStatus,
  ProjectUpdatePayload,
} from "@/types/project";
import { DeleteProjectDialog } from "@/components/projects/DeleteProjectDialog";
import { DocumentUploadCard } from "@/components/documents/DocumentUploadCard";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { ReadinessRing } from "@/components/projects/ReadinessRing";
import {
  computeIntakeBreakdown,
  getCategoryLabel,
  STAGE_META,
  STATUS_META,
} from "@/components/projects/projectMeta";

interface ProjectDetailsViewProps {
  project: ProjectRead | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onBack: () => void;
  onUpdateProject: (
    projectId: string,
    payload: ProjectUpdatePayload,
  ) => Promise<ProjectRead>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onProjectUpdated: (project: ProjectRead) => void;
  onProjectDeleted: () => void;
}

export function ProjectDetailsView({
  project,
  loading,
  error,
  onRetry,
  onBack,
  onUpdateProject,
  onDeleteProject,
  onProjectUpdated,
  onProjectDeleted,
}: ProjectDetailsViewProps) {
  const [activeTab, setActiveTab] = useState<
    "review" | "documents" | "completeness"
  >("review");
  const [activePile, setActivePile] = useState<
    "objectives" | "constraints" | "missing"
  >("objectives");
  const [isEditing, setIsEditing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const breakdown = useMemo(() => {
    if (!project) {
      return null;
    }
    return computeIntakeBreakdown({
      title: project.title,
      raw_idea: project.raw_idea,
      problem_statement: project.problem_statement,
      target_users: project.target_users,
      objectives: project.objectives,
      constraints: project.constraints,
      budget_min: project.budget_min,
      budget_max: project.budget_max,
      target_timeline_weeks: project.target_timeline_weeks,
    });
  }, [project]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to briefs
        </Button>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-[16px] border border-border bg-card" />
          <div className="space-y-3">
            <div className="h-12 animate-pulse rounded-[12px] bg-secondary" />
            <div className="h-24 animate-pulse rounded-[12px] bg-secondary" />
            <div className="h-20 animate-pulse rounded-[12px] bg-secondary" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to briefs
        </Button>
        <Alert variant="destructive">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Unable to load project</AlertTitle>
              <AlertDescription>
                {error || "The requested project could not be found."}
              </AlertDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0"
              onClick={onRetry}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(false)}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Review
          </Button>
          <Badge variant="accent">Editing brief</Badge>
        </div>

        <ProjectForm
          mode="edit"
          initialProject={project}
          onUpdate={onUpdateProject}
          onCancel={() => setIsEditing(false)}
          onSaved={(updated) => {
            onProjectUpdated(updated);
            setIsEditing(false);
            setActionError(null);
            setActionNotice("Project details saved.");
          }}
        />
      </div>
    );
  }

  const statusInfo = STATUS_META[project.status];
  const stageInfo = STAGE_META[project.current_stage];
  const missingItems = breakdown
    ? breakdown.items.filter((item) => !item.completed)
    : [];

  const handleStatusChange = async (nextStatus: ProjectStatus) => {
    setStatusUpdating(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await onUpdateProject(project.id, { status: nextStatus });
      onProjectUpdated(updated);
      setActionNotice(
        `Project status updated to "${STATUS_META[nextStatus].label}".`,
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update project status.",
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  const readinessHeading =
    project.intake_completeness >= 80
      ? "Ready to quote"
      : project.intake_completeness >= 40
        ? "Needs answers"
        : "Not ready to quote";

  return (
    <div className="v2-rise space-y-6">
      {/* Top action bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="w-fit"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to briefs
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {project.status !== "intake_complete" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={statusUpdating}
              onClick={() => void handleStatusChange("intake_complete")}
            >
              {statusUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CircleCheck className="h-3.5 w-3.5 text-ok" />
              )}
              Mark complete
            </Button>
          )}

          {project.status === "archived" ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={statusUpdating}
              onClick={() => void handleStatusChange("draft")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={statusUpdating}
              onClick={() => void handleStatusChange("archived")}
            >
              <Archive className="h-3.5 w-3.5" />
              Archive
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setActionNotice(null);
              setIsEditing(true);
            }}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-miss hover:bg-miss-bg/50 hover:text-miss"
            onClick={() => setDeleteDialogOpen(true)}
            aria-label="Delete project"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {actionError && (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      {actionNotice && (
        <Alert variant="success">
          <AlertDescription>{actionNotice}</AlertDescription>
        </Alert>
      )}

      {/* V0 Review Header (title + meta + circular gauge) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[26px] leading-tight font-bold tracking-tight text-foreground">
              {project.title}
            </h2>
            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
          </div>
          <p className="text-[13px] text-muted-foreground">
            {getCategoryLabel(project.category_hint)} ·{" "}
            {stageInfo?.label ?? project.current_stage} · updated{" "}
            {formatRelativeDate(project.updated_at)}
            {project.client_name ? ` · ${project.client_name}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3.5">
          <ReadinessRing value={project.intake_completeness} />
          <div>
            <b className="block text-sm font-semibold text-foreground">
              {readinessHeading}
            </b>
            <div className="mt-0.5 text-[13px] text-muted-foreground">
              {missingItems.length > 0
                ? `${missingItems.length} item${missingItems.length === 1 ? "" : "s"} missing`
                : "All intake checks complete"}
            </div>
          </div>
        </div>
      </div>

      {/* V0 Underline Tabs */}
      <div
        role="tablist"
        aria-label="Project sections"
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {(
          [
            { id: "review", label: "Review" },
            { id: "documents", label: "Documents & AI" },
            {
              id: "completeness",
              label: "Completeness",
              count: String(missingItems.length),
              tone: missingItems.length > 0 ? "warn" : "ok",
            },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm whitespace-nowrap transition-colors cursor-pointer",
                isSelected
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {"count" in tab && (
                <span
                  className={cn(
                    "rounded-full px-2 text-[11.5px] leading-5 font-semibold tabular-nums",
                    tab.tone === "warn"
                      ? "bg-warn-bg text-warn"
                      : "bg-ok-bg text-ok",
                  )}
                >
                  {tab.count}
                </span>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-2.5 bottom-[-1px] left-2.5 h-0.5 rounded-sm bg-primary transition-transform duration-200",
                  isSelected ? "scale-x-100" : "scale-x-0",
                )}
              />
            </button>
          );
        })}
      </div>

      {/* TAB 1: V0 .rv-grid Review View */}
      {activeTab === "review" && (
        <div className="v2-rise grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* Left card: Client's brief (matching v0 .card + .msg) */}
          <section
            aria-label="Client brief"
            className="v2-card v2-lift overflow-hidden rounded-[16px] border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-[18px] py-3.5">
              <h3 className="flex items-center gap-2 text-[13.5px] font-semibold tracking-normal text-foreground">
                <MessageSquareQuote className="h-4 w-4 text-primary" />
                Client&apos;s brief
              </h3>
              <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {project.currency} ·{" "}
                {formatCurrencyRange(
                  project.budget_min,
                  project.budget_max,
                  project.currency,
                )}
              </span>
            </div>

            <div className="space-y-4 p-[18px]">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {project.target_timeline_weeks
                    ? `${project.target_timeline_weeks} weeks`
                    : "Timeline unset"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeDate(project.created_at)}
                </span>
              </div>

              <p className="whitespace-pre-wrap text-[16px] leading-[1.75] text-foreground">
                {project.raw_idea}
              </p>

              <div className="space-y-3 border-t border-border pt-4">
                <div>
                  <h4 className="text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                    Problem statement
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {project.problem_statement || "Not provided yet."}
                  </p>
                </div>
                <div>
                  <h4 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                    <Users className="h-3.5 w-3.5" />
                    Target users
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {project.target_users || "Not specified yet."}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right stack: V0 .piles filter + .item cards */}
          <section aria-label="Requirements breakdown" className="min-w-0 space-y-3">
            <div
              role="group"
              aria-label="Filter brief items"
              className="flex gap-1 rounded-[12px] bg-secondary p-1"
            >
              {(
                [
                  {
                    id: "objectives",
                    label: "Objectives",
                    count: project.objectives.length,
                    tone: "bg-ok-bg text-ok",
                    Icon: CircleCheck,
                    iconColor: "text-ok",
                  },
                  {
                    id: "constraints",
                    label: "Constraints",
                    count: project.constraints.length,
                    tone: "bg-warn-bg text-warn",
                    Icon: CircleAlert,
                    iconColor: "text-warn",
                  },
                  {
                    id: "missing",
                    label: "Missing",
                    count: missingItems.length,
                    tone: "bg-miss-bg text-miss",
                    Icon: CircleDashed,
                    iconColor: "text-miss",
                  },
                ] as const
              ).map(({ id, label, count, tone, Icon, iconColor }) => {
                const pressed = activePile === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setActivePile(id)}
                    className={cn(
                      "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[9px] px-2 py-2 text-[13px] font-semibold transition-all cursor-pointer",
                      pressed
                        ? "bg-card text-foreground shadow-[var(--shadow-key)]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("hidden h-4 w-4 shrink-0 sm:block", iconColor)} />
                    <span className="truncate">{label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[11px] leading-[18px] font-semibold tabular-nums",
                        tone,
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {activePile === "objectives" && (
              <div className="space-y-3">
                {project.objectives.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[#ddc497] bg-card p-4 text-sm text-muted-foreground">
                    No objectives recorded yet. Click <b className="text-foreground">Edit</b> to add project goals.
                  </div>
                ) : (
                  project.objectives.map((obj, idx) => (
                    <article
                      key={`${obj}-${idx}`}
                      className="v2-lift space-y-1.5 rounded-[12px] border border-border bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-ok-bg px-2.5 text-xs font-semibold text-ok">
                          <CircleCheck className="h-3 w-3 stroke-[2.3]" />
                          Objective {idx + 1}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{obj}</p>
                    </article>
                  ))
                )}
              </div>
            )}

            {activePile === "constraints" && (
              <div className="space-y-3">
                {project.constraints.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[#ddc497] bg-card p-4 text-sm text-muted-foreground">
                    No constraints recorded yet. Add technical or operational limits in <b className="text-foreground">Edit</b>.
                  </div>
                ) : (
                  project.constraints.map((constraint, idx) => (
                    <article
                      key={`${constraint}-${idx}`}
                      className="v2-lift space-y-1.5 rounded-[12px] border border-border bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-warn-bg px-2.5 text-xs font-semibold text-warn">
                          <CircleAlert className="h-3 w-3 stroke-[2.3]" />
                          Constraint {idx + 1}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{constraint}</p>
                    </article>
                  ))
                )}
              </div>
            )}

            {activePile === "missing" && (
              <div className="space-y-3">
                {missingItems.length === 0 ? (
                  <div className="rounded-[12px] border border-border bg-ok-bg/40 p-4 text-sm text-ok">
                    Every server-tracked intake check is complete for this brief.
                  </div>
                ) : (
                  missingItems.map((item) => (
                    <article
                      key={item.key}
                      className="v2-lift space-y-1.5 rounded-[12px] border border-dashed border-[#ddc497] bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-miss-bg px-2.5 text-xs font-semibold text-miss">
                          <CircleDashed className="h-3 w-3 stroke-[2.3]" />
                          Missing
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                          +{item.maxPoints - item.points} pts
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {item.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Complete this field in <b className="text-foreground">Edit</b> to raise intake readiness.
                      </p>
                    </article>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Documents & AI */}
      {activeTab === "documents" && (
        <div className="v2-rise">
          <DocumentUploadCard
            onAnalysisComplete={async (analysis, sourceText) => {
              const updated = await onUpdateProject(project.id, {
                raw_idea: sourceText,
                problem_statement: analysis.core_problem
                  .map((point) => point.text)
                  .join("\\n")
                  .slice(0, 5000) || null,
                target_users: analysis.stakeholders
                  .map((point) => point.text)
                  .join("\\n")
                  .slice(0, 2000) || null,
                objectives: analysis.objectives.map((point) => point.text),
                constraints: [
                  ...analysis.technical_constraints,
                  ...analysis.non_functional_requirements,
                ].map((point) => point.text),
                analysis_data: analysis,
                status: "intake_complete",
              });
              onProjectUpdated(updated);
              setActionNotice("Document analysed and this brief was updated.");
            }}
          />
        </div>
      )}

      {/* TAB 3: Completeness & Metadata */}
      {activeTab === "completeness" && (
        <div className="v2-rise grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="v2-card rounded-[16px]">
            <CardHeader>
              <CardTitle className="text-foreground">
                Readiness breakdown
              </CardTitle>
              <CardDescription>
                Server-calculated score based on saved intake fields
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={project.intake_completeness} />
              {breakdown && (
                <ul className="space-y-2">
                  {breakdown.items.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-background/70 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        {item.completed ? (
                          <CircleCheck className="h-4 w-4 shrink-0 text-ok" />
                        ) : (
                          <CircleDashed className="h-4 w-4 shrink-0 text-miss" />
                        )}
                        <span
                          className={
                            item.completed
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {item.points}/{item.maxPoints}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="v2-card rounded-[16px]">
            <CardHeader>
              <CardTitle className="text-foreground">Record metadata</CardTitle>
              <CardDescription>
                Budget, timeline, and persistence details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <DollarSign className="h-4 w-4" />
                  Budget range
                </span>
                <span className="font-medium text-foreground">
                  {formatCurrencyRange(
                    project.budget_min,
                    project.budget_max,
                    project.currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2.5">
                <span className="text-muted-foreground">Project ID</span>
                <span className="truncate font-mono text-xs text-foreground">
                  {project.id}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2.5">
                <span className="text-muted-foreground">Created</span>
                <span className="text-foreground">
                  {formatRelativeDate(project.created_at)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Updated</span>
                <span className="text-foreground">
                  {formatRelativeDate(project.updated_at)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <DeleteProjectDialog
        open={deleteDialogOpen}
        projectTitle={project.title}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={async () => {
          await onDeleteProject(project.id);
          onProjectDeleted();
        }}
      />
    </div>
  );
}
