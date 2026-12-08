import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { openDb } from './db/index.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { setLogSink } from './logger.js';
import { StubClient } from './llm/stub.js';

describe('final error handler', () => {
  it('unexpected error -> fixed 500, no stack, no owner data in body or logs', async () => {
    const db = openDb(); migrate(db); seed(db);
    const logs: string[] = [];
    setLogSink((l) => logs.push(l));
    const owner = (db.prepare('SELECT owner_name n FROM cases LIMIT 1').get() as { n: string }).n;
    const app = createApp(new Proxy(db, {
      get: (t, k) => (k === 'prepare' ? () => { throw new Error(`failed for ${owner} at /secret/path`); } : Reflect.get(t, k)),
    }), new StubClient());
    const r = await request(app).get('/cases').set('X-Clinic-Id', 'clinic-a');
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ error: 'Internal server error' });
    expect(r.text).not.toMatch(/at |stack|secret|Error:/);
    expect(logs.join('\n') + r.text).not.toContain(owner);
  });
  it('malformed JSON -> fixed 400 body', async () => {
    const db = openDb(); migrate(db);
    const r = await request(createApp(db, new StubClient())).post('/cases/x/summary')
      .set('X-Clinic-Id', 'clinic-a').set('Content-Type', 'application/json').send('{"bad"');
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: 'Bad request' });
  });
});
