import { useCallback, useEffect, useState } from "react";
import {
  checkHealth,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "@/api/projects";
import { AppSidebar, type AppView } from "@/components/layout/AppSidebar";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { TopBar } from "@/components/layout/TopBar";
import { DocumentUploadCard } from "@/components/documents/DocumentUploadCard";
import { DashboardView } from "@/components/projects/DashboardView";
import { ProjectDetailsView } from "@/components/projects/ProjectDetailsView";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { ProjectsListView } from "@/components/projects/ProjectsListView";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type {
  HealthResponse,
  ProjectCreatePayload,
  ProjectRead,
  ProjectUpdatePayload,
} from "@/types/project";

interface RouteState {
  view: AppView;
  projectId: string | null;
}

function parseHashRoute(hash: string): RouteState {
  const cleaned = hash.replace(/^#/, "").replace(/\/+$/, "");
  if (!cleaned || cleaned === "/" || cleaned === "/dashboard") {
    return { view: "dashboard", projectId: null };
  }
  if (cleaned === "/projects/new") {
    return { view: "create", projectId: null };
  }
  if (cleaned === "/projects") {
    return { view: "projects", projectId: null };
  }
  if (cleaned === "/documents") {
    return { view: "documents", projectId: null };
  }
  const detailMatch = cleaned.match(/^\/projects\/([^/]+)$/);
  if (detailMatch) {
    return { view: "details", projectId: decodeURIComponent(detailMatch[1]) };
  }
  return { view: "dashboard", projectId: null };
}

function buildHash(view: AppView, projectId?: string | null): string {
  switch (view) {
    case "create":
      return "#/projects/new";
    case "projects":
      return "#/projects";
    case "documents":
      return "#/documents";
    case "details":
      return projectId ? `#/projects/${encodeURIComponent(projectId)}` : "#/projects";
    case "dashboard":
    default:
      return "#/dashboard";
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(window.location.hash),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectRead[]>([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [projectsRefreshToken, setProjectsRefreshToken] = useState(0);

  const [selectedProject, setSelectedProject] = useState<ProjectRead | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  const navigate = useCallback((view: AppView, projectId?: string | null) => {
    const nextHash = buildHash(view, projectId);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute({ view, projectId: projectId ?? null });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setGlobalNotice(null);
        navigate("projects");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const result = await checkHealth();
      setHealth(result);
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error ? err.message : "Backend API is unreachable.",
      );
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const loadWorkspaceProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const result = await listProjects({ limit: 100 });
      setProjects(result.items);
      setTotalProjects(result.total);
    } catch (err) {
      setProjectsError(
        err instanceof Error ? err.message : "Failed to fetch projects.",
      );
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    void loadWorkspaceProjects();
  }, [loadHealth, loadWorkspaceProjects]);

  const loadProjectDetail = useCallback(async (projectId: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const record = await getProject(projectId);
      setSelectedProject(record);
    } catch (err) {
      setSelectedProject(null);
      setDetailError(
        err instanceof Error ? err.message : "Unable to load project details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (route.view === "details" && route.projectId) {
      void loadProjectDetail(route.projectId);
    }
  }, [route.view, route.projectId, loadProjectDetail]);

  const handleOpenProject = useCallback(
    (project: ProjectRead) => {
      setGlobalNotice(null);
      setSelectedProject(project);
      setDetailError(null);
      navigate("details", project.id);
    },
    [navigate],
  );

  const handleCreateProject = useCallback(
    async (payload: ProjectCreatePayload): Promise<ProjectRead> => {
      const created = await createProject(payload);
      await loadWorkspaceProjects();
      setProjectsRefreshToken((token) => token + 1);
      return created;
    },
    [loadWorkspaceProjects],
  );

  const handleUpdateProject = useCallback(
    async (
      projectId: string,
      payload: ProjectUpdatePayload,
    ): Promise<ProjectRead> => {
      const updated = await updateProject(projectId, payload);
      setSelectedProject(updated);
      setProjects((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setProjectsRefreshToken((token) => token + 1);
      return updated;
    },
    [],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string): Promise<void> => {
      await deleteProject(projectId);
      if (selectedProject?.id === projectId) {
        setSelectedProject(null);
      }
      await loadWorkspaceProjects();
      setProjectsRefreshToken((token) => token + 1);
    },
    [loadWorkspaceProjects, selectedProject?.id],
  );

  const handleNavigateTab = useCallback(
    (view: Exclude<AppView, "details">) => {
      setGlobalNotice(null);
      navigate(view);
    },
    [navigate],
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar
        activeView={route.view}
        onNavigate={handleNavigateTab}
        onOpenProject={handleOpenProject}
        onOpenSelectedProject={() => {
          if (selectedProject) {
            setGlobalNotice(null);
            navigate("details", selectedProject.id);
          }
        }}
        selectedProject={selectedProject}
        recentProjects={projects.slice(0, 3)}
        totalProjects={totalProjects}
        health={health}
        healthLoading={healthLoading}
        healthError={healthError}
        onRefreshHealth={() => void loadHealth()}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeView={route.view}
          selectedProjectTitle={
            route.view === "details" ? selectedProject?.title : undefined
          }
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSearchClick={() => {
            setGlobalNotice(null);
            navigate("projects");
          }}
          health={health}
          healthLoading={healthLoading}
        />

        <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 pt-6 pb-24 sm:px-8 sm:py-7">
          {globalNotice && (
            <div className="mb-6">
              <Alert variant="success">
                <div className="flex flex-1 items-center justify-between gap-4">
                  <AlertDescription className="mt-0">
                    {globalNotice}
                  </AlertDescription>
                  <button
                    type="button"
                    onClick={() => setGlobalNotice(null)}
                    className="text-xs font-medium underline hover:no-underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </Alert>
            </div>
          )}

          {route.view === "dashboard" && (
            <DashboardView
              projects={projects}
              totalProjects={totalProjects}
              loading={projectsLoading}
              error={projectsError}
              onRetryProjects={() => void loadWorkspaceProjects()}
              health={health}
              healthLoading={healthLoading}
              healthError={healthError}
              onRefreshHealth={() => void loadHealth()}
              onCreateProject={() => {
                setGlobalNotice(null);
                navigate("create");
              }}
              onBrowseProjects={() => {
                setGlobalNotice(null);
                navigate("projects");
              }}
              onOpenProject={handleOpenProject}
            />
          )}

          {route.view === "create" && (
            <ProjectForm
              mode="create"
              onCreate={handleCreateProject}
              onCancel={() => navigate("projects")}
              onSaved={(saved) => {
                setSelectedProject(saved);
                setGlobalNotice(`Created project "${saved.title}".`);
                navigate("details", saved.id);
              }}
            />
          )}

          {route.view === "projects" && (
            <ProjectsListView
              refreshToken={projectsRefreshToken}
              onCreateProject={() => {
                setGlobalNotice(null);
                navigate("create");
              }}
              onOpenProject={handleOpenProject}
              onDeleteProject={async (projectId) => {
                await handleDeleteProject(projectId);
                setGlobalNotice("Project deleted permanently.");
              }}
            />
          )}

          {route.view === "documents" && (
            <div className="v2-rise space-y-6">
              <div className="space-y-1">
                <h2 className="text-[26px] leading-tight font-bold tracking-tight text-foreground">
                  Documents &amp; AI Analysis
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Upload a PDF or DOCX specification (up to 10 MB) to extract text and run structured Gemini analysis.
                </p>
              </div>
              <DocumentUploadCard />
            </div>
          )}

          {route.view === "details" && (
            <ProjectDetailsView
              project={
                selectedProject && selectedProject.id === route.projectId
                  ? selectedProject
                  : null
              }
              loading={detailLoading}
              error={detailError}
              onRetry={() => {
                if (route.projectId) {
                  void loadProjectDetail(route.projectId);
                }
              }}
              onBack={() => {
                setGlobalNotice(null);
                navigate("projects");
              }}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProject}
              onProjectUpdated={(updated) => {
                setSelectedProject(updated);
                void loadWorkspaceProjects();
              }}
              onProjectDeleted={() => {
                setGlobalNotice("Project deleted permanently.");
                navigate("projects");
              }}
            />
          )}
        </main>

        <MobileTabBar
          activeView={route.view}
          onNavigate={handleNavigateTab}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
      </div>
    </div>
  );
}
