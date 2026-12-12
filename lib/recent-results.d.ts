export declare const RECENT_RESULTS_SLOT: string;
export declare const RECENT_RESULTS_FALLBACK: string;
export declare function countedOn(countedAt: string | null | undefined): string;
export declare function recentResultsSentence(
  results: number | null | undefined,
  days?: number | null,
  countedAt?: string | null,
): string;
export declare function recentResultsMeta(
  results: number | null | undefined,
  days?: number | null,
  countedAt?: string | null,
): string;
export declare function resolveRecentResultsSlot(
  html: string,
  results: number | null | undefined,
  days?: number | null,
  countedAt?: string | null,
): string;
