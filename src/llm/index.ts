import { OpenAIClient } from './openai.js';
import { StubClient } from './stub.js';
import type { LlmClient } from './types.js';

export function createLlmFromEnv(env: NodeJS.ProcessEnv = process.env): LlmClient {
  return env.OPENAI_API_KEY ? new OpenAIClient(env.OPENAI_API_KEY, env.OPENAI_MODEL || undefined) : new StubClient();
}
