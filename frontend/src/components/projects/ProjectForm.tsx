import { useMemo, useState, type FormEvent } from "react";
import { Check, CheckCircle2, Circle, Loader2, Save } from "lucide-react";
import { ApiError } from "@/api/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  CurrencyCode,
  ProjectCategoryHint,
  ProjectCreatePayload,
  ProjectRead,
  ProjectStatus,
  ProjectUpdatePayload,
} from "@/types/project";
import {
  CATEGORY_OPTIONS,
  computeIntakeBreakdown,
  CURRENCY_OPTIONS,
} from "@/components/projects/projectMeta";
import { StringListEditor } from "@/components/projects/StringListEditor";
import { ReadinessRing } from "@/components/projects/ReadinessRing";

interface ProjectFormBaseProps {
  onCancel?: () => void;
}

interface CreateModeProps extends ProjectFormBaseProps {
  mode: "create";
  initialProject?: undefined;
  onCreate: (payload: ProjectCreatePayload) => Promise<ProjectRead>;
  onUpdate?: undefined;
  onSaved: (project: ProjectRead, action: "draft" | "complete" | "update") => void;
}

interface EditModeProps extends ProjectFormBaseProps {
  mode: "edit";
  initialProject: ProjectRead;
  onCreate?: undefined;
  onUpdate: (
    projectId: string,
    payload: ProjectUpdatePayload,
  ) => Promise<ProjectRead>;
  onSaved: (project: ProjectRead, action: "draft" | "complete" | "update") => void;
}

type ProjectFormProps = CreateModeProps | EditModeProps;

const UNSPECIFIED_CATEGORY = "__none__";

