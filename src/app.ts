import express from 'express';
import type Database from 'better-sqlite3';
import { clinicMiddleware } from './middleware/clinic.js';
import type { LlmClient } from './llm/types.js';
import { summarise } from './summary/service.js';
import { listCases, type Status } from './repo/cases.js';

export function createApp(db: Database.Database, llm: LlmClient) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use(clinicMiddleware);

  app.get('/cases', (req, res) => {
    const { status, page } = req.query;
    if (status !== undefined && status !== 'draft' && status !== 'final') {
      res.status(400).json({ error: 'status must be draft or final' });
      return;
    }
    let pageNum = 1;
    if (page !== undefined) {
      if (typeof page !== 'string' || !/^\d+$/.test(page) || Number(page) < 1) {
        res.status(400).json({ error: 'page must be an integer >= 1' });
        return;
      }
      pageNum = Number(page);
    }
    res.json(listCases(db, req.clinicId!, { status: status as Status | undefined, page: pageNum }));
  });

  app.post('/cases/:id/summary', async (req, res) => {
    const r = await summarise(db, llm, req.clinicId!, req.params.id);
    if (r.kind === 'not_found') { res.status(404).json({ error: 'Case not found' }); return; }
    if (r.kind === 'invalid_reply') { res.status(502).json({ error: 'Model returned an invalid reply' }); return; }
    if (r.kind === 'error') { res.status(r.code === 'rate_limited' || r.code === 'quota_exceeded' ? 503 : 502).json({ error: r.message, code: r.code }); return; }
    res.json({ ...r.summary, cached: r.cached });
  });

  return app;
}
