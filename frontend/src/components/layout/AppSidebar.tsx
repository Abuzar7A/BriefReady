import {
  FileUp,
  FolderKanban,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HealthResponse, ProjectRead } from "@/types/project";

export type AppView =
  | "dashboard"
  | "projects"
  | "create"
  | "documents"
  | "details";

interface AppSidebarProps {
  activeView: AppView;
  onNavigate: (view: Exclude<AppView, "details">) => void;
  onOpenProject: (project: ProjectRead) => void;
  onOpenSelectedProject: () => void;
  selectedProject: ProjectRead | null;
  recentProjects: ProjectRead[];
  totalProjects: number;
  health: HealthResponse | null;
  healthLoading: boolean;
  healthError: string | null;
  onRefreshHealth: () => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function getCompletenessDot(score: number): string {
  if (score >= 80) return "bg-ok";
  if (score >= 40) return "bg-warn";
  return "bg-miss";
}

export function AppSidebar({
  activeView,
  onNavigate,
  onOpenProject,
  selectedProject,
  recentProjects,
  totalProjects,
  health,
  healthLoading,
  healthError,
  onRefreshHealth,
  collapsed,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const navItems: Array<{
    id: Exclude<AppView, "details">;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string;
  }> = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      id: "projects",
      label: "My briefs",
      icon: FolderKanban,
      badge: String(totalProjects),
    },
    {
      id: "documents",
      label: "Documents",
      icon: FileUp,
    },
  ];

  const handleSelectNav = (view: Exclude<AppView, "details">) => {
    onNavigate(view);
    onCloseMobile();
  };

  const renderContent = (isRail: boolean) => (
    <div className="flex h-full flex-col overflow-hidden bg-card text-foreground">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-[60px] shrink-0 items-center gap-2.5",
          isRail ? "justify-center px-2" : "px-5",
        )}
      >
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-primary text-primary-foreground shadow-[var(--shadow-key-primary)]">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
        {!isRail && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] leading-none font-bold tracking-tight text-foreground">
              BriefReady
            </div>
          </div>
        )}
        {!isRail && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary New brief CTA (matching v0 .sb-new) */}
      <div className={cn("shrink-0 pb-3", isRail ? "px-3" : "px-3 pt-1")}>
        <Button
          type="button"
          onClick={() => handleSelectNav("create")}
          title="New project brief"
          className={cn(
            "h-10 w-full overflow-hidden",
            isRail ? "justify-center px-0" : "justify-start px-3.5",
          )}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!isRail && <span className="truncate">New brief</span>}
        </Button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  title={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-[38px] w-full items-center rounded-[10px] text-sm transition-colors cursor-pointer",
                    isRail ? "justify-center px-0" : "gap-3 px-3.5",
                    isActive
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "font-medium text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  {!isRail && (
                    <>
                      <span className="min-w-0 flex-1 truncate text-left">
                        {item.label}
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            "text-xs font-medium tabular-nums",
                            isActive
                              ? "text-accent-foreground"
                              : "text-muted-foreground",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Recent projects list (matching v0 .nav-label + .dot) */}
        {recentProjects.length > 0 && (
          <div className="mt-4">
            {!isRail && (
              <div className="px-3.5 pt-2 pb-1.5 text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                Recent
              </div>
            )}
            <ul className="space-y-0.5">
              {recentProjects.map((project) => {
                const isSelected =
                  activeView === "details" && selectedProject?.id === project.id;
                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProject(project);
                        onCloseMobile();
                      }}
                      title={`${project.title} (${project.intake_completeness}%)`}
                      aria-current={isSelected ? "page" : undefined}
                      className={cn(
                        "flex h-[38px] w-full items-center rounded-[10px] text-sm transition-colors cursor-pointer",
                        isRail ? "justify-center px-0" : "gap-3 px-3.5",
                        isSelected
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "font-medium text-muted-foreground hover:bg-background hover:text-foreground",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          isRail ? "" : "mx-[5px]",
                          getCompletenessDot(project.intake_completeness),
                        )}
                      />
                      {!isRail && (
                        <>
                          <span className="min-w-0 flex-1 truncate text-left">
                            {project.title}
                          </span>
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            {project.intake_completeness}
                          </span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* Footer backend status */}
      <div className="shrink-0 border-t border-border p-3">
        {isRail ? (
          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={healthLoading}
            title={
              healthLoading
                ? "Checking API..."
                : health?.status === "ok"
                  ? `Backend Online (${health.database_dialect})`
                  : "Backend Offline"
            }
            aria-label="Refresh backend connection status"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-background cursor-pointer"
          >
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full",
                healthLoading
                  ? "bg-warn"
                  : health?.status === "ok" && health.database === "connected"
                    ? "bg-ok v2-pulse"
                    : "bg-miss",
              )}
            />
          </button>
        ) : (
          <div className="rounded-xl border border-border bg-background/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    healthLoading
                      ? "bg-warn"
                      : health?.status === "ok" &&
                          health.database === "connected"
                        ? "bg-ok v2-pulse"
                        : "bg-miss",
                  )}
                />
                <span className="text-xs font-semibold text-foreground">
                  {healthLoading
                    ? "Checking API..."
                    : health?.status === "ok"
                      ? "Backend Online"
                      : "Backend Offline"}
                </span>
              </div>
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                aria-label="Refresh backend connection status"
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", healthLoading && "animate-spin")}
                />
              </button>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {health && !healthError ? (
                <span>
                  DB: {health.database} ({health.database_dialect})
                </span>
              ) : (
                <span className="text-miss">
                  {healthError || "Unable to connect to FastAPI server"}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border transition-[width] duration-300 ease-[var(--ease-v2)] lg:block",
          collapsed ? "w-[72px]" : "w-[248px]",
        )}
      >
        <div className="sticky top-0 h-screen">{renderContent(collapsed)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[rgb(12_18_41/0.42)] backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
