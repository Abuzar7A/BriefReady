import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, Eye, FileText, Lightbulb, Loader2, Search, ShieldAlert, Sparkles, Target } from "lucide-react";
import { analyzeCompetitors } from "@/api/competitors";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CompetitorAnalysis, CompetitorAnalysisRequest, FeatureRecommendation } from "@/types/competitor";
import type { ProjectRead } from "@/types/project";

interface Props { projects: ProjectRead[]; projectsLoading: boolean; initialRequest?: CompetitorAnalysisRequest | null; initialProjectId?: string | null; onInitialRequestConsumed?: () => void; onSaveRecommendations: (projectId: string | null, request: CompetitorAnalysisRequest, recommendations: FeatureRecommendation[]) => Promise<void>; }
const priorityLabel = { must_have: "Must have", high_impact: "High impact", innovative: "Innovative" } as const;
function CoverageStatus({ status }: { status: "yes" | "partial" | "no" | "unknown" }) {
  const styles = { yes: "bg-emerald-500/10 text-emerald-700", partial: "bg-amber-500/10 text-amber-700", no: "bg-rose-500/10 text-rose-700", unknown: "bg-muted text-muted-foreground" };
  const labels = { yes: "Available", partial: "Partial", no: "Not found", unknown: "Unknown" };
  return <span className={"inline-flex rounded-full px-2 py-1 text-[11px] font-semibold " + styles[status]}>{labels[status]}</span>;
}

const priorityVariant = { must_have: "destructive", high_impact: "warning", innovative: "accent" } as const;

