import Anthropic from '@anthropic-ai/sdk';
import type { LlmClient, LlmInput, LlmOutput } from './types.js';

export class AnthropicClient implements LlmClient {
  readonly provider = 'anthropic';
  private client: Anthropic;
  constructor(apiKey: string, private model = 'claude-haiku-5-5') {
    this.client = new Anthropic({ apiKey });
  }
  async generate({ system, user }: LlmInput): Promise<LlmOutput> {
    const r = await this.client.messages.create({
      model: this.model,
      max_tokens: 500,
      system,
      messages: [{ role: 'user', content: user }],
    });
    const text = r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return { text, inputTokens: r.usage.input_tokens, outputTokens: r.usage.output_tokens };
  }
}
