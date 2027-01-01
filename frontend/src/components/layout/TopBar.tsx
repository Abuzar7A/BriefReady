import { ChevronRight, Menu, PanelLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HealthResponse } from "@/types/project";
import type { AppView } from "@/components/layout/AppSidebar";

interface TopBarProps {
  activeView: AppView;
  selectedProjectTitle?: string;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onSearchClick: () => void;
  health: HealthResponse | null;
  healthLoading: boolean;
}

const VIEW_CRUMBS: Record<AppView, string> = {
  dashboard: "Dashboard",
  projects: "My briefs",
  create: "New brief",
  documents: "Documents",
  competitors: "Competitors",
  details: "Project details",
};

export function TopBar({
  activeView,
  selectedProjectTitle,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  onSearchClick,
  health,
  healthLoading,
}: TopBarProps) {
  const currentLabel =
    activeView === "details" && selectedProjectTitle
      ? selectedProjectTitle
      : VIEW_CRUMBS[activeView];

  const isOnline = health?.status === "ok" && !healthLoading;

  return (
    <header className="sticky top-0 z-30 flex h-[60px] shrink-0 items-center gap-3 border-b border-border bg-[rgb(247_246_241/0.9)] px-3.5 backdrop-blur-md sm:px-5">
      {/* Mobile drawer button */}
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label="Open navigation menu"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Desktop collapse button */}
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!sidebarCollapsed}
        className="hidden h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:grid cursor-pointer"
      >
        <PanelLeft className="h-5 w-5" />
      </button>

      {/* Breadcrumbs (matching v0 .crumbs) */}
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-muted-foreground"
      >
        <span className="hidden whitespace-nowrap sm:inline">BriefReady</span>
        <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
        <h1 className="truncate font-semibold text-foreground">
          {currentLabel}
        </h1>
      </nav>

      {/* Right actions */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onSearchClick}
          className="hidden h-9 w-[220px] items-center gap-2 rounded-[10px] bg-card px-3 text-[13px] text-muted-foreground shadow-[var(--shadow-key)] transition-shadow hover:shadow-[var(--shadow-card)] md:flex cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span>Search briefs</span>
          <kbd className="ml-auto rounded-[5px] bg-background px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-[inset_0_-1px_0_var(--border)]">
            ⌘K
          </kbd>
        </button>

        <span
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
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
          <span className="hidden sm:inline">
            {healthLoading
              ? "Checking API"
              : isOnline
                ? "API online"
                : "API offline"}
          </span>
          <span className="sm:hidden">
            {healthLoading ? "…" : isOnline ? "Online" : "Offline"}
          </span>
        </span>
      </div>
    </header>
  );
}
