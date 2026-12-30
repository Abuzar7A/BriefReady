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
} from "lucide-react";
import { extractDocumentText } from "@/api/documents";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type { DocumentExtractionResponse } from "@/types/project";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentUploadCard() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentExtractionResponse | null>(null);
  const [copied, setCopied] = useState(false);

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
    setResult(null);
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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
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
    if (uploading) {
      return;
    }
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
  };

  const handleCopy = async () => {
    if (!result?.extracted_text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(result.extracted_text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-indigo-600" />
              Document Ingestion (PDF / DOCX)
            </CardTitle>
            <CardDescription className="mt-1">
              Upload a project specification, RFP, or client brief (.pdf or
              .docx, max 10 MB) to extract readable text.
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
          disabled={uploading}
        />

        {/* Dropzone */}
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
            Supports .pdf and .docx up to 10 MB
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 bg-white"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            Select Document
          </Button>
        </div>

        {/* Upload / Processing Progress */}
        {uploading && selectedFile && (
          <div className="space-y-2 rounded-lg border border-border bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-800">
                Processing: {selectedFile.name} (
                {formatFileSize(selectedFile.size)})
              </span>
              <span className="font-semibold text-indigo-700 tabular-nums">
                {progressValue}%
              </span>
            </div>
            <Progress
              value={progressValue}
              ariaLabel="Document extraction progress"
            />
          </div>
        )}

        {/* Error Display */}
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Document extraction failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Extracted Result Preview */}
        {result && (
          <div className="space-y-3 rounded-xl border border-border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {result.filename}
                  </span>
                  <Badge variant="accent" className="uppercase">
                    {result.file_type}
                  </Badge>
                  <Badge variant="success" className="capitalize">
                    {result.processing_status}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {result.character_count.toLocaleString()} characters extracted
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
              className="max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/80 p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800"
            >
              {result.extracted_text}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
