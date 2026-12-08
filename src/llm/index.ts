import { AnthropicClient } from './anthropic.js';
import { StubClient } from './stub.js';
import type { LlmClient } from './types.js';

export function createLlmFromEnv(env: NodeJS.ProcessEnv = process.env): LlmClient {
  return env.ANTHROPIC_API_KEY ? new AnthropicClient(env.ANTHROPIC_API_KEY) : new StubClient();
}
