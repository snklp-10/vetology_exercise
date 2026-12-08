export interface LlmInput { system: string; user: string }
export interface LlmOutput { text: string; inputTokens: number; outputTokens: number }
export interface LlmClient {
  readonly provider: string;
  generate(input: LlmInput): Promise<LlmOutput>;
}

/** A provider failure with a message that is safe to show to the caller. */
export class LlmError extends Error {
  constructor(public readonly code: 'rate_limited' | 'quota_exceeded' | 'unavailable', message: string) {
    super(message);
  }
}
