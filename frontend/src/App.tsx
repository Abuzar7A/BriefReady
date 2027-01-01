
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
import { CompetitorsView } from "@/components/competitors/CompetitorsView";
import { LandingPage } from "@/components/landing/landingpage";
import { AnalysisResults } from "@/components/results/Analysisresult";

import { DashboardView } from "@/components/projects/DashboardView";
import { ProjectDetailsView } from "@/components/projects/ProjectDetailsView";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { ProjectsListView } from "@/components/projects/ProjectsListView";

import { Alert, AlertDescription } from "@/components/ui/alert";

import type { CompetitorAnalysisRequest, FeatureRecommendation } from "@/types/competitor";

import type {
  DocumentAnalysis,
  HealthResponse,
  ProjectCreatePayload,
  ProjectRead,
  ProjectUpdatePayload,
} from "@/types/project";

type IntakeMode = "client" | "personal";
type PageView = AppView | "landing" | "analysis";

interface RouteState {
  view: PageView;
  projectId: string | null;
}

function parseHashRoute(hash: string): RouteState {
  const cleaned = hash.replace(/^#/, "").replace(/\/+$/, "");

  if (!cleaned || cleaned === "/") {
    return { view: "landing", projectId: null };
  }

  if (cleaned === "/analysis") {
    return { view: "analysis", projectId: null };
  }

  if (cleaned === "/dashboard") {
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

  if (cleaned === "/competitors") {
    return { view: "competitors", projectId: null };
  }

  const detailMatch = cleaned.match(/^\/projects\/([^/]+)$/);

  if (detailMatch) {
    return {
      view: "details",
      projectId: decodeURIComponent(detailMatch[1]),
    };
  }

  return { view: "landing", projectId: null };
}

function buildHash(view: AppView, projectId?: string | null): string {
  switch (view) {
    case "create":
      return "#/projects/new";
    case "projects":
      return "#/projects";
    case "documents":
      return "#/documents";
    case "competitors":
      return "#/competitors";
    case "details":
      return projectId
        ? `#/projects/${encodeURIComponent(projectId)}`
        : "#/projects";
    case "dashboard":
    default:
      return "#/dashboard";
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(window.location.hash),
  );

  // Landing and analysis state
  const [currentAnalysis, setCurrentAnalysis] =
    useState<DocumentAnalysis | null>(null);

  const [analysisSourceText, setAnalysisSourceText] = useState("");
  const [analysisMode, setAnalysisMode] = useState<IntakeMode>("client");
  const [analysisFilename, setAnalysisFilename] = useState<string | null>(null);
  const [competitorInitialRequest, setCompetitorInitialRequest] = useState<CompetitorAnalysisRequest | null>(null);
  const [showCompetitorPanel, setShowCompetitorPanel] = useState(false);
  const [pendingIntake, setPendingIntake] = useState<{ text: string; file: File | null; mode: IntakeMode } | null>(null);

  // Workspace UI state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Backend health state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Projects state
  const [projects, setProjects] = useState<ProjectRead[]>([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [projectsRefreshToken, setProjectsRefreshToken] = useState(0);

  // Selected project state
  const [selectedProject, setSelectedProject] =
    useState<ProjectRead | null>(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  // Workspace navigation
  const navigate = useCallback(
    (view: AppView, projectId?: string | null) => {
      const nextHash = buildHash(view, projectId);

      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      } else {
        setRoute({ view, projectId: projectId ?? null });
      }
    },
    [],
  );

  const handleOpenIntake = useCallback((text: string, file: File | null, mode: IntakeMode) => {
    setPendingIntake({ text, file, mode });
    setCompetitorInitialRequest(null);
    setShowCompetitorPanel(false);
    setGlobalNotice(null);
    navigate("documents");
  }, [navigate]);

  const handlePendingIntakeConsumed = useCallback(() => {
    setPendingIntake(null);
  }, []);

  const handleCompetitorResearch = useCallback((request: CompetitorAnalysisRequest) => {
    setCompetitorInitialRequest(request);
    setShowCompetitorPanel(true);
  }, []);

  const handleInitialResearchConsumed = useCallback(() => {
    setCompetitorInitialRequest(null);
  }, []);

  // Handle browser navigation
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };

    window.addEventListener("hashchange", onHashChange);

    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  // Keyboard shortcut: Ctrl/Cmd + K
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setGlobalNotice(null);
        navigate("projects");
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [navigate]);

  // Backend health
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

  // Load projects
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

  const handleSaveRecommendations = useCallback(
    async (
      projectId: string | null,
      request: CompetitorAnalysisRequest,
      recommendations: FeatureRecommendation[],
    ) => {
      const additions = recommendations.map(
        (item) => `${item.name} — ${item.implementation_hint}`,
      );
      let saved: ProjectRead;

      if (projectId) {
        const existing = await getProject(projectId);
        const objectives = Array.from(new Set([...existing.objectives, ...additions]));
        saved = await updateProject(projectId, { objectives });
      } else {
        saved = await createProject({
          title: request.project_name,
          raw_idea: request.project_description,
          target_users: request.target_users ?? null,
          objectives: additions,
          status: "intake_complete",
        });
      }

      setSelectedProject(saved);
      await loadWorkspaceProjects();
      setProjectsRefreshToken((token) => token + 1);
      setGlobalNotice(`Saved ${recommendations.length} selected feature(s) to "${saved.title}".`);
      setSelectedProject(saved);
    },
    [loadWorkspaceProjects],
  );

  useEffect(() => {
    void loadHealth();
    void loadWorkspaceProjects();
  }, [loadHealth, loadWorkspaceProjects]);

  // Load individual project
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

  // Analyze and automatically save the completed brief
  const handleAnalysisComplete = useCallback(
    async (
      analysis: DocumentAnalysis,
      sourceText: string,
      mode: IntakeMode,
      filename: string | null,
    ): Promise<void> => {
      const filenameTitle = filename && filename !== "Pasted project text"
        ? filename.replace(/\.[^/.]+$/, "").trim()
        : "";

      const firstLine = sourceText
        .split(/\r?\n/)
        .find((line) => line.trim().length >= 3)
        ?.trim();

      const title = (
        filenameTitle || firstLine || "New project brief"
      ).slice(0, 200);

      const payload: ProjectCreatePayload = {
        title,
        raw_idea: sourceText,
        problem_statement:
          analysis.core_problem
            .map((point) => point.text)
            .join("\n")
            .slice(0, 5000) || null,
        target_users:
          analysis.stakeholders
            .map((point) => point.text)
            .join("\n")
            .slice(0, 2000) || null,
        objectives: analysis.objectives.map((point) => point.text),
        constraints: [
          ...analysis.technical_constraints,
          ...analysis.non_functional_requirements,
        ].map((point) => point.text),
        analysis_data: analysis,
        status: "intake_complete",
      };

      // Save the analysis, but keep the user in the intake workspace so they can decide whether to research competitors next.
      const created = await createProject(payload);

      setSelectedProject(created);
      setCurrentAnalysis(analysis);
      setAnalysisSourceText(sourceText);
      setAnalysisMode(mode);
      setAnalysisFilename(filename);

      await loadWorkspaceProjects();
      setProjectsRefreshToken((token) => token + 1);

      setGlobalNotice("Gemini analysis saved to your brief. You can now choose whether to analyse competitors online.");
    },
    [loadWorkspaceProjects],
  );

  // Open project
  const handleOpenProject = useCallback(
    (project: ProjectRead) => {
      setGlobalNotice(null);
      setSelectedProject(project);
      setDetailError(null);
      navigate("details", project.id);
    },
    [navigate],
  );

  // Create project
  const handleCreateProject = useCallback(
    async (payload: ProjectCreatePayload): Promise<ProjectRead> => {
      const created = await createProject(payload);

      await loadWorkspaceProjects();
      setProjectsRefreshToken((token) => token + 1);

      return created;
    },
    [loadWorkspaceProjects],
  );

  // Update project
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

  // Delete project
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

  // Sidebar navigation
  const handleNavigateTab = useCallback(
    (view: Exclude<AppView, "details">) => {
      setGlobalNotice(null);
      navigate(view);
    },
    [navigate],
  );

  // Landing page
  if (route.view === "landing") {
    return (
      <LandingPage onOpenIntake={handleOpenIntake} />
    );
  }

  // Analysis results page
  if (route.view === "analysis") {
    if (!currentAnalysis) {
      return (
        <LandingPage onOpenIntake={handleOpenIntake} />
      );
    }

    return (
      <AnalysisResults
        analysis={currentAnalysis}
        sourceText={analysisSourceText}
        mode={analysisMode}
        filename={analysisFilename}
        onBack={() => {
          window.location.hash = "#/";
        }}
        onOpenWorkspace={() => {
          navigate("dashboard");
        }}
      />
    );
  }

  // Existing workspace pages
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
            route.view === "details"
              ? selectedProject?.title
              : undefined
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

        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-6 pb-24 sm:px-8 sm:py-7">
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
              onOpenDocuments={() => {
                setGlobalNotice(null);
                navigate("documents");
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
                  Project intake
                </h2>

                <p className="text-[13px] text-muted-foreground">
                  Upload a PDF or DOCX, or paste project text. Review the extracted content, analyse it with Gemini and find competitors without leaving this page.
                </p>
              </div>

              <DocumentUploadCard
                initialText={pendingIntake?.text}
                initialFile={pendingIntake?.file}
                initialMode={pendingIntake?.mode}
                onInitialInputConsumed={handlePendingIntakeConsumed}
                onAnalysisComplete={handleAnalysisComplete}
                onResearch={handleCompetitorResearch}
              />

              {showCompetitorPanel && (
                <section className="v2-rise border-t border-border pt-7">
                  <CompetitorsView
                    projects={projects}
                    projectsLoading={projectsLoading}
                    initialRequest={competitorInitialRequest}
                    initialProjectId={selectedProject?.id ?? null}
                    onInitialRequestConsumed={handleInitialResearchConsumed}
                    onSaveRecommendations={handleSaveRecommendations}
                  />
                </section>
              )}
            </div>
          )}

          {route.view === "competitors" && (
            <CompetitorsView projects={projects} projectsLoading={projectsLoading} initialRequest={competitorInitialRequest} initialProjectId={selectedProject?.id ?? null} onInitialRequestConsumed={handleInitialResearchConsumed} onSaveRecommendations={handleSaveRecommendations} />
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
