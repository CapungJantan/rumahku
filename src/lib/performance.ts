export const appQueryPolicy = {
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000, 
  refetchInterval: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
} as const;

export const TRANSACTION_PAGE_SIZE = 20;
