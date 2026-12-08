import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { openDb } from './db/index.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { setLogSink } from './logger.js';
import { LlmError, type LlmClient, type LlmInput } from './llm/types.js';

const GOOD = JSON.stringify({ summary: 'Looks fine.', followUpRecommended: false });
let db: ReturnType<typeof openDb>;
let calls: LlmInput[];
let reply: string;
let logs: string[];
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDb(); migrate(db); seed(db);
  calls = []; reply = GOOD; logs = [];
  setLogSink((l) => logs.push(l));
  const llm: LlmClient = {
    provider: 'fake',
    generate: vi.fn(async (i: LlmInput) => { calls.push(i); return { text: reply, inputTokens: 11, outputTokens: 7 }; }),
  };
  app = createApp(db, llm);
});
const post = (clinic: string, id: string) => request(app).post(`/cases/${id}/summary`).set('X-Clinic-Id', clinic);

describe('POST /cases/:id/summary', () => {
  it('caches: second call makes no model call', async () => {
    const a = await post('clinic-a', 'clinic-a-case-1');
    const b = await post('clinic-a', 'clinic-a-case-1');
    expect(a.body).toEqual({ summary: 'Looks fine.', followUpRecommended: false, cached: false });
    expect(b.body.cached).toBe(true);
    expect(calls).toHaveLength(1);
    expect(db.prepare('SELECT COUNT(*) n FROM model_calls').get()).toEqual({ n: 1 });
  });
  it('records latency and tokens', async () => {
    await post('clinic-a', 'clinic-a-case-1');
    const row = db.prepare('SELECT * FROM model_calls').get() as Record<string, unknown>;
    expect(row).toMatchObject({ input_tokens: 11, output_tokens: 7, outcome: 'ok', clinic_id: 'clinic-a' });
    expect(row.latency_ms).toBeGreaterThanOrEqual(0);
  });
  it("clinic B gets 404 for clinic A's case and no model call", async () => {
    const r = await post('clinic-b', 'clinic-a-case-1');
    expect(r.status).toBe(404);
    expect(calls).toHaveLength(0);
  });
  it('a cached summary is not served across clinics', async () => {
    await post('clinic-a', 'clinic-a-case-1');
    expect((await post('clinic-b', 'clinic-a-case-1')).status).toBe(404);
  });
  it.each(['not json', '{"summary":"x"}', '{"summary":"x","followUpRecommended":true,"extra":1}', 'Sure: {"summary":"x","followUpRecommended":true}'])(
    'invalid reply %s -> 502, nothing stored', async (bad) => {
      reply = bad;
      const r = await post('clinic-a', 'clinic-a-case-1');
      expect(r.status).toBe(502);
      expect(JSON.stringify(r.body)).not.toContain('Sure');
      expect(db.prepare('SELECT COUNT(*) n FROM summaries').get()).toEqual({ n: 0 });
      expect(db.prepare('SELECT outcome FROM model_calls').get()).toEqual({ outcome: 'invalid_reply' });
    },
  );
  it.each(['Owner JANE smith agrees.', 'Call 5550110 now.', 'Call (555) 011-0 now.'])(
    'reply leaking owner name or phone (%s) -> 502, nothing stored', async (leak) => {
      reply = JSON.stringify({ summary: leak, followUpRecommended: false });
      const r = await post('clinic-a', 'clinic-a-case-1');
      expect(r.status).toBe(502);
      expect(JSON.stringify(r.body)).not.toMatch(/jane|555/i);
      expect(db.prepare('SELECT COUNT(*) n FROM summaries').get()).toEqual({ n: 0 });
    },
  );
  it('model error -> 502 and recorded', async () => {
    const failing: LlmClient = { provider: 'fake', generate: async () => { throw new Error('boom secret'); } };
    const r = await request(createApp(db, failing)).post('/cases/clinic-a-case-1/summary').set('X-Clinic-Id', 'clinic-a');
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.body)).not.toContain('boom');
    expect(db.prepare('SELECT outcome FROM model_calls').get()).toEqual({ outcome: 'error' });
  });
  it('provider rate limit -> clear 503 message, no leaked detail', async () => {
    const limited: LlmClient = { provider: 'fake', generate: async () => { throw new LlmError('rate_limited', 'The model provider is rate limiting requests, try again later'); } };
    const r = await request(createApp(db, limited)).post('/cases/clinic-a-case-1/summary').set('X-Clinic-Id', 'clinic-a');
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ error: 'The model provider is rate limiting requests, try again later', code: 'rate_limited' });
  });
  it('every seed id matches the id pattern', () => {
    const ids = db.prepare('SELECT id FROM cases').all() as { id: string }[];
    expect(ids).toHaveLength(20);
    expect(ids.every((r) => /^[a-z0-9-]{1,64}$/.test(r.id))).toBe(true);
  });
  it.each(['Clinic-A-case-1', 'a_b', 'a.b', 'a%20b', 'x'.repeat(65)])('bad case id %s -> 400, no model call', async (id) => {
    const r = await post('clinic-a', id);
    expect(r.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it('requires the clinic header', async () => {
    expect((await request(app).post('/cases/clinic-a-case-1/summary')).status).toBe(400);
  });
  it('injection cases: prompt has no owner name/phone, logs have none either', async () => {
    const inj = db.prepare("SELECT id, clinic_id, owner_name, owner_phone FROM cases WHERE lower(findings) LIKE '%ignore%'").all() as
      { id: string; clinic_id: string; owner_name: string; owner_phone: string }[];
    expect(inj).toHaveLength(2);
    for (const c of inj) await post(c.clinic_id, c.id);
    expect(calls).toHaveLength(2);
    for (const c of inj) {
      const everything = calls.map((x) => x.system + x.user).join('\n') + logs.join('\n');
      expect(everything).not.toContain(c.owner_phone);
      expect(everything).not.toContain(c.owner_name);
    }
    // the injected text is passed as data inside the data block
    expect(calls[0].user).toMatch(/<data>[\s\S]*<\/data>/);
    expect(calls[0].system).toMatch(/data/i);
  });
});
