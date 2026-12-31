
import {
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
import { cn } from "@/lib/utils";

import type {
  DocumentAnalysis,
  DocumentExtractionResponse,
  AnalysisPoint,
} from "@/types/project";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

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
    <div className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold text-slate-900">{title}</h3>

      <div className="space-y-3">
        {points.map((point, index) => (
          <div
            key={`${title}-${index}`}
            className="space-y-2 border-l-2 border-indigo-200 pl-3"
          >
            <p className="text-sm leading-relaxed text-slate-800">
              {point.text}
            </p>

            <div className="flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className={
                  point.classification === "explicit"
                    ? "border-emerald-200 text-emerald-700"
                    : "border-amber-200 text-amber-700"
                }
              >
                {point.classification}
              </Badge>

              <Badge variant="secondary">
                Confidence: {point.confidence}
              </Badge>
            </div>

            {point.evidence && (
              <p className="text-xs italic text-slate-500">
                Evidence: "{point.evidence}"
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DocumentUploadCard() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progressValue, setProgressValue] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [result, setResult] =
    useState<DocumentExtractionResponse | null>(null);

  const [copied, setCopied] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] =
    useState<DocumentAnalysis | null>(null);

  const [analysisError, setAnalysisError] =
    useState<string | null>(null);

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
    setResult(null);
    setAnalysis(null);
    setCopied(false);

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
      setProgressValue((prev) =>
        prev < 85 ? prev + 10 : prev,
      );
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
    setError(null);
    setProgressValue(0);
    setCopied(false);
    setAnalysis(null);
    setAnalysisError(null);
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

  const handleAnalyze = async () => {
    if (!result?.extracted_text || analyzing) return;

    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysis(null);

    try {
      const response = await analyzeDocument(
        result.extracted_text,
      );

      setAnalysis(response);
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
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              Document Ingestion (PDF / DOCX)
            </CardTitle>

            <CardDescription className="mt-1">
              Upload a project specification, RFP, or client brief
              to extract and analyze its contents using AI.
            </CardDescription>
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

        {/* Upload Dropzone */}
        <div
          role="region"
          aria-label="Document drop zone"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
            isDragging
              ? "border-primary bg-indigo-50/70"
              : "border-slate-300 bg-slate-50/60 hover:border-slate-400",
            uploading && "pointer-events-none opacity-75",
          )}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-indigo-600 shadow-xs ring-1 ring-slate-200">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <UploadCloud className="h-5 w-5" />
            )}
          </div>

          <p className="mt-3 text-sm font-medium text-slate-900">
            {uploading
              ? "Extracting document text..."
              : "Drag and drop your PDF or DOCX here"}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Supports PDF and DOCX files up to 10 MB
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 bg-white"
            disabled={uploading || analyzing}
            onClick={() => fileInputRef.current?.click()}
          >
            Select Document
          </Button>
        </div>

        {/* Upload Progress */}
        {uploading && selectedFile && (
          <div className="space-y-2 rounded-lg border bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium">
                Processing: {selectedFile.name}
              </span>

              <span className="font-semibold text-indigo-700">
                {progressValue}%
              </span>
            </div>

            <Progress
              value={progressValue}
              ariaLabel="Document extraction progress"
            />
          </div>
        )}

        {/* Extraction Error */}
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Document extraction failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Extracted Document */}
        {result && (
          <div className="space-y-3 rounded-xl border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold">
                    {result.filename}
                  </span>

                  <Badge variant="accent" className="uppercase">
                    {result.file_type}
                  </Badge>

                  <Badge variant="success" className="capitalize">
                    {result.processing_status}
                  </Badge>
                </div>

                <p className="text-xs text-slate-500">
                  {result.character_count.toLocaleString()} characters
                  extracted
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopy()}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}

                {copied ? "Copied" : "Copy Text"}
              </Button>
            </div>

            <div
              aria-label="Extracted document text preview"
              className="max-h-96 overflow-y-auto rounded-lg border bg-slate-50/80 p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800"
            >
              {result.extracted_text}
            </div>

            {/* Gemini Analysis Button */}
            <div className="border-t pt-4">
              <Button
                type="button"
                className="w-full"
                disabled={analyzing || uploading}
                onClick={() => void handleAnalyze()}
              >
                {analyzing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing with Gemini...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Analyze Document with AI
                  </>
                )}
              </Button>

              <p className="mt-2 text-center text-xs text-slate-500">
                Gemini identifies requirements, objectives, risks,
                stakeholders and more.
              </p>
            </div>
          </div>
        )}

        {/* Analysis Error */}
        {analysisError && (
          <Alert variant="destructive">
            <AlertTitle>AI analysis failed</AlertTitle>
            <AlertDescription>{analysisError}</AlertDescription>
          </Alert>
        )}

        {/* Gemini Analysis Results */}
        {analysis && (
          <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
            <div className="flex items-center gap-2 border-b pb-3">
              <Sparkles className="h-5 w-5 text-indigo-600" />

              <div>
                <h2 className="font-semibold text-slate-900">
                  AI Document Analysis
                </h2>

                <p className="text-xs text-slate-500">
                  Structured insights generated by Gemini
                </p>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="rounded-lg border bg-white p-4">
              <h3 className="mb-2 font-semibold text-slate-900">
                Executive Summary
              </h3>

              <p className="text-sm leading-relaxed text-slate-700">
                {analysis.executive_summary}
              </p>
            </div>

            {/* Analysis Sections */}
            <div className="grid gap-3 md:grid-cols-2">
              {analysisSections.map((section) => (
                <AnalysisSection
                  key={section.title}
                  title={section.title}
                  points={section.points}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <p className="text-xs text-slate-500">
                Review inferred findings before treating them as
                confirmed requirements.
              </p>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={analyzing}
                onClick={() => void handleAnalyze()}
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                Analyze Again
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
