import type {
  CurrencyCode,
  ProjectCategoryHint,
  ProjectStage,
  ProjectStatus,
} from "@/types/project";

export const CATEGORY_OPTIONS: Array<{
  value: ProjectCategoryHint;
  label: string;
  description: string;
}> = [
  {
    value: "academic",
    label: "Academic",
    description: "Research prototype, thesis, or university capstone project",
  },
  {
    value: "startup",
    label: "Startup",
    description: "Rapid MVP validation, early product launch, lean iteration",
  },
  {
    value: "small_business",
    label: "Small Business",
    description: "Operational efficiency, client portals, workflow automation",
  },
  {
    value: "enterprise",
    label: "Enterprise",
    description: "Scalable governance, integrations, multi-team compliance",
  },
];

export const CURRENCY_OPTIONS: CurrencyCode[] = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
];

export const STATUS_META: Record<
  ProjectStatus,
  { label: string; variant: "warning" | "success" | "secondary" }
> = {
  draft: { label: "Draft", variant: "warning" },
  intake_complete: { label: "Intake Complete", variant: "success" },
  archived: { label: "Archived", variant: "secondary" },
};

export const STAGE_META: Record<ProjectStage, { label: string; order: number }> =
  {
    intake: { label: "Project Intake", order: 1 },
    documents: { label: "Document Ingestion", order: 2 },
    extraction: { label: "Requirement Extraction", order: 3 },
    clarification: { label: "Clarification", order: 4 },
    scope: { label: "Scope Builder", order: 5 },
    estimation: { label: "Cost & Timeline", order: 6 },
    brief: { label: "Final Brief", order: 7 },
  };

export function getCategoryLabel(category: ProjectCategoryHint | null): string {
  if (!category) {
    return "Unspecified";
  }
  const found = CATEGORY_OPTIONS.find((item) => item.value === category);
  return found ? found.label : category;
}

export interface IntakeChecklistItem {
  key: string;
  label: string;
  points: number;
  maxPoints: number;
  completed: boolean;
}

export interface IntakeScoreBreakdown {
  score: number;
  items: IntakeChecklistItem[];
}

export function computeIntakeBreakdown(input: {
  title: string;
  raw_idea: string;
  problem_statement?: string | null;
  target_users?: string | null;
  objectives: string[];
  constraints: string[];
  budget_min?: number | null;
  budget_max?: number | null;
  target_timeline_weeks?: number | null;
}): IntakeScoreBreakdown {
  const titleLen = input.title.trim().length;
  const ideaLen = input.raw_idea.trim().length;
  const problemLen = input.problem_statement?.trim().length ?? 0;
  const usersLen = input.target_users?.trim().length ?? 0;
  const hasObjectives = input.objectives.length >= 1;
  const hasConstraints = input.constraints.length >= 1;
  const hasBudget =
    input.budget_min !== null && input.budget_min !== undefined
      ? true
      : input.budget_max !== null && input.budget_max !== undefined;
  const hasTimeline =
    input.target_timeline_weeks !== null &&
    input.target_timeline_weeks !== undefined;

  let ideaPoints = 0;
  if (ideaLen >= 120) {
    ideaPoints = 25;
  } else if (ideaLen >= 40) {
    ideaPoints = 18;
  } else if (ideaLen >= 10) {
    ideaPoints = 10;
  }

  const items: IntakeChecklistItem[] = [
    {
      key: "title",
      label: "Project title (3+ chars)",
      points: titleLen >= 3 ? 15 : 0,
      maxPoints: 15,
      completed: titleLen >= 3,
    },
    {
      key: "raw_idea",
      label: "Idea narrative (120+ chars for full score)",
      points: ideaPoints,
      maxPoints: 25,
      completed: ideaLen >= 120,
    },
    {
      key: "problem_statement",
      label: "Problem statement (10+ chars)",
      points: problemLen >= 10 ? 15 : 0,
      maxPoints: 15,
      completed: problemLen >= 10,
    },
    {
      key: "target_users",
      label: "Target users (5+ chars)",
      points: usersLen >= 5 ? 15 : 0,
      maxPoints: 15,
      completed: usersLen >= 5,
    },
    {
      key: "objectives",
      label: "At least 1 objective",
      points: hasObjectives ? 10 : 0,
      maxPoints: 10,
      completed: hasObjectives,
    },
    {
      key: "constraints",
      label: "At least 1 constraint",
      points: hasConstraints ? 10 : 0,
      maxPoints: 10,
      completed: hasConstraints,
    },
    {
      key: "budget",
      label: "Budget range",
      points: hasBudget ? 5 : 0,
      maxPoints: 5,
      completed: hasBudget,
    },
    {
      key: "timeline",
      label: "Expected timeline",
      points: hasTimeline ? 5 : 0,
      maxPoints: 5,
      completed: hasTimeline,
    },
  ];

  const score = Math.min(
    items.reduce((sum, item) => sum + item.points, 0),
    100,
  );
  return { score, items };
}
