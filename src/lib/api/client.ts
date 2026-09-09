// Mock API layer — the sandbox has NO backend. Same shapes as production
// (ApiResult<T>, isError) so components and hooks are copy-identical; only
// the transport is replaced by fixtures behind a small delay.

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type ApiResult<T> = T | { error: ApiError | Error };

export function isError<T>(result: ApiResult<T>): result is { error: ApiError | Error } {
  return typeof result === "object" && result !== null && "error" in (result as object);
}

/** Simulated network latency so loading states are visible. */
export function delay(ms = 300): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
