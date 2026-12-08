import type { NextFunction, Request, Response } from 'express';

declare module 'express-serve-static-core' {
  interface Request { clinicId?: string }
}

const CLINIC_RE = /^[a-z0-9-]{1,64}$/;

export function clinicMiddleware(req: Request, res: Response, next: NextFunction): void {
  const raw = req.header('x-clinic-id');
  if (!raw || !CLINIC_RE.test(raw)) {
    res.status(400).json({ error: 'Missing or invalid X-Clinic-Id header' });
    return;
  }
  req.clinicId = raw;
  next();
}
