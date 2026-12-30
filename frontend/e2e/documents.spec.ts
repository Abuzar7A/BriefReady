import { expect, test } from "@playwright/test";

function buildMinimalPdfBuffer(text: string): Buffer {
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n`;
  pdf += "0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

test("Phase 2 document ingestion extracts PDF text and rejects unsupported files", async ({
  page,
}) => {
  await page.goto("/#/documents");

  await expect(
    page.getByRole("heading", { name: "Document Ingestion", level: 1 }),
  ).toBeVisible();

  // 1. Unsupported file extension shows clear client-side validation error
  const fileInput = page.getByLabel("Upload PDF or DOCX document");
  await fileInput.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Unsupported plain text file"),
  });
  await expect(
    page.getByText(
      "Unsupported file format. Please upload a .pdf or .docx file.",
    ),
  ).toBeVisible();

  // 2. Valid PDF upload hits POST /api/v1/documents/extract and renders extracted text
  await fileInput.setInputFiles({
    name: "project-scope.pdf",
    mimeType: "application/pdf",
    buffer: buildMinimalPdfBuffer("BriefReady E2E PDF Extraction Success"),
  });

  await expect(page.getByText("project-scope.pdf")).toBeVisible();
  await expect(page.getByText("pdf", { exact: true })).toBeVisible();
  await expect(page.getByText("completed", { exact: true })).toBeVisible();
  await expect(
    page.getByLabel("Extracted document text preview"),
  ).toContainText("BriefReady E2E PDF Extraction Success");
});
