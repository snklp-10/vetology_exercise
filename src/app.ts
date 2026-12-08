import express, { type NextFunction, type Request, type Response } from 'express';
import type Database from 'better-sqlite3';
import { clinicMiddleware } from './middleware/clinic.js';
import type { LlmClient } from './llm/types.js';
import { summarise } from './summary/service.js';
import { log } from './logger.js';
import { listCases, type Status } from './repo/cases.js';

const ID_RE = /^[a-z0-9-]{1,64}$/;
const ERROR_TEXT: Record<number, string> = {
  400: 'Bad request', 404: 'Not found', 413: 'Request too large', 415: 'Unsupported media type', 500: 'Internal server error',
};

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
      if (typeof page !== 'string' || !/^\d+$/.test(page) || !Number.isSafeInteger(Number(page)) || Number(page) < 1 || Number(page) > 10000) {
        res.status(400).json({ error: 'page must be an integer from 1 to 10000' });
        return;
      }
      pageNum = Number(page);
    }
    res.json(listCases(db, req.clinicId!, { status: status as Status | undefined, page: pageNum }));
  });

  app.post('/cases/:id/summary', async (req, res) => {
    if (!ID_RE.test(req.params.id)) { res.status(400).json({ error: 'Invalid case id' }); return; }
    const r = await summarise(db, llm, req.clinicId!, req.params.id);
    if (r.kind === 'not_found') { res.status(404).json({ error: 'Case not found' }); return; }
    if (r.kind === 'invalid_reply') { res.status(502).json({ error: 'Model returned an invalid reply' }); return; }
    if (r.kind === 'error') { res.status(r.code === 'rate_limited' || r.code === 'quota_exceeded' ? 503 : 502).json({ error: r.message, code: r.code }); return; }
    res.json({ ...r.summary, cached: r.cached });
  });

  // Final error handler: fixed messages only, no stack, no error text, nothing about the request.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const raw = (err as { status?: unknown } | null)?.status;
    const status = typeof raw === 'number' && raw >= 400 && raw < 500 ? raw : 500;
    log('request_error', { outcome: `error_${status}` });
    res.status(status).json({ error: ERROR_TEXT[status] ?? (status < 500 ? 'Bad request' : 'Internal server error') });
  });

  return app;
}
