import OpenAI from 'openai';
import { LlmError, type LlmClient, type LlmInput, type LlmOutput } from './types.js';

export class OpenAIClient implements LlmClient {
  readonly provider = 'openai';
  private client: OpenAI;
  constructor(apiKey: string, private model = 'gpt-4o-mini') {
    this.client = new OpenAI({ apiKey });
  }

  async generate({ system, user }: LlmInput): Promise<LlmOutput> {
    try {
      const r = await this.client.chat.completions.create({
        model: this.model,
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      });
      return {
        text: r.choices[0]?.message?.content ?? '',
        inputTokens: r.usage?.prompt_tokens ?? 0,
        outputTokens: r.usage?.completion_tokens ?? 0,
      };
    } catch (e) {
      throw toLlmError(e);
    }
  }
}

/** Map any SDK error to a fixed, safe message. The original error (which may echo request data) is dropped. */
export function toLlmError(e: unknown): LlmError {
  const status = (e as { status?: number })?.status;
  const code = (e as { code?: string })?.code;
  if (code === 'insufficient_quota') return new LlmError('quota_exceeded', 'The model provider quota is exhausted');
  if (status === 429) return new LlmError('rate_limited', 'The model provider is rate limiting requests, try again later');
  return new LlmError('unavailable', 'The model provider is unavailable');
}
