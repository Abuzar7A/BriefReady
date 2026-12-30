import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatCurrencyRange(
  min: number | null,
  max: number | null,
  currency: string,
): string {
  if (min === null && max === null) {
    return "Not specified";
  }
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: 0,
  });
  if (min !== null && max !== null) {
    if (min === max) {
      return formatter.format(min);
    }
    return `${formatter.format(min)} – ${formatter.format(max)}`;
  }
  if (min !== null) {
    return `From ${formatter.format(min)}`;
  }
  return `Up to ${formatter.format(max as number)}`;
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
