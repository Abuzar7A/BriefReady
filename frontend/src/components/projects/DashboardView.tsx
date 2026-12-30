import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  FileEdit,
  FolderKanban,
  Gauge,
  Plus,
  RefreshCw,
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
import type { HealthResponse, ProjectRead } from "@/types/project";
import { getCategoryLabel, STATUS_META } from "@/components/projects/projectMeta";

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

  const recentProjects = projects.slice(0, 5);

  const metrics = [
    {
      label: "Total Projects",
      value: loading ? "—" : String(totalProjects),
      helper: "Saved in workspace",
      icon: FolderKanban,
      accent: "text-blue-600 bg-blue-50",
    },
    {
      label: "Draft Projects",
      value: loading ? "—" : String(draftCount),
      helper: "In-progress intake briefs",
      icon: FileEdit,
      accent: "text-amber-600 bg-amber-50",
    },
    {
      label: "Completed Intakes",
      value: loading ? "—" : String(completedCount),
      helper: "Ready for next stages",
      icon: CheckCircle2,
      accent: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Avg. Intake Completeness",
      value: loading ? "—" : `${averageCompleteness}%`,
      helper:
        projects.length > 0
          ? `Across ${projects.length} loaded project${projects.length === 1 ? "" : "s"}`
          : "No projects yet",
      icon: Gauge,
      accent: "text-indigo-600 bg-indigo-50",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome hero */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              BriefReady Intelligence · Phase 1 Intake Workspace
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Welcome to BriefReady Intelligence
            </h2>
            <p className="max-w-2xl text-sm text-slate-600">
              Capture raw software ideas, target audiences, technical
              constraints, and budget boundaries in a persistent, structured
              intake repository.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" onClick={onBrowseProjects}>
              View All Projects
            </Button>
            <Button type="button" onClick={onCreateProject}>
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Unable to load workspace metrics</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetryProjects}
              className="shrink-0 bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {metric.label}
                    </p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {metric.helper}
                    </p>
                  </div>
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${metric.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main grid: Recent Projects + Backend Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>Recent Projects</CardTitle>
              <CardDescription>
                Most recently updated project briefs stored in the database
              </CardDescription>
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
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3" aria-label="Loading recent projects">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-20 animate-pulse rounded-lg border border-border bg-slate-100/70"
                  />
                ))}
              </div>
            ) : recentProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                <FolderKanban className="mx-auto h-9 w-9 text-slate-400" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  No projects created yet
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
                  Start by entering a raw project idea, goals, and budget
                  boundaries to create your first saved intake record.
                </p>
                <Button
                  type="button"
                  onClick={onCreateProject}
                  className="mt-4"
                >
                  <Plus className="h-4 w-4" />
                  Create First Project
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {recentProjects.map((project) => {
                  const statusInfo = STATUS_META[project.status];
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium text-slate-900">
                            {project.title}
                          </span>
                          <Badge variant={statusInfo.variant}>
                            {statusInfo.label}
                          </Badge>
                          {project.category_hint && (
                            <Badge variant="outline">
                              {getCategoryLabel(project.category_hint)}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>
                            {project.client_name || "No client specified"}
                          </span>
                          <span>
                            Budget:{" "}
                            {formatCurrencyRange(
                              project.budget_min,
                              project.budget_max,
                              project.currency,
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatRelativeDate(project.updated_at)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 sm:w-44">
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Completeness</span>
                            <span className="font-semibold text-slate-800 tabular-nums">
                              {project.intake_completeness}%
                            </span>
                          </div>
                          <Progress value={project.intake_completeness} />
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Backend Connection Status */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-indigo-600" />
                Backend Status
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                aria-label="Check backend status"
              >
                <RefreshCw
                  className={`h-4 w-4 ${healthLoading ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
            <CardDescription>
              Live API and database health verification
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  API Status
                </span>
                <Badge
                  variant={
                    healthLoading
                      ? "secondary"
                      : health?.status === "ok"
                        ? "success"
                        : "destructive"
                  }
                >
                  {healthLoading
                    ? "Checking..."
                    : health?.status === "ok"
                      ? "Operational"
                      : "Disconnected"}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Database
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                  <Database className="h-3.5 w-3.5 text-slate-500" />
                  {health
                    ? `${health.database} (${health.database_dialect})`
                    : "Unavailable"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Environment
                </span>
                <span className="text-xs font-medium text-slate-800 capitalize">
                  {health?.environment || "—"}
                </span>
              </div>

              {health?.timestamp && (
                <div className="border-t border-border pt-2 text-[11px] text-slate-500">
                  Last checked: {formatRelativeDate(health.timestamp)}
                </div>
              )}
            </div>

            {healthError && (
              <Alert variant="destructive">
                <AlertDescription>{healthError}</AlertDescription>
              </Alert>
            )}

            <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-indigo-950">
                Phase 1 Scope Active
              </div>
              <p className="leading-relaxed text-slate-600">
                Project creation, structured intake capture, search, filtering,
                editing, and deletion are live against the FastAPI backend.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
