
import { useRef, useState } from "react";
import {
  analyzeDocument,
  extractDocumentText,
} from "@/api/documents";
import type { DocumentAnalysis } from "@/types/project";
import type { CompetitorAnalysisRequest } from "@/types/competitor";

type IntakeMode = "client" | "personal";
type SourceMenu = "text" | "document" | null;
type TextSource = "general" | "email" | "whatsapp";

interface LandingPageProps {
  onAnalysisComplete: (
    analysis: DocumentAnalysis,
    sourceText: string,
    mode: IntakeMode,
    filename: string | null,
  ) => void;
  onResearch: (request: CompetitorAnalysisRequest) => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function LandingPage({ onAnalysisComplete, onResearch }: LandingPageProps) {
  const [mode, setMode] = useState<IntakeMode>("client");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState<SourceMenu>(null);
  const [textSource, setTextSource] = useState<TextSource>("general");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const placeholder =
    textSource === "email"
      ? "Paste the relevant email content here. Include the client's requirements, expectations, deadlines or other important details..."
      : textSource === "whatsapp"
        ? "Paste your WhatsApp conversation here. The AI will identify the user's requests, decisions, expectations and unanswered questions..."
        : mode === "client"
          ? "Tell us what your client needs. You can describe the project, paste requirements or share a conversation...\n\nFor example: We need a college website where students can register for events, view announcements and manage their profiles."
          : "Describe your idea, the problem you want to solve, who it is for and what you want it to do...\n\nFor example: I want to build an AI-powered study planner that helps students organise their subjects and deadlines.";

  function focusPrompt(source: TextSource) {
    setTextSource(source);
    setMenu(null);
    window.setTimeout(() => promptRef.current?.focus(), 50);
  }

  function handleFile(selectedFile?: File) {
    if (!selectedFile) return;

    setError("");

    const extension = selectedFile.name.split(".").pop()?.toLowerCase();

    if (!["pdf", "docx"].includes(extension ?? "")) {
      setError("Please select a PDF or DOCX document.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("Document size must be 10 MB or less.");
      return;
    }

    setFile(selectedFile);
    setMenu(null);
  }

  async function handleTextImport(selectedFile?: File) {
    if (!selectedFile) return;

    setError("");

    const extension = selectedFile.name.split(".").pop()?.toLowerCase();

    if (!["txt", "md", "csv"].includes(extension ?? "")) {
      setError("Please select a TXT, MD or CSV text file.");
      return;
    }

    try {
      const text = await selectedFile.text();

      if (!text.trim()) {
        throw new Error("The selected text file is empty.");
      }

      setPrompt((previous) =>
        [previous.trim(), text.trim()].filter(Boolean).join("\n\n"),
      );

      setTextSource("general");
      setMenu(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read the selected text file.",
      );
    }
  }

  async function handleResearch() {
    if (!prompt.trim() && !file) {
      setError("Add a project statement or upload a document before researching.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      let projectText = prompt.trim();
      if (file) {
        setStatus("Reading your document for online research...");
        const extraction = await extractDocumentText(file);
        projectText = [projectText, extraction.extracted_text].filter(Boolean).join("\n\n");
      }
      if (projectText.trim().length < 20) {
        throw new Error("Please provide at least 20 characters of project details.");
      }
      const filenameTitle = file?.name.replace(/\.[^/.]+$/, "").trim();
      const firstLine = projectText.split(/\r?\n/).find((line) => line.trim().length >= 3)?.trim();
      onResearch({
        project_name: (filenameTitle || firstLine || (mode === "client" ? "Client project" : "Personal idea")).slice(0, 160),
        mode,
        project_description: projectText.trim().slice(0, 12000),
        target_users: null,
        current_features: [],
        region: "Global",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to prepare your project for online research.");
      setLoading(false);
      setStatus("");
    }
  }

  async function handleSubmit() {
    if (!prompt.trim() && !file) {
      setError("Add some project details or upload a document first.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let documentText = prompt.trim();

      if (file) {
        setStatus("Extracting information from your document...");

        const extraction = await extractDocumentText(file);

        documentText = [
          documentText,
          extraction.extracted_text,
        ]
          .filter(Boolean)
          .join("\n\n");
      }

      if (!documentText.trim()) {
        throw new Error(
          "No readable text was found. Please try another document.",
        );
      }

      setStatus("Understanding your requirements with AI...");

      const analysis = await analyzeDocument(documentText);

      setStatus("Preparing your brief...");

      onAnalysisComplete(
        analysis,
        documentText,
        mode,
        file?.name ?? null,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analysing your input.",
      );
    } finally {
      setLoading(false);
      setStatus("");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="#/" className="flex items-center gap-2.5 no-underline">
            <span className="text-[23px] font-bold tracking-[-1.2px] text-foreground">
              BriefReady<span className="text-primary">.</span>
            </span>
            <span className="hidden rounded-full border border-border px-2 py-1 text-[9px] font-bold uppercase tracking-[1.5px] text-muted-foreground sm:inline-flex">
              Workspace
            </span>
          </a>

          <a
            href="#/dashboard"
            className="group inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary/40 hover:text-primary"
          >
            Open workspace
            <span className="transition-transform group-hover:translate-x-1">
              →
            </span>
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 pb-20 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-4xl">
          <div className="mb-7 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-accent px-4 py-2 text-[11px] font-bold uppercase tracking-[1.6px] text-accent-foreground">
              <span className="h-2 w-2 rounded-full bg-primary" />
              From scattered information to clarity
            </span>
          </div>

          <h1 className="mx-auto max-w-3xl text-center text-4xl font-semibold leading-[1.12] tracking-[-1.8px] sm:text-6xl">
            Every great project
            <span className="block text-primary">
              starts with clarity.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-center text-sm leading-7 text-muted-foreground sm:text-base">
            Bring your ideas, conversations, emails and documents together.
            Let AI understand what you actually need and turn it into a
            structured project brief.
          </p>

          <div className="mt-10 flex justify-center">
            <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setMode("client")}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                  mode === "client"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Client project
              </button>

              <button
                type="button"
                onClick={() => setMode("personal")}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                  mode === "personal"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Personal idea
              </button>
            </div>
          </div>

          <section className="mt-5 overflow-visible rounded-[22px] border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
              <div>
                <h2 className="text-sm font-bold">
                  {mode === "client"
                    ? "What does your client need?"
                    : "What are you thinking of building?"}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Start with whatever information you have.
                </p>
              </div>

              <span className="rounded-full bg-accent px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-foreground">
                AI-powered intake
              </span>
            </div>

            <div className="px-5 pt-5 sm:px-7">
              <textarea
                ref={promptRef}
                value={prompt}
                onChange={(event) => {
                  setPrompt(event.target.value);
                  setError("");
                }}
                disabled={loading}
                rows={6}
                placeholder={placeholder}
                className="min-h-[180px] w-full resize-y border-0 bg-transparent text-[15px] leading-7 text-foreground outline-none placeholder:text-muted-foreground/60 focus:ring-0 disabled:opacity-60"
              />

              {textSource !== "general" && (
                <div className="mb-3 flex items-center gap-2">
                  <span className="rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground">
                    {textSource === "email"
                      ? "Email details"
                      : "WhatsApp conversation"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTextSource("general")}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        setMenu(menu === "text" ? null : "text")
                      }
                      aria-expanded={menu === "text"}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-xl font-medium text-foreground transition hover:border-primary hover:bg-accent hover:text-primary disabled:opacity-50"
                      title="Add information"
                    >
                      +
                    </button>

                    {menu === "text" && (
                      <div className="absolute bottom-12 left-0 z-20 w-64 overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-xl">
                        <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          Add information
                        </p>

                        <button
                          type="button"
                          onClick={() => focusPrompt("email")}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">✉</span>
                          Get details from email
                        </button>

                        <button
                          type="button"
                          onClick={() => focusPrompt("whatsapp")}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">◉</span>
                          Paste WhatsApp conversation
                        </button>

                        <button
                          type="button"
                          onClick={() => focusPrompt("general")}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">▤</span>
                          Paste text
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenu(null);
                            textInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">↥</span>
                          Import text file
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Add more context
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Email, messages or text
                    </p>
                  </div>
                </div>

                <span className="text-xs tabular-nums text-muted-foreground">
                  {prompt.length.toLocaleString()} characters
                </span>
              </div>
            </div>

            <input
              ref={textInputRef}
              type="file"
              accept=".txt,.md,.csv,text/plain,text/markdown,text/csv"
              className="hidden"
              onChange={(event) => {
                void handleTextImport(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            <div className="px-5 pb-5 sm:px-7 sm:pb-7">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  handleFile(event.dataTransfer.files?.[0]);
                }}
                className={`rounded-2xl border border-dashed p-5 transition sm:p-6 ${
                  dragging
                    ? "border-primary bg-accent"
                    : "border-border bg-background/70 hover:border-primary/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-xl text-primary">
                      ▤
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-bold">
                        {file ? "Document attached" : "Bring in your documents"}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {file
                          ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MB`
                          : "Drop a PDF or DOCX here, or browse your files."}
                      </p>
                    </div>
                  </div>

                  <div className="relative flex shrink-0 items-center gap-2">
                    {file && (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => setFile(null)}
                        className="rounded-full px-3 py-2 text-xs font-semibold text-destructive hover:bg-miss-bg"
                      >
                        Remove
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        setMenu(menu === "document" ? null : "document")
                      }
                      aria-expanded={menu === "document"}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-xl transition hover:border-primary hover:bg-accent hover:text-primary disabled:opacity-50"
                      title="Add a document"
                    >
                      +
                    </button>

                    {menu === "document" && (
                      <div className="absolute right-0 top-12 z-20 w-56 rounded-xl border border-border bg-card p-1.5 shadow-xl">
                        <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          Add a file
                        </p>

                        <button
                          type="button"
                          onClick={() => {
                            setMenu(null);
                            fileInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">▤</span>
                          Upload PDF / DOCX
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenu(null);
                            textInputRef.current?.click();
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-accent"
                        >
                          <span className="w-6 text-center">↥</span>
                          Import text file
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {!file && (
                  <p className="mt-4 text-center text-[11px] text-muted-foreground">
                    PDF or DOCX · Maximum 10 MB · Drag and drop supported
                  </p>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(event) => {
                  handleFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />

              <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-xs">
                  <p className="text-xs font-semibold text-foreground">
                    Your information stays the source of truth.
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                    AI organises what you provide and highlights missing
                    details instead of silently assuming them.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading || (!prompt.trim() && !file)}
                    className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-7 py-3 text-sm font-bold text-primary-foreground shadow-[var(--shadow-key-primary)] transition hover:bg-[var(--primary-hover)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Analysing...
                      </>
                    ) : (
                      <>
                        Create my brief
                        <span>→</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResearch()}
                    disabled={loading || (!prompt.trim() && !file)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary/30 bg-accent px-5 py-3 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {mode === "client" ? "Compare with competitors" : "Explore this idea online"}
                    <span>↗</span>
                  </button>
                </div>
              </div>

              {loading && (
                <div className="mt-5 flex items-center gap-3 rounded-xl border border-primary/15 bg-accent px-4 py-3 text-sm font-medium text-accent-foreground">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                  {status || "Working on your brief..."}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}
            </div>
          </section>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              {
                symbol: "◎",
                title: "Understand the problem",
                description: "Identify what the user actually needs.",
              },
              {
                symbol: "◇",
                title: "Organise requirements",
                description: "Turn scattered details into structure.",
              },
              {
                symbol: "↗",
                title: "Find missing details",
                description: "Highlight questions before they become risks.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-border/80 bg-card/70 p-4"
              >
                <span className="text-xl text-primary">{item.symbol}</span>
                <p className="mt-3 text-xs font-bold">{item.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-12 text-center text-[11px] text-muted-foreground">
            BriefReady · From scattered information to structured project
            briefs.
          </p>
        </div>
      </main>
    </div>
  );
}

export default LandingPage;
