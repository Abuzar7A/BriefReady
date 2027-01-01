
import type { DocumentAnalysis, AnalysisPoint } from "@/types/project";
import type { CompetitorAnalysisRequest } from "@/types/competitor";

type IntakeMode = "client" | "personal";

type AnalysisSectionKey =
  | "core_problem"
  | "objectives"
  | "functional_requirements"
  | "non_functional_requirements"
  | "stakeholders"
  | "technical_constraints"
  | "assumptions"
  | "risks"
  | "success_criteria";

interface AnalysisResultsProps {
  analysis: DocumentAnalysis;
  sourceText: string;
  mode: IntakeMode;
  filename: string | null;
  onBack: () => void;
  onOpenWorkspace: () => void;
  onFindCompetitors: (request: CompetitorAnalysisRequest) => void;
}

interface AnalysisSection {
  key: AnalysisSectionKey;
  title: string;
  description: string;
}

const sections: AnalysisSection[] = [
  { key: "core_problem", title: "Core problem", description: "The problems identified in your input." },
  { key: "objectives", title: "Objectives", description: "What this project aims to achieve." },
  { key: "functional_requirements", title: "Functional requirements", description: "What the solution should do." },
  { key: "non_functional_requirements", title: "Non-functional requirements", description: "Quality, performance and operational expectations." },
  { key: "stakeholders", title: "Stakeholders", description: "People or groups involved in the project." },
  { key: "technical_constraints", title: "Technical constraints", description: "Technical limitations and requirements." },
  { key: "assumptions", title: "Assumptions", description: "Details that may need confirmation." },
  { key: "risks", title: "Risks", description: "Potential challenges identified by AI." },
  { key: "success_criteria", title: "Success criteria", description: "How project success can be measured." },
];

// Always return an array of AnalysisPoint objects.
function getSectionPoints(
  analysis: DocumentAnalysis,
  key: AnalysisSectionKey
): AnalysisPoint[] {
  return analysis[key] as AnalysisPoint[];
}

function AnalysisPointCard({ point }: { point: AnalysisPoint }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
          point.classification === "explicit"
            ? "bg-emerald-50 text-emerald-700"
            : "bg-violet-50 text-violet-700"
        }`}>
          {point.classification}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {point.confidence} confidence
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-700">{point.text}</p>

      {point.evidence && (
        <div className="mt-3 border-l-2 border-slate-200 pl-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Evidence from input
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">{point.evidence}</p>
        </div>
      )}
    </div>
  );
}

export function AnalysisResults({
  analysis,
  sourceText,
  mode,
  filename,
  onBack,
  onOpenWorkspace,
  onFindCompetitors,
}: AnalysisResultsProps) {
  const totalFindings = sections.reduce(
    (total, section) =>
      total + getSectionPoints(analysis, section.key).length,
    0
  );

  const explicitCount = sections.reduce(
    (total, section) =>
      total +
      getSectionPoints(analysis, section.key).filter(
        (point: AnalysisPoint) => point.classification === "explicit"
      ).length,
    0
  );

  const inferredCount = totalFindings - explicitCount;

  async function copySummary() {
    const text = [
      "BRIEFREADY — PROJECT ANALYSIS",
      "",
      "EXECUTIVE SUMMARY",
      analysis.executive_summary,
      "",
      ...sections.flatMap((section) => [
        section.title.toUpperCase(),
        ...getSectionPoints(analysis, section.key).map(
          (point: AnalysisPoint) =>
            `- ${point.text} (${point.classification}, ${point.confidence} confidence)`
        ),
        "",
      ]),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.alert("Unable to copy automatically. Please try again.");
    }
  }

  async function copyOriginalInput() {
    try {
      await navigator.clipboard.writeText(sourceText);
    } catch {
      window.alert("Unable to copy automatically. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#172033]">
      <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 sm:px-10">
        <a href="#/" className="flex items-center gap-3 no-underline">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#243B80] text-lg font-bold text-white">
            B
          </div>
          <span className="text-xl font-bold tracking-tight">
            BriefReady<span className="text-[#526DE5]">.</span>
          </span>
        </a>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          ← Back to intake
        </button>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#526DE5]">
              AI analysis complete
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Your project brief
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review what AI identified before moving into your workspace.
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
            Analysis completed
          </span>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Executive summary</h2>
            <span className="rounded-lg bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#435DC4]">
              {mode === "client" ? "Client project" : "Personal idea"}
            </span>
          </div>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            {analysis.executive_summary || "No executive summary was returned."}
          </p>
          {filename && (
            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
              <span>Document:</span>
              <span className="font-semibold text-slate-600">{filename}</span>
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={() => {
            const firstLine = sourceText.split(/\r?\n/).find((line) => line.trim().length >= 3)?.trim();
            const documentTitle = filename && filename !== "Pasted project text"
              ? filename.replace(/\.[^/.]+$/, "").trim()
              : "";
            onFindCompetitors({
              project_name: (documentTitle || firstLine || "My project").slice(0, 160),
              mode,
              project_description: sourceText.trim().slice(0, 12000),
              target_users: null,
              current_features: analysis.functional_requirements.map((point) => point.text).slice(0, 40),
              region: "Global",
            });
          }}
          className="group mt-5 w-full animate-pulse rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-indigo-50 p-5 text-left shadow-sm transition hover:shadow-md sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
              <span className="text-lg">✨</span>
              DISCOVER WHAT ALREADY EXISTS
              <span className="rounded-full bg-amber-200 px-2 py-1 text-[10px] font-bold text-amber-900">OPTIONAL NEXT STEP</span>
            </div>
            <span className="rounded-full bg-[#243B80] px-4 py-2 text-xs font-bold text-white transition group-hover:bg-[#405ACB]">
              Find Online Competitors →
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Curious who is already solving this problem? Explore real applications, compare their features and pricing, and uncover opportunities to make your project stand out.
          </p>
        </button>

        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">Total findings</p>
            <p className="mt-2 text-3xl font-bold">{totalFindings}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">Explicit findings</p>
            <p className="mt-2 text-3xl font-bold text-emerald-600">{explicitCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">Inferred findings</p>
            <p className="mt-2 text-3xl font-bold text-violet-600">{inferredCount}</p>
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Detailed analysis</h2>
            <p className="mt-1 text-sm text-slate-500">
              Findings organised by project category.
            </p>
          </div>
          <button
            type="button"
            onClick={copySummary}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-[#526DE5] hover:text-[#435DC4]"
          >
            Copy analysis
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {sections.map((section) => {
            const points = getSectionPoints(analysis, section.key);

            return (
              <section
                key={section.key}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-800">{section.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">{section.description}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
                    {points.length} findings
                  </span>
                </div>

                {points.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {points.map((point: AnalysisPoint, index: number) => (
                      <AnalysisPointCard
                        key={`${section.key}-${index}`}
                        point={point}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-400">
                    No findings identified in this category.
                  </p>
                )}
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-2xl border border-[#DCE4FF] bg-[#EEF2FF] p-6 sm:p-8">
          <h2 className="text-lg font-bold text-[#243B80]">
            Ready for the next step?
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Your analysis is ready for review. Continue to your workspace to
            organise your project and explore the next steps.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="rounded-xl bg-[#526DE5] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#405ACB]"
            >
              Continue to workspace →
            </button>
            <button
              type="button"
              onClick={copyOriginalInput}
              className="rounded-xl border border-[#C9D5FF] bg-white px-5 py-3 text-sm font-semibold text-[#435DC4] transition hover:bg-[#F8FAFF]"
            >
              Copy original input
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default AnalysisResults;
