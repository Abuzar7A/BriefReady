import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  Ellipsis,
  FolderSearch,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { listProjects } from "@/api/projects";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { ProjectRead, ProjectStatus } from "@/types/project";
import { DeleteProjectDialog } from "@/components/projects/DeleteProjectDialog";
import {
  getCategoryLabel,
  STAGE_META,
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
  { value: "intake_complete", label: "Complete" },
  { value: "archived", label: "Archived" },
];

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

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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
    const onDocClick = () => setOpenMenuId(null);
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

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
    <div className="v2-rise space-y-6">
      {/* V0-style Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[26px] leading-tight font-bold tracking-tight text-foreground">
            My briefs
          </h2>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {loading
              ? "Loading briefs…"
              : `${total} brief${total === 1 ? "" : "s"} · saved in workspace`}
          </p>
        </div>
        <Button type="button" onClick={onCreateProject}>
          <Plus className="h-4 w-4" />
          New brief
        </Button>
      </div>

      {/* Search and segmented status filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title, client, or idea..."
            aria-label="Search projects"
            className="h-10 rounded-[10px] bg-card pr-9 pl-9 shadow-[var(--shadow-key)]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter projects by status"
          className="inline-flex w-fit flex-wrap items-center gap-0.5 rounded-full border border-border bg-card p-1"
        >
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.label}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                aria-pressed={active}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-night text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Error loading projects</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0"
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
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4"
          aria-label="Loading projects"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-[16px] border border-border bg-card p-5"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="v2-card rounded-[16px]">
          <CardContent className="p-10 text-center">
            <FolderSearch className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-3 text-base font-semibold text-foreground">
              {hasActiveFilter
                ? "No briefs match your current filters"
                : "No briefs saved yet"}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              {hasActiveFilter
                ? "Try clearing your search query or switching the status filter."
                : "Create your first project brief to capture requirements, constraints, and budget bounds."}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </Button>
              )}
              <Button type="button" onClick={onCreateProject}>
                <Plus className="h-4 w-4" />
                New brief
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4">
          {items.map((project) => {
            const meta = getReadinessMeta(project.intake_completeness);
            const StatusIcon = meta.Icon;
            const stageInfo = STAGE_META[project.current_stage];
            const isMenuOpen = openMenuId === project.id;

            return (
              <article
                key={project.id}
                className={cn(
                  "v2-card v2-lift relative flex flex-col justify-between gap-4 rounded-[16px] border border-border bg-card p-[18px]",
                  isMenuOpen && "z-20",
                )}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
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

                  <button
                    type="button"
                    aria-label={`Actions for ${project.title}`}
                    aria-haspopup="menu"
                    aria-expanded={isMenuOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(isMenuOpen ? null : project.id);
                    }}
                    className="relative z-10 -mt-1 -mr-2 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
                  >
                    <Ellipsis className="h-4 w-4" />
                  </button>
                </div>

                {/* Readiness score + meter bar */}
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
                      className="block h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${project.intake_completeness}%`,
                        background: meta.barColor,
                      }}
                    />
                  </div>
                </div>

                {/* Footer chip + date */}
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

                {/* Dropdown action menu (matching v0 .menu) */}
                {isMenuOpen && (
                  <div
                    role="menu"
                    onClick={(e) => e.stopPropagation()}
                    className="v2-rise absolute top-12 right-3 z-30 flex min-w-[180px] flex-col gap-0.5 rounded-[12px] border border-border bg-card p-1.5 shadow-[0_24px_60px_-18px_rgb(12_18_41/0.42),0_6px_16px_rgb(12_18_41/0.1)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onOpenProject(project);
                      }}
                      className="flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13.5px] font-medium text-foreground transition-colors hover:bg-background cursor-pointer"
                    >
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      Open details
                    </button>
                    <hr className="my-1 border-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        setProjectToDelete(project);
                      }}
                      className="flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13.5px] font-medium text-miss transition-colors hover:bg-miss-bg/50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                )}
              </article>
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
