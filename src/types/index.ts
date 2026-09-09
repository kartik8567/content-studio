// Pagination + query-result types consumed by use-api.ts. Subset of the
// production src/types/shared/api.types.ts, re-exported through the same
// "@/types" barrel path so use-api.ts is copy-identical.
import { UseQueryResult } from "@tanstack/react-query";

export interface PaginationInfo {
  prev: {
    page: number;
    active: boolean;
  };
  next: {
    page: number;
    active: boolean;
  };
  first: {
    page: number;
    active: boolean;
  };
  last: {
    page: number;
    active: boolean;
  };
  rel: unknown[];
  pages: unknown[];
  currentPage: number;
  pageCount: number;
}

/**
 * Response with pagination wrapper
 * Used when API returns: { data: T[], pagination: PaginationInfo }
 * (Organization endpoints)
 */
export interface PaginatedResponseWrapper<T> {
  data: T[];
  pagination: PaginationInfo;
}

/**
 * the platform backend pagination shape (from helpers.paginatedResponse()).
 * Used by all /v3/platform/* endpoints.
 */
export interface BackendPaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
}

export interface PaginatedQueryResult<T>
  extends Omit<UseQueryResult<T[], Error>, "data"> {
  data: T[] | undefined;
  pagination: PaginationInfo | undefined;
}

export interface SingleQueryResult<T>
  extends Omit<UseQueryResult<T, Error>, "data"> {
  data: T | undefined;
  pagination: undefined;
}
