export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

export function apiErrorCode(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const code = (data as { error_code?: unknown }).error_code;
  return typeof code === "string" && code.trim() ? code.trim() : null;
}

export function isApiErrorCode(err: unknown, code: string): boolean {
  return err instanceof ApiRequestError && err.code === code;
}
