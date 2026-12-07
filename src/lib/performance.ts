/** On-demand reads: writes invalidate caches; mounting a stale view refreshes it. */
export const appQueryPolicy = {
  staleTime: 60_000,
  gcTime: 120_000,
  refetchInterval: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
} as const;

export const TRANSACTION_PAGE_SIZE = 20;