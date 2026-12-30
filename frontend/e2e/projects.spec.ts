import { expect, test } from "@playwright/test";

test("full Phase 1 frontend flow against live FastAPI backend", async ({
  page,
}) => {
  const uniqueTitle = `FieldOps Dispatch ${Date.now()}`;
  const updatedTitle = `${uniqueTitle} v2`;

  // 1. Dashboard loads and displays live backend connection status
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to BriefReady Intelligence" }),
  ).toBeVisible();
  await expect(page.getByText("Backend Online")).toBeVisible();
  await expect(page.getByText("Operational")).toBeVisible();

  // 2. Navigate to Create Project and verify validation errors
  await page.getByRole("button", { name: "Create Project" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Create Project" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Save & Complete Intake" }).click();
  await expect(
    page.getByText("Project title must be at least 3 characters."),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Please describe the raw idea or problem in at least 10 characters.",
    ),
  ).toBeVisible();

  // 3. Fill complete project intake form
  await page.getByLabel(/Project Title/i).fill(uniqueTitle);
  await page.getByLabel(/Client \/ Organization Name/i).fill("Apex Ops");
  await page.getByRole("combobox", { name: /Project Category/i }).click();
  await page.getByRole("option", { name: "Startup" }).click();

  await page
    .getByLabel(/Raw Idea \/ Problem Description/i)
    .fill(
      "Build a dispatch coordination web portal and technician companion app so schedulers can assign jobs, track parts availability, and capture completion sign-offs.",
    );
  await page
    .getByLabel(/Problem Statement/i)
    .fill(
      "Schedulers rely on spreadsheets and phone calls, causing missed appointments.",
    );
  await page
    .getByLabel(/Target Users/i)
    .fill("Operations coordinators and field service technicians");

  await page.locator("#objectives-input").fill("Cut dispatch delays by 35%");
  await page.locator("#objectives-input").press("Enter");
  await expect(page.getByText("Cut dispatch delays by 35%")).toBeVisible();

  await page.locator("#constraints-input").fill("Offline mobile sync required");
  await page.locator("#constraints-input").press("Enter");
  await expect(page.getByText("Offline mobile sync required")).toBeVisible();

  await page.getByLabel(/Minimum Budget/i).fill("15000");
  await page.getByLabel(/Maximum Budget/i).fill("30000");
  await page.getByLabel(/Expected Timeline/i).fill("10");

  await expect(page.getByText("100%")).toBeVisible();

  const main = page.getByRole("main");

  // 4. Submit and verify redirect to Project Details with persisted data
  await page.getByRole("button", { name: "Save & Complete Intake" }).click();
  await expect(
    main.getByRole("heading", { name: uniqueTitle }),
  ).toBeVisible();
  await expect(page.getByText("Intake Complete").first()).toBeVisible();
  await expect(page.getByText("Category: Startup")).toBeVisible();

  // 5. Verify Projects list search and status filter
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("button", { name: /Projects/i })
    .click();
  await expect(
    main.getByRole("button", { name: uniqueTitle, exact: true }),
  ).toBeVisible();

  await page.getByLabel("Search projects").fill(uniqueTitle);
  await expect(
    main.getByRole("button", { name: uniqueTitle, exact: true }),
  ).toBeVisible();

  await page
    .getByRole("group", { name: "Filter projects by status" })
    .getByRole("button", { name: "Draft" })
    .click();
  await expect(
    page.getByText("No projects match your current filters"),
  ).toBeVisible();

  await page
    .getByRole("group", { name: "Filter projects by status" })
    .getByRole("button", { name: "Intake Complete" })
    .click();
  await main.getByRole("button", { name: "Open Details" }).first().click();

  // 6. Edit project and verify persistence across full page reload
  await page.getByRole("button", { name: "Edit Project" }).click();
  await page.getByLabel(/Project Title/i).fill(updatedTitle);
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(
    main.getByRole("heading", { name: updatedTitle }),
  ).toBeVisible();

  await page.reload();
  await expect(
    main.getByRole("heading", { name: updatedTitle }),
  ).toBeVisible();

  // 7. Delete project with confirmation dialog
  await main.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Delete Project" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete Project" }).click();

  await expect(page.getByText("Project deleted permanently.")).toBeVisible();
  await expect(
    main.getByRole("button", { name: updatedTitle, exact: true }),
  ).toHaveCount(0);
});
