import { Menu, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { HealthResponse } from "@/types/project";
import type { AppView } from "@/components/layout/AppSidebar";

interface TopBarProps {
  activeView: AppView;
  selectedProjectTitle?: string;
  onOpenMobileMenu: () => void;
  onCreateProject: () => void;
  health: HealthResponse | null;
  healthLoading: boolean;
}

const VIEW_HEADINGS: Record<AppView, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Overview of your project intake pipeline and workspace health",
  },
  projects: {
    title: "Projects",
    subtitle: "Search, filter, and manage saved software project briefs",
  },
  create: {
    title: "Create Project",
    subtitle: "Capture initial ideas, goals, constraints, and budget bounds",
  },
  documents: {
    title: "Document Ingestion",
    subtitle: "Upload PDF or DOCX specifications to extract readable text",
  },
  details: {
    title: "Project Details",
    subtitle: "Review, refine, or manage saved intake specifications",
  },
};

export function TopBar({
  activeView,
  selectedProjectTitle,
  onOpenMobileMenu,
  onCreateProject,
  health,
  healthLoading,
}: TopBarProps) {
  const heading = VIEW_HEADINGS[activeView];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                {activeView === "details" && selectedProjectTitle
                  ? selectedProjectTitle
                  : heading.title}
              </h1>
              <Badge variant="accent" className="hidden sm:inline-flex">
                Phase 2 · Ingestion
              </Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">
              {heading.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <Badge
            variant={
              healthLoading
                ? "secondary"
                : health?.status === "ok"
                  ? "success"
                  : "destructive"
            }
            className="hidden md:inline-flex"
          >
            {healthLoading
              ? "Checking API"
              : health?.status === "ok"
                ? `API Connected (${health.database_dialect})`
                : "API Disconnected"}
          </Badge>

          {activeView !== "create" && (
            <Button type="button" onClick={onCreateProject} size="sm">
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
