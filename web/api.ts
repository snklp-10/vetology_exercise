export interface CaseItem {
  id: string; species: string; patientName: string; findings: string;
  status: 'draft' | 'final'; createdAt: string;
}
export interface CaseList { items: CaseItem[]; page: number; pageSize: number; total: number }
export interface Summary { summary: string; followUpRecommended: boolean; cached: boolean }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const MESSAGES: Record<number, string> = {
  400: 'The request was not valid.',
  404: 'That case was not found.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our side. Please try again.',
  502: 'The summary service returned an unusable answer. Please try again.',
};
const GENERIC = 'Something went wrong. Please try again.';
const NETWORK = 'Could not reach the server. Check your connection and try again.';

/** Fixed text chosen by status code. Server text and exception text are never shown. */
export const messageForStatus = (status: number) => (status === 0 ? NETWORK : MESSAGES[status] ?? GENERIC);
export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : GENERIC);

/** Every request carries X-Clinic-Id. Throws ApiError on any non-2xx response. */
async function request<T>(clinicId: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...init.headers, 'X-Clinic-Id': clinicId } });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new ApiError(0, messageForStatus(0));
  }
  if (!res.ok) throw new ApiError(res.status, messageForStatus(res.status));
  return (await res.json()) as T;
}

export function fetchCases(clinicId: string, opts: { status: string; page: number }, signal?: AbortSignal) {
  const q = new URLSearchParams({ page: String(opts.page) });
  if (opts.status) q.set('status', opts.status);
  return request<CaseList>(clinicId, `/cases?${q}`, { signal });
}

export function generateSummary(clinicId: string, caseId: string) {
  return request<Summary>(clinicId, `/cases/${encodeURIComponent(caseId)}/summary`, { method: 'POST' });
}
