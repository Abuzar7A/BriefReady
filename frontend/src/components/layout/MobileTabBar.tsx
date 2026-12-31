import {
  FileUp,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppView } from "@/components/layout/AppSidebar";

interface MobileTabBarProps {
  activeView: AppView;
  onNavigate: (view: Exclude<AppView, "details">) => void;
  onOpenMenu: () => void;
}

export function MobileTabBar({
  activeView,
  onNavigate,
  onOpenMenu,
}: MobileTabBarProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex h-[76px] items-start justify-around border-t border-border bg-card/95 px-1 pt-2 backdrop-blur-md sm:hidden"
    >
      <button
        type="button"
        onClick={() => onNavigate("dashboard")}
        aria-current={activeView === "dashboard" ? "page" : undefined}
        className={cn(
          "flex min-w-[56px] flex-col items-center gap-1 pt-1 text-[11px] font-medium transition-colors active:scale-95",
          activeView === "dashboard"
            ? "font-semibold text-primary"
            : "text-muted-foreground",
        )}
      >
        <LayoutDashboard className="h-5 w-5" />
        <span>Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("projects")}
        aria-current={activeView === "projects" ? "page" : undefined}
        className={cn(
          "flex min-w-[56px] flex-col items-center gap-1 pt-1 text-[11px] font-medium transition-colors active:scale-95",
          activeView === "projects"
            ? "font-semibold text-primary"
            : "text-muted-foreground",
        )}
      >
        <FolderKanban className="h-5 w-5" />
        <span>Briefs</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("create")}
        aria-label="New brief"
        className="-mt-5 grid h-[50px] w-[50px] place-items-center rounded-[16px] bg-primary text-primary-foreground shadow-[var(--shadow-key-primary),0_10px_22px_-8px_rgb(36_70_199/0.6)] transition-transform active:scale-95"
      >
        <Plus className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => onNavigate("documents")}
        aria-current={activeView === "documents" ? "page" : undefined}
        className={cn(
          "flex min-w-[56px] flex-col items-center gap-1 pt-1 text-[11px] font-medium transition-colors active:scale-95",
          activeView === "documents"
            ? "font-semibold text-primary"
            : "text-muted-foreground",
        )}
      >
        <FileUp className="h-5 w-5" />
        <span>Docs</span>
      </button>

      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="flex min-w-[56px] flex-col items-center gap-1 pt-1 text-[11px] font-medium text-muted-foreground transition-colors active:scale-95"
      >
        <Menu className="h-5 w-5" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
