export interface LogFields {
  caseId?: string; clinicId?: string; latencyMs?: number;
  inputTokens?: number; outputTokens?: number; outcome?: string; cached?: boolean;
}
const ALLOWED: (keyof LogFields)[] = ['caseId', 'clinicId', 'latencyMs', 'inputTokens', 'outputTokens', 'outcome', 'cached'];

export type Sink = (line: string) => void;
let sink: Sink = (l) => console.log(l);
export const setLogSink = (s: Sink) => { sink = s; };

/** Only allow-listed fields are written; anything else is dropped. */
export function log(event: string, fields: LogFields): void {
  const safe: Record<string, unknown> = { event };
  for (const k of ALLOWED) if (fields[k] !== undefined) safe[k] = fields[k];
  sink(JSON.stringify(safe));
}
