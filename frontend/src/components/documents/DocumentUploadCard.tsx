
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import {
  Check,
  Copy,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Search,
  UploadCloud,
  Sparkles,
} from "lucide-react";

import {
  analyzeDocument,
  extractDocumentText,
} from "@/api/documents";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import type { CompetitorAnalysisRequest } from "@/types/competitor";

import type {
  DocumentAnalysis,
  DocumentExtractionResponse,
  AnalysisPoint,
} from "@/types/project";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

interface DocumentUploadCardProps {
  initialText?: string;
  initialFile?: File | null;
  initialMode?: "client" | "personal";
  onInitialInputConsumed?: () => void;
  onAnalysisComplete?: (
    analysis: DocumentAnalysis,
    sourceText: string,
    mode: "client" | "personal",
    filename: string | null,
  ) => Promise<void>;
  onResearch?: (request: CompetitorAnalysisRequest) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function AnalysisSection({
  title,
  points,
}: {
  title: string;
  points: AnalysisPoint[];
}) {
  if (!points.length) return null;

  return (
    <div className="v2-lift space-y-3 rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>

      <div className="space-y-3">
        {points.map((point, index) => (
          <div
            key={`${title}-${index}`}
            className={cn(
              "space-y-2 rounded-lg border p-3",
              point.classification === "explicit"
                ? "border-border bg-background/60"
                : "border-dashed border-amber-300 bg-warn-bg/35",
            )}
          >
            <p className="text-sm leading-relaxed text-foreground">
              {point.text}
            </p>

            <div className="flex flex-wrap gap-2">
              <Badge
                variant={
                  point.classification === "explicit" ? "success" : "warning"
                }
                className="capitalize"
              >
                {point.classification}
              </Badge>

              <Badge variant="secondary" className="capitalize">
                Confidence: {point.confidence}
              </Badge>
            </div>

            {point.evidence && (
              <p className="text-xs italic text-muted-foreground">
                Evidence: &ldquo;{point.evidence}&rdquo;
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DocumentUploadCard({
  initialText,
  initialFile,
  initialMode,
  onInitialInputConsumed,
  onAnalysisComplete,
  onResearch,
}: DocumentUploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progressValue, setProgressValue] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [result, setResult] =
    useState<DocumentExtractionResponse | null>(null);

  const [copied, setCopied] = useState(false);
  const [showFullExtractedText, setShowFullExtractedText] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] =
    useState<DocumentAnalysis | null>(null);

  const [analysisError, setAnalysisError] =
    useState<string | null>(null);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [researchMode, setResearchMode] = useState<"client" | "personal">(initialMode ?? "client");
  const [pastedText, setPastedText] = useState("");

  const validateClientFile = (file: File): string | null => {
    const lowerName = file.name.toLowerCase();

    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );

    if (!hasAllowedExt) {
      return "Unsupported file format. Please upload a .pdf or .docx file.";
    }

    if (file.size === 0) {
      return "The selected file is empty (0 bytes).";
    }

    if (file.size > MAX_FILE_BYTES) {
      return `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit.`;
    }

    return null;
  };

  const processFile = async (file: File) => {
    setError(null);
    setAnalysisError(null);
    setSaveError(null);
    setResult(null);
    setAnalysis(null);
    setCopied(false);
    setShowFullExtractedText(false);

    const validationError = validateClientFile(file);

    if (validationError) {
      setSelectedFile(file);
      setError(validationError);
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    setProgressValue(35);

    const progressTimer = window.setInterval(() => {
      setProgressValue((prev) => (prev < 85 ? prev + 10 : prev));
    }, 180);

    try {
      const extracted = await extractDocumentText(file);

      setProgressValue(100);
      setResult(extracted);


    } catch (err) {
      setProgressValue(0);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to extract text from the uploaded document.",
      );
    } finally {
      window.clearInterval(progressTimer);
      setUploading(false);
    }
  };

  const loadPastedText = () => {
    const text = pastedText.trim();
    if (text.length < 20) {
      setError("Please enter at least 20 characters of project text.");
      return;
    }
    setError(null);
    setAnalysisError(null);
    setSaveError(null);
    setAnalysis(null);
    setShowFullExtractedText(false);
    setResult({
      filename: "Pasted project text",
      file_type: "text",
      extracted_text: text,
      character_count: text.length,
      processing_status: "completed",
    });
    setSelectedFile(null);
  };

  useEffect(() => {
    if (initialMode) setResearchMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialText?.trim()) {
      const text = initialText.trim();
      setPastedText(text);
      setResult({
        filename: "Pasted project text",
        file_type: "text",
        extracted_text: text,
        character_count: text.length,
        processing_status: "completed",
      });
      onInitialInputConsumed?.();
    } else if (initialFile) {
      void processFile(initialFile);
      onInitialInputConsumed?.();
    }
  }, [initialText, initialFile, onInitialInputConsumed]);

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (file) {
      void processFile(file);
    }

    event.target.value = "";
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (uploading) return;

    const file = event.dataTransfer.files?.[0];

    if (file) {
      void processFile(file);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setResult(null);
    setShowFullExtractedText(false);
    setError(null);
    setProgressValue(0);
    setCopied(false);
    setAnalysis(null);
    setAnalysisError(null);
    setSaveError(null);
    setAnalyzing(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCopy = async () => {
    if (!result?.extracted_text) return;

    try {
      await navigator.clipboard.writeText(result.extracted_text);
      setCopied(true);

      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleResearch = () => {
    if (!result?.extracted_text || !onResearch) return;
    const firstLine = result.extracted_text.split(/\r?\n/).find((line) => line.trim().length >= 3)?.trim();
    const filenameTitle = result.file_type === "text" ? "" : result.filename.replace(/\.[^/.]+$/, "").trim();
    onResearch({
      project_name: (filenameTitle || firstLine || (researchMode === "client" ? "Client project" : "Personal idea")).slice(0, 160),
      mode: researchMode,
      project_description: result.extracted_text.trim().slice(0, 12000),
      target_users: null,
      current_features: [],
      region: "Global",
    });
  };

  const handleAnalyze = async () => {
    if (!result?.extracted_text || analyzing) return;

    setAnalyzing(true);
    setAnalysisError(null);
    setSaveError(null);
    setAnalysis(null);

    try {
      const response = await analyzeDocument(result.extracted_text);

      setAnalysis(response);

      if (onAnalysisComplete) {
        try {
          await onAnalysisComplete(
            response,
            result.extracted_text,
            researchMode,
            result.filename,
          );
        } catch (err) {
          setSaveError(
            err instanceof Error
              ? err.message
              : "Analysis completed, but the project could not be saved.",
          );
        }
      }
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : "Failed to analyze the document. Please try again.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const analysisSections: {
    title: string;
    points: AnalysisPoint[];
  }[] = analysis
    ? [
        { title: "Core Problem", points: analysis.core_problem },
        { title: "Objectives", points: analysis.objectives },
        {
          title: "Functional Requirements",
          points: analysis.functional_requirements,
        },
        {
          title: "Non-Functional Requirements",
          points: analysis.non_functional_requirements,
        },
        { title: "Stakeholders", points: analysis.stakeholders },
        {
          title: "Technical Constraints",
          points: analysis.technical_constraints,
        },
        { title: "Assumptions", points: analysis.assumptions },
        { title: "Risks", points: analysis.risks },
        {
          title: "Success Criteria",
          points: analysis.success_criteria,
        },
      ]
    : [];

  return (
    <div className="v2-rise grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="v2-card min-w-0 rounded-[16px]">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-accent text-primary">
                  <FileText className="h-4 w-4" />
                </span>
                Document Ingestion (PDF / DOCX)
              </CardTitle>

              <CardDescription className="mt-1.5">
                Upload a project specification, RFP, or personal idea document
                to extract, analyse and research its contents.
              </CardDescription>
              <div className="mt-3 inline-flex rounded-full border border-border bg-background p-1">
                <button type="button" onClick={() => setResearchMode("client")} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${researchMode === "client" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Client project</button>
                <button type="button" onClick={() => setResearchMode("personal")} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${researchMode === "personal" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Personal idea</button>
              </div>
            </div>

            {(selectedFile || result || error) && !uploading && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReset}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileChange}
            aria-label="Upload PDF or DOCX document"
            className="hidden"
            disabled={uploading || analyzing}
          />

          <div className="space-y-2 rounded-xl border border-border bg-background/70 p-4">
            <label htmlFor="briefready-pasted-text" className="text-sm font-semibold">Or paste your project text</label>
            <Textarea
              id="briefready-pasted-text"
              value={pastedText}
              onChange={(event) => setPastedText(event.target.value)}
              placeholder="Paste a client message, project requirements, email or your idea here..."
              rows={5}
              disabled={uploading || analyzing}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{pastedText.length.toLocaleString()} characters</p>
              <Button type="button" variant="secondary" size="sm" onClick={loadPastedText} disabled={uploading || analyzing || pastedText.trim().length < 20}>Preview pasted text</Button>
            </div>
          </div>

          <div
            role="region"
            aria-label="Document drop zone"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "v2-dz relative flex min-h-[240px] flex-col items-center justify-center rounded-[20px] bg-card px-6 py-10 text-center transition-all duration-200",
              isDragging &&
                "v2-dz-over scale-[1.01] bg-accent/60 shadow-[0_0_0_6px_rgb(36_70_199/0.08)]",
              uploading && "pointer-events-none opacity-80",
              error && "v2-shake",
            )}
          >
            <svg
              aria-hidden="true"
              className="v2-dz-border pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            >
              <rect />
            </svg>

            <div
              className={cn(
                "relative flex h-16 w-16 items-center justify-center rounded-[18px] bg-accent text-primary transition-transform duration-300",
                isDragging &&
                  "-translate-y-1.5 scale-105 bg-primary text-primary-foreground",
              )}
            >
              {uploading ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <UploadCloud className="h-7 w-7" />
              )}
            </div>

            <p className="relative mt-4 text-lg font-semibold tracking-tight text-foreground">
              {uploading
                ? "Extracting document text..."
                : isDragging
                  ? "Drop to add document"
                  : "Drag and drop your PDF or DOCX here"}
            </p>

            <p className="relative mt-1.5 max-w-md text-sm text-muted-foreground">
              Requirement docs, RFPs, and client briefs up to 10 MB
            </p>

            <div className="relative mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploading || analyzing}
                onClick={() => fileInputRef.current?.click()}
              >
                Select Document
              </Button>
            </div>

            <div
              className="relative mt-4 flex items-center gap-1.5"
              aria-hidden="true"
            >
              <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                PDF
              </span>
              <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                DOCX
              </span>
            </div>
          </div>

          {uploading && selectedFile && (
            <div className="v2-rise space-y-2 rounded-xl border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-foreground">
                  Processing: {selectedFile.name}
                </span>

                <span className="font-semibold text-primary tabular-nums">
                  {progressValue}%
                </span>
              </div>

              <Progress
                value={progressValue}
                ariaLabel="Document extraction progress"
              />
            </div>
          )}

          {error && (
            <Alert variant="destructive" className="v2-rise">
              <AlertTitle>Document extraction failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {result && (
            <div className="v2-rise space-y-4 rounded-[16px] border border-border bg-card p-4 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    aria-hidden="true"
                    className={cn(
                      "v2-doc-badge flex h-12 w-10 shrink-0 items-end justify-center rounded-[7px] pb-1.5 text-[9.5px] font-bold tracking-wider uppercase",
                      result.file_type === "pdf"
                        ? "bg-accent text-accent-foreground"
                        : "bg-secondary text-foreground",
                    )}
                  >
                    {result.file_type}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {result.filename}
                      </span>

                      <Badge variant="success" className="capitalize">
                        <Check className="v2-pop h-3 w-3" />
                        {result.processing_status}
                      </Badge>
                    </div>

                    <p className="text-xs text-muted-foreground tabular-nums">
                      {result.character_count.toLocaleString()} characters
                      extracted
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-ok" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}

                  {copied ? "Copied" : "Copy Text"}
                </Button>
              </div>

              <div
                aria-label="Extracted document text preview"
                className={cn(
                  "rounded-xl border border-border bg-background/80 p-3 text-sm leading-relaxed whitespace-pre-wrap text-foreground transition-[max-height] duration-200 sm:p-4",
                  showFullExtractedText
                    ? "max-h-[420px] overflow-y-auto"
                    : "max-h-28 overflow-hidden",
                )}
              >
                {result.extracted_text}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-1 h-8 px-2 text-xs text-muted-foreground"
                onClick={() => setShowFullExtractedText((current) => !current)}
              >
                {showFullExtractedText ? "Show less" : "Show full extracted text"}
              </Button>

              <div className="border-t border-border pt-3">
                <Button
                  type="button"
                  className="w-full"
                  disabled={analyzing || uploading}
                  onClick={() => void handleAnalyze()}
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing with Gemini...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Analyse with Gemini
                    </>
                  )}
                </Button>
                {onResearch && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-2 w-full"
                    disabled={analyzing || uploading}
                    onClick={handleResearch}
                  >
                    <Search className="h-4 w-4" />
                    {researchMode === "client" ? "Continue to competitor research" : "Explore similar ideas online"}
                  </Button>
                )}

                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Gemini identifies requirements, objectives, risks,
                  stakeholders and more.
                </p>
              </div>
            </div>
          )}

          {analysisError && (
            <Alert variant="destructive" className="v2-rise">
              <AlertTitle>AI analysis failed</AlertTitle>
              <AlertDescription>{analysisError}</AlertDescription>
            </Alert>
          )}

          {saveError && (
            <Alert variant="destructive" className="v2-rise">
              <AlertTitle>Project saving failed</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          {analysis && (
            <div className="v2-rise space-y-4 rounded-[16px] border border-primary/20 bg-accent/40 p-4 sm:p-5">
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-primary text-primary-foreground">
                  <Sparkles className="h-4 w-4" />
                </span>

                <div>
                  <h2 className="font-semibold text-foreground">
                    AI Document Analysis
                  </h2>

                  <p className="text-xs text-muted-foreground">
                    Structured insights generated by Gemini
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
                <h3 className="mb-2 text-sm font-semibold text-foreground">
                  Executive Summary
                </h3>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {analysis.executive_summary}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {analysisSections.map((section) => (
                  <AnalysisSection
                    key={section.title}
                    title={section.title}
                    points={section.points}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">
                  Review inferred findings before treating them as
                  confirmed requirements.
                </p>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={analyzing}
                  onClick={() => void handleAnalyze()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Analyze Again
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <aside
        aria-labelledby="upload-steps-heading"
        className="v2-card flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5"
      >
        <h3
          id="upload-steps-heading"
          className="text-[15px] font-semibold text-foreground"
        >
          What happens next
        </h3>

        <ol className="space-y-3.5">
          <li className="flex gap-3 text-[13px] leading-relaxed text-muted-foreground">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[8px] bg-accent text-xs font-bold text-accent-foreground">
              1
            </span>

            <div>
              <b className="block text-sm font-semibold text-foreground">
                Extract
              </b>
              We pull readable text from your PDF or DOCX document via the API.
            </div>
          </li>

          <li className="flex gap-3 text-[13px] leading-relaxed text-muted-foreground">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[8px] bg-accent text-xs font-bold text-accent-foreground">
              2
            </span>

            <div>
              <b className="block text-sm font-semibold text-foreground">
                Analyze
              </b>
              Gemini extracts goals, requirements, assumptions, risks, and
              stakeholders.
            </div>
          </li>

          <li className="flex gap-3 text-[13px] leading-relaxed text-muted-foreground">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[8px] bg-accent text-xs font-bold text-accent-foreground">
              3
            </span>

            <div>
              <b className="block text-sm font-semibold text-foreground">
                Verify
              </b>
              Every point is labeled explicit or inferred with evidence quotes
              and confidence.
            </div>
          </li>
        </ol>

        <div className="flex gap-2.5 rounded-[10px] bg-background p-3 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
          <span>
            Review inferred findings carefully before confirming final scope.
          </span>
        </div>
      </aside>
    </div>
  );
}
