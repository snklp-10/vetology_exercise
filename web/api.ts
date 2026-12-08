export interface CaseItem {
  id: string; species: string; patientName: string; findings: string;
  status: 'draft' | 'final'; createdAt: string;
}
export interface CaseList { items: CaseItem[]; page: number; pageSize: number; total: number }
export interface Summary { summary: string; followUpRecommended: boolean; cached: boolean }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Every request carries X-Clinic-Id. Throws ApiError on any non-2xx response. */
async function request<T>(clinicId: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { ...init, headers: { ...init.headers, 'X-Clinic-Id': clinicId } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

export function fetchCases(clinicId: string, opts: { status: string; page: number }, signal?: AbortSignal) {
  const q = new URLSearchParams({ page: String(opts.page) });
  if (opts.status) q.set('status', opts.status);
  return request<CaseList>(clinicId, `/cases?${q}`, { signal });
}

export function generateSummary(clinicId: string, caseId: string) {
  return request<Summary>(clinicId, `/cases/${encodeURIComponent(caseId)}/summary`, { method: 'POST' });
}
