import { useEffect, useState } from "react";
import {
  ArrowRight,
  Clock,
  FolderSearch,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { listProjects } from "@/api/projects";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn, formatCurrencyRange, formatRelativeDate } from "@/lib/utils";
import type { ProjectRead, ProjectStatus } from "@/types/project";
import { DeleteProjectDialog } from "@/components/projects/DeleteProjectDialog";
import {
  getCategoryLabel,
  STAGE_META,
  STATUS_META,
} from "@/components/projects/projectMeta";

interface ProjectsListViewProps {
  refreshToken: number;
  onCreateProject: () => void;
  onOpenProject: (project: ProjectRead) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
}

const STATUS_FILTERS: Array<{ value: ProjectStatus | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "intake_complete", label: "Intake Complete" },
  { value: "archived", label: "Archived" },
];

export function ProjectsListView({
  refreshToken,
  onCreateProject,
  onOpenProject,
  onDeleteProject,
}: ProjectsListViewProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "">("");

  const [items, setItems] = useState<ProjectRead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);

  const [projectToDelete, setProjectToDelete] = useState<ProjectRead | null>(
    null,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await listProjects({
          search: debouncedSearch || undefined,
          status: statusFilter,
          limit: 100,
        });
        if (!active) {
          return;
        }
        setItems(res.items);
        setTotal(res.total);
      } catch (err) {
        if (!active) {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load projects.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [debouncedSearch, statusFilter, refreshToken, reloadCounter]);

  const hasActiveFilter = Boolean(debouncedSearch || statusFilter);

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("");
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) {
      return;
    }
    await onDeleteProject(projectToDelete.id);
    setReloadCounter((count) => count + 1);
  };

  return (
    <div className="space-y-6">
      {/* Search and status filters */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by project title, client, or idea..."
              aria-label="Search projects"
              className="pr-9 pl-9"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter projects by status"
              className="flex flex-wrap items-center gap-1.5"
            >
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter.value;
                return (
                  <button
                    key={filter.label}
                    type="button"
                    onClick={() => setStatusFilter(filter.value)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <span className="ml-auto text-xs text-muted-foreground tabular-nums lg:ml-2">
              {loading
                ? "Loading..."
                : `${total} project${total === 1 ? "" : "s"}`}
            </span>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Error loading projects</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 bg-white"
              onClick={() => setReloadCounter((c) => c + 1)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {loading ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
          aria-label="Loading projects"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-48 animate-pulse rounded-xl border border-border bg-white p-5"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <FolderSearch className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {hasActiveFilter
                ? "No projects match your current filters"
                : "No projects saved yet"}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {hasActiveFilter
                ? "Try clearing your search query or switching the status filter."
                : "Create your first project brief to capture requirements, constraints, and budget bounds."}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </Button>
              )}
              <Button type="button" onClick={onCreateProject}>
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((project) => {
            const statusInfo = STATUS_META[project.status];
            const stageInfo = STAGE_META[project.current_stage];
            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-shadow hover:shadow-sm"
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="text-left text-base font-semibold text-slate-900 hover:text-primary cursor-pointer"
                      >
                        {project.title}
                      </button>
                      <p className="text-xs text-slate-500">
                        {project.client_name || "No client specified"}
                      </p>
                    </div>
                    <Badge variant={statusInfo.variant} className="shrink-0">
                      {statusInfo.label}
                    </Badge>
                  </div>

                  <p className="line-clamp-2 text-sm text-slate-600">
                    {project.raw_idea}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      Category: {getCategoryLabel(project.category_hint)}
                    </Badge>
                    <Badge variant="secondary">
                      Stage: {stageInfo?.label ?? project.current_stage}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">
                        Intake Completeness
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {project.intake_completeness}%
                      </span>
                    </div>
                    <Progress value={project.intake_completeness} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-slate-500">
                    <span>
                      Budget:{" "}
                      {formatCurrencyRange(
                        project.budget_min,
                        project.budget_max,
                        project.currency,
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatRelativeDate(project.updated_at)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-slate-500 hover:text-destructive"
                      onClick={() => setProjectToDelete(project)}
                      aria-label={`Delete ${project.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenProject(project)}
                    >
                      Open Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <DeleteProjectDialog
        open={Boolean(projectToDelete)}
        projectTitle={projectToDelete?.title ?? ""}
        onOpenChange={(open) => {
          if (!open) {
            setProjectToDelete(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
