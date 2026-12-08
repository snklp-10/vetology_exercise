import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { openDb } from './db/index.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { StubClient } from './llm/stub.js';

let app: ReturnType<typeof createApp>;
beforeEach(() => {
  const db = openDb();
  migrate(db);
  seed(db);
  app = createApp(db, new StubClient());
});

describe('clinic header', () => {
  it.each([[undefined], [''], ['Clinic A'], ['a'.repeat(65)], ["x'; DROP TABLE cases;--"]])(
    'rejects %s with 400', async (h) => {
      const req = request(app).get('/cases');
      if (h !== undefined) req.set('X-Clinic-Id', h);
      expect((await req).status).toBe(400);
    },
  );
});

describe('clinic separation on list', () => {
  it('clinic A only sees clinic A rows, B only B', async () => {
    for (const c of ['clinic-a', 'clinic-b']) {
      const r = await request(app).get('/cases').set('X-Clinic-Id', c);
      expect(r.status).toBe(200);
      expect(r.body.total).toBe(10);
      expect(r.body.items.every((i: { clinicId: string }) => i.clinicId === c)).toBe(true);
    }
  });
  it('unknown clinic sees nothing', async () => {
    const r = await request(app).get('/cases').set('X-Clinic-Id', 'clinic-z');
    expect(r.body.total).toBe(0);
  });
  it('never returns owner fields', async () => {
    const r = await request(app).get('/cases').set('X-Clinic-Id', 'clinic-a');
    for (const item of r.body.items) {
      expect(Object.keys(item)).not.toEqual(expect.arrayContaining(['ownerName']));
      expect(item).not.toHaveProperty('ownerName');
      expect(item).not.toHaveProperty('ownerPhone');
    }
    expect(JSON.stringify(r.body)).not.toMatch(/555-01|Jane Smith/);
  });
});

describe('list filters and paging', () => {
  it('filters by status', async () => {
    const r = await request(app).get('/cases?status=draft').set('X-Clinic-Id', 'clinic-a');
    expect(r.body.items.length).toBeGreaterThan(0);
    expect(r.body.items.every((i: { status: string }) => i.status === 'draft')).toBe(true);
  });
  it('rejects bad status and page', async () => {
    for (const q of ['status=x', 'page=0', 'page=abc', 'page=-1']) {
      expect((await request(app).get(`/cases?${q}`).set('X-Clinic-Id', 'clinic-a')).status).toBe(400);
    }
  });
  it('page must be a safe integer from 1 to 10000', async () => {
    for (const q of ['page=10001', 'page=99999999999999999999', 'page=9007199254740993']) {
      expect((await request(app).get(`/cases?${q}`).set('X-Clinic-Id', 'clinic-a')).status).toBe(400);
    }
    for (const q of ['page=1', 'page=10000']) {
      expect((await request(app).get(`/cases?${q}`).set('X-Clinic-Id', 'clinic-a')).status).toBe(200);
    }
  });
  it('orders newest first and pages by 10', async () => {
    const p1 = await request(app).get('/cases').set('X-Clinic-Id', 'clinic-a');
    const dates = p1.body.items.map((i: { createdAt: string }) => i.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(p1.body.items).toHaveLength(10);
    const p2 = await request(app).get('/cases?page=2').set('X-Clinic-Id', 'clinic-a');
    expect(p2.body.items).toHaveLength(0);
    expect(p2.body.page).toBe(2);
  });
});