export function ProjectForm(props: ProjectFormProps) {
  const initial = props.mode === "edit" ? props.initialProject : null;

  const [title, setTitle] = useState(initial?.title ?? "");
  const [clientName, setClientName] = useState(initial?.client_name ?? "");
  const [rawIdea, setRawIdea] = useState(initial?.raw_idea ?? "");
  const [problemStatement, setProblemStatement] = useState(
    initial?.problem_statement ?? "",
  );
  const [targetUsers, setTargetUsers] = useState(initial?.target_users ?? "");
  const [objectives, setObjectives] = useState<string[]>(
    initial?.objectives ?? [],
  );
  const [constraints, setConstraints] = useState<string[]>(
    initial?.constraints ?? [],
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    initial?.currency ?? "USD",
  );
  const [budgetMinText, setBudgetMinText] = useState(
    initial?.budget_min !== null && initial?.budget_min !== undefined
      ? String(initial.budget_min)
      : "",
  );
  const [budgetMaxText, setBudgetMaxText] = useState(
    initial?.budget_max !== null && initial?.budget_max !== undefined
      ? String(initial.budget_max)
      : "",
  );
  const [timelineText, setTimelineText] = useState(
    initial?.target_timeline_weeks !== null &&
      initial?.target_timeline_weeks !== undefined
      ? String(initial.target_timeline_weeks)
      : "",
  );
  const [categoryHint, setCategoryHint] = useState<ProjectCategoryHint | "">(
    initial?.category_hint ?? "",
  );
  const [status, setStatus] = useState<ProjectStatus>(
    initial?.status ?? "draft",
  );

  const [submittingMode, setSubmittingMode] = useState<
    "draft" | "complete" | "update" | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const parseOptionalInt = (text: string): number | null => {
    const trimmed = text.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed)) {
      return Number.NaN;
    }
    return parsed;
  };

  const parsedBudgetMin = parseOptionalInt(budgetMinText);
  const parsedBudgetMax = parseOptionalInt(budgetMaxText);
  const parsedTimeline = parseOptionalInt(timelineText);

  const breakdown = useMemo(
    () =>
      computeIntakeBreakdown({
        title,
        raw_idea: rawIdea,
        problem_statement: problemStatement,
        target_users: targetUsers,
        objectives,
        constraints,
        budget_min: Number.isNaN(parsedBudgetMin) ? null : parsedBudgetMin,
        budget_max: Number.isNaN(parsedBudgetMax) ? null : parsedBudgetMax,
        target_timeline_weeks: Number.isNaN(parsedTimeline)
          ? null
          : parsedTimeline,
      }),
    [
      title,
      rawIdea,
      problemStatement,
      targetUsers,
      objectives,
      constraints,
      parsedBudgetMin,
      parsedBudgetMax,
      parsedTimeline,
    ],
  );

  const validateClient = (): boolean => {
    const errors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      errors.title = "Project title must be at least 3 characters.";
    } else if (trimmedTitle.length > 200) {
      errors.title = "Project title must be 200 characters or fewer.";
    }

    if (clientName.trim().length > 160) {
      errors.client_name = "Client name must be 160 characters or fewer.";
    }

    const trimmedIdea = rawIdea.trim();
    if (trimmedIdea.length < 10) {
      errors.raw_idea =
        "Please describe the raw idea or problem in at least 10 characters.";
    } else if (trimmedIdea.length > 15000) {
      errors.raw_idea = "Raw idea must be 15,000 characters or fewer.";
    }

    if (problemStatement.trim().length > 5000) {
      errors.problem_statement =
        "Problem statement must be 5,000 characters or fewer.";
    }

    if (targetUsers.trim().length > 2000) {
      errors.target_users = "Target users must be 2,000 characters or fewer.";
    }

    if (Number.isNaN(parsedBudgetMin)) {
      errors.budget_min = "Minimum budget must be a whole number.";
    } else if (
      parsedBudgetMin !== null &&
      (parsedBudgetMin < 0 || parsedBudgetMin > 100_000_000)
    ) {
      errors.budget_min = "Minimum budget must be between 0 and 100,000,000.";
    }

    if (Number.isNaN(parsedBudgetMax)) {
      errors.budget_max = "Maximum budget must be a whole number.";
    } else if (
      parsedBudgetMax !== null &&
      (parsedBudgetMax < 0 || parsedBudgetMax > 100_000_000)
    ) {
      errors.budget_max = "Maximum budget must be between 0 and 100,000,000.";
    }

    if (
      parsedBudgetMin !== null &&
      !Number.isNaN(parsedBudgetMin) &&
      parsedBudgetMax !== null &&
      !Number.isNaN(parsedBudgetMax) &&
      parsedBudgetMax < parsedBudgetMin
    ) {
      errors.budget_max =
        "Maximum budget must be greater than or equal to minimum budget.";
    }

    if (Number.isNaN(parsedTimeline)) {
      errors.target_timeline_weeks =
        "Expected timeline must be a whole number of weeks.";
    } else if (
      parsedTimeline !== null &&
      (parsedTimeline < 1 || parsedTimeline > 520)
    ) {
      errors.target_timeline_weeks =
        "Expected timeline must be between 1 and 520 weeks.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError("Please resolve the highlighted validation errors.");
      return false;
    }
    return true;
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!(field in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = (
    targetStatus: ProjectStatus,
  ): ProjectCreatePayload => ({
    title: title.trim(),
    client_name: clientName.trim() ? clientName.trim() : null,
    raw_idea: rawIdea.trim(),
    problem_statement: problemStatement.trim()
      ? problemStatement.trim()
      : null,
    target_users: targetUsers.trim() ? targetUsers.trim() : null,
    objectives,
    constraints,
    budget_min: Number.isNaN(parsedBudgetMin) ? null : parsedBudgetMin,
    budget_max: Number.isNaN(parsedBudgetMax) ? null : parsedBudgetMax,
    currency,
    target_timeline_weeks: Number.isNaN(parsedTimeline)
      ? null
      : parsedTimeline,
    category_hint: categoryHint || null,
    status: targetStatus,
  });

  const handleSubmit = async (
    action: "draft" | "complete" | "update",
    event?: FormEvent,
  ) => {
    event?.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (!validateClient()) {
      return;
    }

    setSubmittingMode(action);
    try {
      let saved: ProjectRead;
      if (props.mode === "create") {
        const nextStatus: ProjectStatus =
          action === "complete" ? "intake_complete" : "draft";
        const payload: ProjectCreatePayload = buildPayload(nextStatus);
        saved = await props.onCreate(payload);
        setSuccessMessage(`Project "${saved.title}" saved successfully.`);
      } else {
        const payload: ProjectUpdatePayload = buildPayload(status);
        saved = await props.onUpdate(props.initialProject.id, payload);
        setSuccessMessage(`Project "${saved.title}" updated successfully.`);
      }
      props.onSaved(saved, action);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details && err.details.length > 0) {
          const serverFieldErrors: Record<string, string> = {};
          for (const item of err.details) {
            const key = item.field.replace(/^body\./, "");
            if (!serverFieldErrors[key]) {
              serverFieldErrors[key] = item.message;
            }
          }
          setFieldErrors((prev) => ({ ...prev, ...serverFieldErrors }));
        }
        setFormError(err.message);
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while saving the project.",
        );
      }
    } finally {
      setSubmittingMode(null);
    }
  };

  const isBusy = submittingMode !== null;

  return (
    <div className="v2-rise space-y-6">
      {/* V0-style Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[26px] leading-tight font-bold tracking-tight text-foreground">
            {props.mode === "create" ? "New brief" : "Edit brief"}
          </h2>
          <p className="text-[13px] text-muted-foreground">
            {props.mode === "create"
              ? "Capture the client idea, goals, constraints, and budget bounds."
              : "Refine intake details and update readiness before quoting."}
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) =>
          void handleSubmit(
            props.mode === "create" ? "complete" : "update",
            event,
          )
        }
        className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
        noValidate
      >
        {/* Left column: Form sections */}
        <div className="min-w-0 space-y-5">
          {formError && (
            <Alert variant="destructive" className="v2-rise">
              <AlertTitle>Could not save project</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert variant="success" className="v2-rise">
              <AlertTitle>Saved</AlertTitle>
              <AlertDescription>{successMessage}</AlertDescription>
            </Alert>
          )}

          {/* Section 1: Core Idea */}
          <Card className="v2-card rounded-[16px]">
            <CardHeader>
              <CardTitle className="text-foreground">Core Project Idea</CardTitle>
              <CardDescription>
                Describe the software product, client stakeholder, and initial
                vision.
              </CardDescription>
            </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="project-title">
                  Project Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="project-title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearFieldError("title");
                  }}
                  placeholder="e.g., FieldOps Work Order & Dispatch Platform"
                  disabled={isBusy}
                  aria-invalid={Boolean(fieldErrors.title)}
                />
                {fieldErrors.title && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="client-name">Client / Organization Name</Label>
                <Input
                  id="client-name"
                  value={clientName}
                  onChange={(e) => {
                    setClientName(e.target.value);
                    clearFieldError("client_name");
                  }}
                  placeholder="e.g., Apex Facilities Group"
                  disabled={isBusy}
                />
                {fieldErrors.client_name && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.client_name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="project-category">Project Category</Label>
                <Select
                  value={categoryHint || UNSPECIFIED_CATEGORY}
                  onValueChange={(value) => {
                    setCategoryHint(
                      value === UNSPECIFIED_CATEGORY
                        ? ""
                        : (value as ProjectCategoryHint),
                    );
                  }}
                  disabled={isBusy}
                >
                  <SelectTrigger id="project-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSPECIFIED_CATEGORY}>
                      Unspecified (Classify later)
                    </SelectItem>
                    {CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="raw-idea">
                  Raw Idea / Problem Description{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {rawIdea.trim().length} chars
                </span>
              </div>
              <Textarea
                id="raw-idea"
                rows={5}
                value={rawIdea}
                onChange={(e) => {
                  setRawIdea(e.target.value);
                  clearFieldError("raw_idea");
                }}
                placeholder="Describe what you want to build, key workflows, pain points, and any context from stakeholder conversations..."
                disabled={isBusy}
                aria-invalid={Boolean(fieldErrors.raw_idea)}
              />
              {fieldErrors.raw_idea && (
                <p className="text-xs text-destructive">
                  {fieldErrors.raw_idea}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Problem & Users */}
        <Card className="v2-card rounded-[16px]">
          <CardHeader>
            <CardTitle>Problem Framing & Audience</CardTitle>
            <CardDescription>
              Clarify the core pain point and primary user personas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="problem-statement">Problem Statement</Label>
              <Textarea
                id="problem-statement"
                rows={3}
                value={problemStatement}
                onChange={(e) => {
                  setProblemStatement(e.target.value);
                  clearFieldError("problem_statement");
                }}
                placeholder="What manual bottleneck, cost, or user friction does this software solve?"
                disabled={isBusy}
              />
              {fieldErrors.problem_statement && (
                <p className="text-xs text-destructive">
                  {fieldErrors.problem_statement}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="target-users">Target Users</Label>
              <Textarea
                id="target-users"
                rows={2}
                value={targetUsers}
                onChange={(e) => {
                  setTargetUsers(e.target.value);
                  clearFieldError("target_users");
                }}
                placeholder="e.g., Dispatch coordinators, field technicians on mobile, and operations managers"
                disabled={isBusy}
              />
              {fieldErrors.target_users && (
                <p className="text-xs text-destructive">
                  {fieldErrors.target_users}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Section 3: Objectives & Constraints */}
        <Card className="v2-card rounded-[16px]">
          <CardHeader>
            <CardTitle>Objectives & Constraints</CardTitle>
            <CardDescription>
              Capture measurable outcomes and non-negotiable technical or
              operational boundaries.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <StringListEditor
              id="objectives-input"
              label="Objectives"
              placeholder="e.g., Reduce dispatch scheduling time by 40%"
              helperText="Press Enter or click Add after each objective."
              items={objectives}
              onChange={setObjectives}
              disabled={isBusy}
            />

            <StringListEditor
              id="constraints-input"
              label="Constraints"
              placeholder="e.g., Must support offline mobile usage and SSO login"
              helperText="Include compliance, platform, or integration constraints."
              items={constraints}
              onChange={setConstraints}
              disabled={isBusy}
            />
          </CardContent>
        </Card>

        {/* Section 4: Budget & Timeline */}
        <Card className="v2-card rounded-[16px]">
          <CardHeader>
            <CardTitle>Budget & Expected Timeline</CardTitle>
            <CardDescription>
              Define financial bounds and delivery expectations for planning.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="currency-select">Currency</Label>
                <Select
                  value={currency}
                  onValueChange={(value) => setCurrency(value as CurrencyCode)}
                  disabled={isBusy}
                >
                  <SelectTrigger id="currency-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_OPTIONS.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="budget-min">Minimum Budget</Label>
                <Input
                  id="budget-min"
                  type="number"
                  min={0}
                  step={100}
                  value={budgetMinText}
                  onChange={(e) => {
                    setBudgetMinText(e.target.value);
                    clearFieldError("budget_min");
                    clearFieldError("budget_max");
                  }}
                  placeholder="e.g., 15000"
                  disabled={isBusy}
                />
                {fieldErrors.budget_min && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.budget_min}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="budget-max">Maximum Budget</Label>
                <Input
                  id="budget-max"
                  type="number"
                  min={0}
                  step={100}
                  value={budgetMaxText}
                  onChange={(e) => {
                    setBudgetMaxText(e.target.value);
                    clearFieldError("budget_max");
                  }}
                  placeholder="e.g., 40000"
                  disabled={isBusy}
                />
                {fieldErrors.budget_max && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.budget_max}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="timeline-weeks">Expected Timeline (Weeks)</Label>
                <Input
                  id="timeline-weeks"
                  type="number"
                  min={1}
                  max={520}
                  value={timelineText}
                  onChange={(e) => {
                    setTimelineText(e.target.value);
                    clearFieldError("target_timeline_weeks");
                  }}
                  placeholder="e.g., 12"
                  disabled={isBusy}
                />
                {fieldErrors.target_timeline_weeks && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.target_timeline_weeks}
                  </p>
                )}
              </div>
            </div>

            {props.mode === "edit" && (
              <div className="max-w-xs space-y-2 pt-2">
                <Label htmlFor="project-status">Project Status</Label>
                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as ProjectStatus)}
                  disabled={isBusy}
                >
                  <SelectTrigger id="project-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="intake_complete">
                      Intake Complete
                    </SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right column: Intake Completeness & Actions */}
      <div className="space-y-6">
        <Card className="v2-card rounded-[16px] xl:sticky xl:top-20">
          <CardHeader>
            <div className="flex items-center gap-3.5">
              <ReadinessRing value={breakdown.score} size="sm" />
              <div className="min-w-0">
                <CardTitle className="text-foreground">
                  {breakdown.score >= 80
                    ? "Ready to quote"
                    : breakdown.score >= 40
                      ? "Needs details"
                      : "Just getting started"}
                </CardTitle>
                <CardDescription>
                  Live intake completeness ({breakdown.score}%)
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <Progress
              value={breakdown.score}
              ariaLabel="Intake completeness score"
            />

            <ul className="space-y-2">
              {breakdown.items.map((item) => (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2">
                    {item.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-border" />
                    )}
                    <span
                      className={
                        item.completed ? "font-medium text-foreground" : "text-muted-foreground"
                      }
                    >
                      {item.label}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
                    {item.points}/{item.maxPoints}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 border-t border-border pt-4">
              {props.mode === "create" ? (
                <>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isBusy}
                  >
                    {submittingMode === "complete" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    {submittingMode === "complete"
                      ? "Saving Project..."
                      : "Save & Complete Intake"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    disabled={isBusy}
                    onClick={() => void handleSubmit("draft")}
                  >
                    {submittingMode === "draft" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    {submittingMode === "draft"
                      ? "Saving Draft..."
                      : "Save as Draft"}
                  </Button>
                </>
              ) : (
                <Button
                  type="submit"
                  className="w-full"
                  disabled={isBusy}
                >
                  {submittingMode === "update" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {submittingMode === "update"
                    ? "Saving Changes..."
                    : "Save Changes"}
                </Button>
              )}

              {props.onCancel && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  disabled={isBusy}
                  onClick={props.onCancel}
                >
                  Cancel
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
    </div>
  );
}
