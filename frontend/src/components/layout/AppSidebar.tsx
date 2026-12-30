import {
  FileText,
  FileUp,
  FolderKanban,
  LayoutDashboard,
  PlusCircle,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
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
  onOpenSelectedProject: () => void;
  selectedProject: ProjectRead | null;
  totalProjects: number;
  health: HealthResponse | null;
  healthLoading: boolean;
  healthError: string | null;
  onRefreshHealth: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({
  activeView,
  onNavigate,
  onOpenSelectedProject,
  selectedProject,
  totalProjects,
  health,
  healthLoading,
  healthError,
  onRefreshHealth,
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
      label: "Projects",
      icon: FolderKanban,
      badge: String(totalProjects),
    },
    {
      id: "create",
      label: "Create Project",
      icon: PlusCircle,
    },
    {
      id: "documents",
      label: "Document Ingestion",
      icon: FileUp,
    },
  ];

  const handleSelectNav = (view: Exclude<AppView, "details">) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">
              BriefReady
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              Requirement Intelligence
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-6 px-3 py-5">
        <div>
          <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspace
          </div>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                      isActive
                        ? "bg-indigo-600/20 text-white ring-1 ring-indigo-500/40"
                        : "text-slate-300 hover:bg-slate-900 hover:text-white",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          isActive ? "text-indigo-400" : "text-slate-400",
                        )}
                      />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs tabular-nums",
                          isActive
                            ? "bg-indigo-500/30 text-indigo-100"
                            : "bg-slate-800 text-slate-300",
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {selectedProject && (
          <div>
            <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Active Brief
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenSelectedProject();
                onCloseMobile();
              }}
              aria-current={activeView === "details" ? "page" : undefined}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer",
                activeView === "details"
                  ? "bg-indigo-600/20 text-white ring-1 ring-indigo-500/40"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white",
              )}
            >
              <FileText
                className={cn(
                  "mt-0.5 h-4 w-4 shrink-0",
                  activeView === "details"
                    ? "text-indigo-400"
                    : "text-slate-400",
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">
                  {selectedProject.title}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {selectedProject.intake_completeness}% intake complete
                </div>
              </div>
            </button>
          </div>
        )}
      </nav>

      {/* Backend connection status card */}
      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  healthLoading
                    ? "bg-amber-400"
                    : health?.status === "ok" && health.database === "connected"
                      ? "bg-emerald-400"
                      : "bg-red-400",
                )}
              />
              <span className="text-xs font-medium text-slate-200">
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
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", healthLoading && "animate-spin")}
              />
            </button>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400">
            {health && !healthError ? (
              <span>
                DB: {health.database} ({health.database_dialect})
              </span>
            ) : (
              <span className="text-red-300">
                {healthError || "Unable to connect to FastAPI server"}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
