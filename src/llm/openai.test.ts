import { describe, it, expect, vi, beforeEach } from 'vitest';

const create = vi.fn();
vi.mock('openai', () => ({
  default: class { chat = { completions: { create } }; },
}));
import { OpenAIClient, toLlmError } from './openai.js';
import { createLlmFromEnv } from './index.js';
import { StubClient } from './stub.js';

beforeEach(() => { create.mockReset(); });

describe('OpenAIClient', () => {
  it('requests JSON with low temperature and maps usage', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: '{"a":1}' } }], usage: { prompt_tokens: 12, completion_tokens: 5 } });
    const out = await new OpenAIClient('k', 'm').generate({ system: 'S', user: 'U' });
    expect(out).toEqual({ text: '{"a":1}', inputTokens: 12, outputTokens: 5 });
    const arg = create.mock.calls[0][0];
    expect(arg.response_format).toEqual({ type: 'json_object' });
    expect(arg.temperature).toBeLessThanOrEqual(0.3);
    expect(arg.model).toBe('m');
    expect(arg.messages).toEqual([{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }]);
  });
  it('maps provider errors to safe messages without leaking the original', async () => {
    create.mockImplementation(async () => { throw Object.assign(new Error('secret sk-123 Jane Smith'), { status: 429 }); });
    const p = new OpenAIClient('k').generate({ system: 'S', user: 'U' });
    await expect(p).rejects.toMatchObject({ code: 'rate_limited' });
    await expect(p).rejects.not.toThrow(/sk-123|Jane/);
  });
  it('detects quota exhaustion and other failures', () => {
    expect(toLlmError({ status: 429, code: 'insufficient_quota' }).code).toBe('quota_exceeded');
    expect(toLlmError(new Error('x')).code).toBe('unavailable');
  });
});

describe('createLlmFromEnv', () => {
  it('uses openai when key set, stub otherwise', () => {
    expect(createLlmFromEnv({ OPENAI_API_KEY: 'k' }).provider).toBe('openai');
    expect(createLlmFromEnv({})).toBeInstanceOf(StubClient);
    expect(createLlmFromEnv({ OPENAI_API_KEY: '' })).toBeInstanceOf(StubClient);
  });
});
