export interface LlmInput { system: string; user: string }
export interface LlmOutput { text: string; inputTokens: number; outputTokens: number }
export interface LlmClient {
  readonly provider: string;
  generate(input: LlmInput): Promise<LlmOutput>;
}
