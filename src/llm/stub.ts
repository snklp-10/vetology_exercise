import type { LlmClient, LlmOutput } from './types.js';

export class StubClient implements LlmClient {
  readonly provider = 'stub';
  async generate(): Promise<LlmOutput> {
    return {
      text: JSON.stringify({
        summary: 'The imaging shows findings that your vet will explain in more detail.',
        followUpRecommended: true,
      }),
      inputTokens: 0,
      outputTokens: 0,
    };
  }
}
