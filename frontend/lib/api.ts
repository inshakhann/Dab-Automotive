export type ApiRow = Record<string, unknown>;

export class ApiError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(
  path: string,
  method = "GET",
  body?: ApiRow | FormData,
): Promise<ApiRow> {
  const multi = body instanceof FormData;
  const response = await fetch("/api/" + path.replace(/^\/+/, ""), {
    method,
    cache: "no-store",
    headers: {
      "x-dab": "1",
      ...(!multi && body ? { "Content-Type": "application/json" } : {}),
    },
    body: multi ? body : body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json || json.success === false) {
    const validation = json?.errors?.map?.(
      (item: ApiRow) => item.msg || item.message,
    ).filter(Boolean).join(" · ");
    const message =
      (response.status === 403 && !json?.code ? "Access denied. " : "") +
      (validation ||
        (json?.message === "Internal server error"
          ? "Something went wrong on our side. Please try again in a moment."
          : json?.message) ||
        `Request failed (${response.status}).`);
    throw new ApiError(message, response.status, json?.code);
  }
  return json;
}