export function CompetitorsView({ projects, projectsLoading, initialRequest, initialProjectId, onInitialRequestConsumed, onSaveRecommendations }: Props) {
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [users, setUsers] = useState("");
  const [features, setFeatures] = useState("");
  const [region, setRegion] = useState("Global");
  const [mode, setMode] = useState<"client" | "personal">(initialRequest?.mode ?? "client");
  const [result, setResult] = useState<CompetitorAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handledInitialRequest = useRef<CompetitorAnalysisRequest | null>(null);
  const [selectedRecommendations, setSelectedRecommendations] = useState<string[]>([]);
  const [savingRecommendations, setSavingRecommendations] = useState(false);
  const [showSavedBrief, setShowSavedBrief] = useState(false);
  const [startedFromIntake, setStartedFromIntake] = useState(false);
  const selectedProject = projects.find((project) => project.id === selectedId) ?? null;

  function toggleRecommendation(name: string) {
    setSelectedRecommendations((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    );
  }

  async function saveSelectedRecommendations() {
    if (!selectedRecommendations.length) return;
    const selected = (result?.recommendations ?? []).filter((item) =>
      selectedRecommendations.includes(item.name),
    );
    if (!selected.length) return;

    setSavingRecommendations(true);
    setError(null);
    try {
      await onSaveRecommendations(
        selectedId || null,
        {
          project_name: name.trim(),
          mode,
          project_description: description.trim(),
          target_users: users.trim() || null,
          current_features: features.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 40),
          region: region.trim() || "Global",
        },
        selected,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add selected features to the brief.");
    } finally {
      setSavingRecommendations(false);
    }
  }

  useEffect(() => {
    if (!initialRequest || handledInitialRequest.current === initialRequest) return;
    handledInitialRequest.current = initialRequest;
    setStartedFromIntake(true);
    setName(initialRequest.project_name);
    setDescription(initialRequest.project_description);
    setUsers(initialRequest.target_users ?? "");
    setFeatures(initialRequest.current_features.join("\n"));
    setRegion(initialRequest.region ?? "Global");
    setMode(initialRequest.mode);
    setSelectedId(initialProjectId ?? "");
    setError(null);
    setResult(null);
    setLoading(true);
    analyzeCompetitors(initialRequest)
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : "Online research failed. Please try again."))
      .finally(() => setLoading(false));
    onInitialRequestConsumed?.();
  }, [initialRequest, initialProjectId, onInitialRequestConsumed]);

  function loadProject(id: string) {
    setSelectedId(id);
    const project = projects.find((p) => p.id === id);
    if (!project) return;
    setName(project.title);
    setDescription(project.raw_idea || project.problem_statement || "");
    setUsers(project.target_users || "");
    setFeatures((project.analysis_data?.functional_requirements.map((x) => x.text) ?? []).join("\n"));
    setResult(null); setSelectedRecommendations([]); setError(null); setShowSavedBrief(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError(null); setResult(null);
    try {
      const data = await analyzeCompetitors({
        project_name: name.trim(), mode, project_description: description.trim(),
        target_users: users.trim() || null,
        current_features: features.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 40),
        region: region.trim() || "Global",
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Competitor research failed. Please try again.");
    } finally { setLoading(false); }
  }

  return <div className="v2-rise flex flex-col gap-6">
    <header className="space-y-2">
      <div className="flex items-center gap-2"><div className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-primary"><Target className="h-5 w-5" /></div><Badge variant="accent">AI market research</Badge></div>
      <h2 className="text-[26px] font-bold tracking-tight">{startedFromIntake ? "Your online competitor report" : "Competitor intelligence"}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{startedFromIntake ? "A clear view of relevant applications, their capabilities, pricing signals and the opportunities your project can own." : "Explore related applications and compare their features, pricing and market opportunities."}</p>
    </header>
    {!startedFromIntake && <Card className="v2-card order-2 rounded-[16px]">
      <CardHeader><CardTitle>Research your idea</CardTitle><CardDescription>Load a saved brief or enter a project manually. Gemini researches online sources for this analysis.</CardDescription></CardHeader>
      <CardContent><form onSubmit={(e) => void submit(e)} className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/60 p-1">
          <button type="button" onClick={() => setMode("client")} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${mode === "client" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Client project comparison</button>
          <button type="button" onClick={() => setMode("personal")} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${mode === "personal" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Personal idea exploration</button>
        </div>
        {projects.length > 0 && <div className="space-y-2"><div className="space-y-1.5"><label htmlFor="competitor-project" className="text-sm font-medium">Choose an existing brief</label><select id="competitor-project" value={selectedId} onChange={(e) => loadProject(e.target.value)} disabled={loading || projectsLoading} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm"><option value="">Start with a new project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>{selectedProject && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2"><span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">Using saved brief: <strong className="text-foreground">{selectedProject.title}</strong></span></span><Button type="button" size="sm" variant="outline" onClick={() => setShowSavedBrief((open) => !open)} disabled={loading}><Eye className="h-3.5 w-3.5" />{showSavedBrief ? "Hide brief" : "View brief"}</Button></div>}</div>}
        {projectsLoading && <p className="text-xs text-muted-foreground">Loading saved briefs…</p>}
        {showSavedBrief && selectedProject && <Card className="rounded-xl border-primary/20"><CardHeader className="pb-3"><CardTitle className="text-base">Saved brief preview</CardTitle><CardDescription>Review the original brief and its saved requirements. No re-upload needed.</CardDescription></CardHeader><CardContent className="space-y-4 text-sm"><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original brief</p><p className="whitespace-pre-wrap leading-relaxed">{selectedProject.raw_idea || "No original brief text was saved."}</p></div><div className="grid gap-3 sm:grid-cols-2"><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Problem statement</p><p className="whitespace-pre-wrap text-muted-foreground">{selectedProject.problem_statement || "Not provided."}</p></div><div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Target users</p><p className="whitespace-pre-wrap text-muted-foreground">{selectedProject.target_users || "Not specified."}</p></div></div>{selectedProject.objectives.length > 0 && <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Objectives</p><ul className="list-disc space-y-1 pl-5">{selectedProject.objectives.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}{selectedProject.analysis_data?.functional_requirements.length ? <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Functional requirements</p><ul className="list-disc space-y-1 pl-5">{selectedProject.analysis_data.functional_requirements.map((item, index) => <li key={index}>{item.text}</li>)}</ul></div> : null}{selectedProject.constraints.length > 0 && <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Constraints</p><ul className="list-disc space-y-1 pl-5">{selectedProject.constraints.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}</CardContent></Card>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><label htmlFor="competitor-name" className="text-sm font-medium">Project name</label><Input id="competitor-name" required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smart Campus Assistant" disabled={loading} /></div>
          <div className="space-y-1.5"><label htmlFor="competitor-region" className="text-sm font-medium">Target market / region</label><Input id="competitor-region" maxLength={100} value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Global, India, US…" disabled={loading} /></div>
        </div>
        <div className="space-y-1.5"><label htmlFor="competitor-description" className="text-sm font-medium">What does your application do?</label><Textarea id="competitor-description" required minLength={20} maxLength={12000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the problem, solution and how users will use your application…" rows={5} disabled={loading} /><p className="text-xs text-muted-foreground">{description.length}/12,000 characters (minimum 20)</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><label htmlFor="competitor-users" className="text-sm font-medium">Target users (optional)</label><Input id="competitor-users" maxLength={2000} value={users} onChange={(e) => setUsers(e.target.value)} placeholder="Students, small businesses…" disabled={loading} /></div>
          <div className="space-y-1.5"><label htmlFor="competitor-features" className="text-sm font-medium">Existing features (one per line)</label><Textarea id="competitor-features" value={features} onChange={(e) => setFeatures(e.target.value)} placeholder={"User accounts\nAnalytics dashboard\nNotifications"} rows={3} disabled={loading} /></div>
        </div>
        {error && <Alert variant="destructive"><ShieldAlert className="h-4 w-4" /><AlertTitle>Research could not be completed</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        <Button type="submit" disabled={loading || name.trim().length < 2 || description.trim().length < 20} className="w-full sm:w-auto">{loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Researching competitors…</> : <><Search className="h-4 w-4" /> Find competitors & opportunities</>}</Button>
        {loading && <p className="text-xs text-muted-foreground">Online research may take up to a minute. Keep this page open while sources are collected and compared.</p>}
      </form></CardContent>
    </Card>}
    {loading && startedFromIntake && <Card className="rounded-[16px] border-primary/15"><CardContent className="flex items-center gap-4 p-6"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Loader2 className="h-5 w-5 animate-spin" /></div><div><h3 className="font-semibold">Researching applications online…</h3><p className="mt-1 text-sm text-muted-foreground">Finding relevant products, comparing capabilities and collecting sources. This can take up to a minute.</p></div></CardContent></Card>}
    {error && startedFromIntake && <Alert variant="destructive"><ShieldAlert className="h-4 w-4" /><AlertTitle>Online research could not be completed</AlertTitle><AlertDescription>{error}</AlertDescription><Button type="button" variant="outline" className="mt-3" onClick={() => { setStartedFromIntake(false); setError(null); }}>Try another search</Button></Alert>}
    {result && <div className="order-1 space-y-6">
      <Card className="rounded-[16px] border-primary/20 bg-accent/30"><CardHeader><div className="flex items-center gap-2 text-primary"><Sparkles className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-wide">Market overview</span></div><CardTitle>{result.project_name}</CardTitle><CardDescription>{result.market_summary}</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-2 text-xs text-muted-foreground"><Badge variant="secondary">{result.competitors.length} competitors found</Badge><Badge variant="secondary">{result.recommendations.length} feature ideas</Badge><span>Researched {new Date(result.researched_at).toLocaleString()}</span></CardContent></Card>
      <section className="space-y-3"><h3 className="text-lg font-semibold">{mode === "client" ? "Direct competitors & client comparison" : "Related products & inspiration"}</h3><div className="grid gap-3 lg:grid-cols-2">{result.competitors.map((c) => <Card key={c.name} className="rounded-[14px]"><CardHeader><div className="flex items-start justify-between gap-3"><div><CardTitle>{c.name}</CardTitle><CardDescription className="mt-1">{c.description}</CardDescription></div>{c.website && <a href={c.website} target="_blank" rel="noreferrer" aria-label={"Visit " + c.name} className="text-primary"><ExternalLink className="h-4 w-4" /></a>}</div></CardHeader><CardContent className="space-y-3 text-sm">
        <div className="rounded-lg bg-secondary/60 p-3"><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Pricing intelligence</p><p className="font-medium">{c.pricing_summary || "Not publicly verified"}</p><p className="mt-1 text-xs text-muted-foreground">Model: {c.pricing_model || "Unknown"}{c.pricing_source_url ? <> · <a className="text-primary underline" href={c.pricing_source_url} target="_blank" rel="noreferrer">Pricing source</a></> : ""}</p></div>
        {c.notable_features.length > 0 && <div><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Notable features</p><ul className="list-disc space-y-1 pl-5">{c.notable_features.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        {c.feature_inspirations.length > 0 && <div className="rounded-lg border border-primary/15 bg-accent/50 p-3"><p className="mb-1 text-xs font-semibold uppercase text-primary">Feature inspiration from this product</p><ul className="list-disc space-y-1 pl-4">{c.feature_inspirations.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        {mode === "client" && <div className="grid gap-3 sm:grid-cols-2">
          {c.matches_client.length > 0 && <div><p className="mb-1 text-xs font-semibold text-ok">Already covered by the client</p><ul className="list-disc space-y-1 pl-4">{c.matches_client.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          {c.client_gaps.length > 0 && <div><p className="mb-1 text-xs font-semibold text-warn">Potential client gaps</p><ul className="list-disc space-y-1 pl-4">{c.client_gaps.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          {c.differentiation_opportunities.length > 0 && <div className="sm:col-span-2"><p className="mb-1 text-xs font-semibold text-primary">Ways to differentiate</p><ul className="list-disc space-y-1 pl-4">{c.differentiation_opportunities.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
        </div>}
        <div className="grid gap-3 sm:grid-cols-2"><div><p className="mb-1 text-xs font-semibold text-ok">Strengths</p><ul className="list-disc space-y-1 pl-4">{c.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul></div><div><p className="mb-1 text-xs font-semibold text-warn">Gaps / opportunities</p><ul className="list-disc space-y-1 pl-4">{c.weaknesses_or_gaps.map((x, i) => <li key={i}>{x}</li>)}</ul></div></div>
      </CardContent></Card>)}</div></section>
      {result.feature_comparisons?.length > 0 && <section className="space-y-3"><div><h3 className="text-lg font-semibold">Feature intelligence matrix</h3><p className="text-sm text-muted-foreground">Normalized capabilities compared against your project and discovered competitors. Unknown means the available evidence was insufficient.</p></div><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[720px] border-collapse text-left text-sm"><thead className="bg-secondary/70"><tr><th className="p-3 font-semibold">Capability</th><th className="p-3 font-semibold">Your project</th>{result.competitors.map((c) => <th key={c.name} className="p-3 font-semibold">{c.name}</th>)}<th className="p-3 font-semibold">Opportunity</th></tr></thead><tbody>{result.feature_comparisons.map((row, i) => <tr key={row.feature + i} className="border-t"><td className="p-3 font-medium">{row.feature}</td><td className="p-3"><CoverageStatus status={row.project_status} /></td>{result.competitors.map((c) => { const coverage = row.competitor_coverage.find((x) => x.competitor_name.toLowerCase() === c.name.toLowerCase()); return <td key={c.name} className="p-3"><CoverageStatus status={coverage?.status ?? "unknown"} /><p className="mt-1 max-w-[220px] text-xs text-muted-foreground">{coverage?.evidence}</p></td>; })}<td className="max-w-[260px] p-3 text-muted-foreground">{row.opportunity}</td></tr>)}</tbody></table></div></section>}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Lightbulb className="h-5 w-5 text-primary" /><h3 className="text-lg font-semibold">{mode === "client" ? "Features that differentiate the client solution" : "Features to explore for your idea"}</h3></div>
          <Button type="button" disabled={!selectedRecommendations.length || savingRecommendations} onClick={() => void saveSelectedRecommendations()}>
            {savingRecommendations ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving to brief…</> : `Add ${selectedRecommendations.length || ""} selected to brief`}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Select the recommendations worth including. Only selected features will be added to your project brief.</p>
        <div className="grid gap-3">{result.recommendations.map((x, i) => {
          const selected = selectedRecommendations.includes(x.name);
          return <Card key={x.name + i} className={selected ? "rounded-[14px] border-primary/50 bg-accent/20" : "rounded-[14px]"}>
            <CardContent className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <input type="checkbox" checked={selected} onChange={() => toggleRecommendation(x.name)} aria-label={`Select ${x.name}`} className="h-4 w-4 accent-primary" />
                  <h4 className="font-semibold">{x.name}</h4>
                </div>
                <Badge variant={priorityVariant[x.priority]}>{priorityLabel[x.priority]}</Badge>
              </div>
              <p className="text-sm">{x.rationale}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-secondary/70 p-3"><p className="mb-1 text-xs font-semibold">User value</p><p className="text-sm text-muted-foreground">{x.user_value}</p></div>
                <div className="rounded-lg bg-secondary/70 p-3"><p className="mb-1 text-xs font-semibold">Competitive gap</p><p className="text-sm text-muted-foreground">{x.competitive_gap}</p></div>
              </div>
              <p className="text-sm text-muted-foreground"><strong className="text-foreground">Implementation idea:</strong> {x.implementation_hint}</p>
            </CardContent>
          </Card>;
        })}</div>
      </section>
      {result.comparison_dimensions.length > 0 && <Card className="rounded-[14px]"><CardHeader><CardTitle>What to compare</CardTitle><CardDescription>Dimensions for a side-by-side product review.</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-2">{result.comparison_dimensions.map((x, i) => <Badge variant="outline" key={i}>{x}</Badge>)}</CardContent></Card>}
      <Card className="rounded-[14px]"><CardHeader><CardTitle>Research sources</CardTitle><CardDescription>References used for this competitor scan. Verify important claims against the source.</CardDescription></CardHeader><CardContent className="space-y-2">{result.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm hover:bg-secondary"><span className="min-w-0 truncate">{s.title}</span><ExternalLink className="h-4 w-4 shrink-0 text-primary" /></a>)}{result.research_limitations.map((x, i) => <p key={i} className="text-xs text-muted-foreground">Research limitation: {x}</p>)}</CardContent></Card>
    </div>}
  </div>;
}