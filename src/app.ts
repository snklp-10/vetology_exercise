import express from 'express';
import type Database from 'better-sqlite3';
import { clinicMiddleware } from './middleware/clinic.js';
import { listCases, type Status } from './repo/cases.js';

export function createApp(db: Database.Database) {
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

  return app;
}
