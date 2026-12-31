import { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  DollarSign,
  Edit3,
  Layers,
  Loader2,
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
import { formatCurrencyRange, formatRelativeDate } from "@/lib/utils";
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
  const [activeTab, setActiveTab] = useState<"overview" | "documents" | "completeness">("overview");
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
          Back to Projects
        </Button>
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="h-7 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
            <div className="h-32 animate-pulse rounded bg-slate-100" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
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
              variant="outline"
              size="sm"
              className="shrink-0 bg-white"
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
            Back to Project Details
          </Button>
          <Badge variant="accent">Editing Project Intake</Badge>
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

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="w-fit"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {project.status !== "intake_complete" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={statusUpdating}
              onClick={() => void handleStatusChange("intake_complete")}
            >
              {statusUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              Mark Intake Complete
            </Button>
          )}

          {project.status === "archived" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={statusUpdating}
              onClick={() => void handleStatusChange("draft")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore to Draft
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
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
            Edit Project
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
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

      {/* Header Summary Card */}
      <Card className="v2-card rounded-[16px]">
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {project.title}
                </h2>
                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Client:{" "}
                <span className="font-medium text-foreground">
                  {project.client_name || "Not specified"}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="outline">
                  Category: {getCategoryLabel(project.category_hint)}
                </Badge>
                <Badge variant="accent">
                  Stage {stageInfo?.order ?? 1}:{" "}
                  {stageInfo?.label ?? project.current_stage}
                </Badge>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3.5 rounded-xl bg-background/80 px-3.5 py-2.5">
              <ReadinessRing value={project.intake_completeness} />
              <div className="text-sm">
                <div className="font-semibold text-foreground">
                  {project.intake_completeness >= 80
                    ? "Intake ready"
                    : project.intake_completeness >= 40
                      ? "In progress"
                      : "Needs details"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {project.intake_completeness}% server-calculated
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs text-slate-600 sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Budget Range</div>
                <div className="font-medium text-slate-900">
                  {formatCurrencyRange(
                    project.budget_min,
                    project.budget_max,
                    project.currency,
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Expected Timeline</div>
                <div className="font-medium text-slate-900">
                  {project.target_timeline_weeks
                    ? `${project.target_timeline_weeks} weeks`
                    : "Not specified"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Current Stage</div>
                <div className="font-medium text-slate-900 capitalize">
                  {stageInfo?.label ?? project.current_stage}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Last Updated</div>
                <div className="font-medium text-slate-900">
                  {formatRelativeDate(project.updated_at)}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* V0-style underline tabs */}
      <div
        role="tablist"
        aria-label="Project sections"
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "documents", label: "Documents & AI" },
            {
              id: "completeness",
              label: "Completeness",
              count: `${project.intake_completeness}%`,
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
              className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm whitespace-nowrap transition-colors cursor-pointer ${
                isSelected
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
              {"count" in tab && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
                  {tab.count}
                </span>
              )}
              <span
                aria-hidden="true"
                className={`absolute right-2.5 bottom-[-1px] left-2.5 h-0.5 rounded-sm bg-primary transition-transform duration-200 ${
                  isSelected ? "scale-x-100" : "scale-x-0"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="v2-rise grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="v2-card rounded-[16px]">
              <CardHeader>
                <CardTitle className="text-foreground">
                  Raw Idea & Problem Description
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {project.raw_idea}
                </p>

                <div className="border-t border-border pt-4">
                  <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Problem Statement
                  </h4>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">
                    {project.problem_statement || "Not provided yet."}
                  </p>
                </div>

                <div className="border-t border-border pt-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <Users className="h-3.5 w-3.5" />
                    Target Users
                  </h4>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">
                    {project.target_users || "Not specified yet."}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Card className="v2-card rounded-[16px]">
                <CardHeader>
                  <CardTitle className="text-foreground">
                    Objectives ({project.objectives.length})
                  </CardTitle>
                  <CardDescription>Desired project outcomes</CardDescription>
                </CardHeader>
                <CardContent>
                  {project.objectives.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No objectives recorded yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {project.objectives.map((obj, idx) => (
                        <li
                          key={`${obj}-${idx}`}
                          className="flex items-start gap-2 rounded-lg border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="v2-card rounded-[16px]">
                <CardHeader>
                  <CardTitle className="text-foreground">
                    Constraints ({project.constraints.length})
                  </CardTitle>
                  <CardDescription>
                    Technical & operational limits
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {project.constraints.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No constraints recorded yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {project.constraints.map((constraint, idx) => (
                        <li
                          key={`${constraint}-${idx}`}
                          className="flex items-start gap-2 rounded-lg border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
                        >
                          <Circle className="mt-1 h-2.5 w-2.5 shrink-0 fill-muted-foreground text-muted-foreground" />
                          <span>{constraint}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right column metadata */}
          <div className="space-y-6">
            <Card className="v2-card rounded-[16px]">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground">
                    Intake Completeness
                  </CardTitle>
                  <Badge
                    variant={
                      project.intake_completeness >= 80
                        ? "success"
                        : project.intake_completeness >= 40
                          ? "warning"
                          : "destructive"
                    }
                  >
                    {project.intake_completeness}%
                  </Badge>
                </div>
                <CardDescription>
                  Server-calculated readiness score
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress value={project.intake_completeness} />
                {breakdown && (
                  <ul className="space-y-2">
                    {breakdown.items.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex items-center gap-2">
                          {item.completed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-border" />
                          )}
                          <span
                            className={
                              item.completed
                                ? "text-foreground"
                                : "text-muted-foreground"
                            }
                          >
                            {item.label}
                          </span>
                        </span>
                        <span className="font-medium text-muted-foreground tabular-nums">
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
                <CardTitle className="text-foreground">
                  Record Metadata
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Project ID</span>
                  <span className="truncate font-mono text-foreground">
                    {project.id}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Currency</span>
                  <span className="font-medium text-foreground">
                    {project.currency}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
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
        </div>
      )}

      {activeTab === "documents" && (
        <div className="v2-rise">
          <DocumentUploadCard />
        </div>
      )}

      {activeTab === "completeness" && (
        <div className="v2-rise grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="v2-card rounded-[16px]">
            <CardHeader>
              <CardTitle className="text-foreground">
                Readiness Breakdown
              </CardTitle>
              <CardDescription>
                Server-calculated score based on saved intake fields
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={project.intake_completeness} />
              {breakdown && (
                <ul className="space-y-2.5">
                  {breakdown.items.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        {item.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-border" />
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
              <CardTitle className="text-foreground">Record Metadata</CardTitle>
              <CardDescription>
                Persistence and audit timestamps
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Project ID</span>
                <span className="truncate font-mono text-xs text-foreground">
                  {project.id}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Currency</span>
                <span className="font-medium text-foreground">
                  {project.currency}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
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
