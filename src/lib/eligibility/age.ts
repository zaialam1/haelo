export const MIN_HALO_AGE = 13;
export const ADULT_AGE = 18;

export type AgeBand = "under_13" | "13_17" | "18_plus";

export type EligibilityStatus =
  | "unverified"
  | "blocked_under_13"
  | "awaiting_parent"
  | "parent_approved"
  | "cleared_18_plus";

export function isPracticeEligibleStatus(
  status: string | null | undefined,
): boolean {
  return status === "parent_approved" || status === "cleared_18_plus";
}

/**
 * Neutral age band from birth month and year. Day of birth is not collected.
 * Age is counted from the first of the birth month.
 */
export function ageBandFromBirth(
  birthYear: number,
  birthMonth: number,
  now = new Date(),
): AgeBand | null {
  if (
    !Number.isInteger(birthYear) ||
    !Number.isInteger(birthMonth) ||
    birthMonth < 1 ||
    birthMonth > 12
  ) {
    return null;
  }
  if (birthYear < 1900 || birthYear > now.getFullYear()) return null;

  let age = now.getFullYear() - birthYear;
  if (now.getMonth() + 1 < birthMonth) age -= 1;
  if (age < MIN_HALO_AGE) return "under_13";
  if (age < ADULT_AGE) return "13_17";
  return "18_plus";
}

export function statusFromAgeBand(band: AgeBand): EligibilityStatus {
  if (band === "under_13") return "blocked_under_13";
  if (band === "13_17") return "awaiting_parent";
  return "cleared_18_plus";
}

export const BIRTH_MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
] as const;
