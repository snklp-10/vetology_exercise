import type Database from 'better-sqlite3';

export const PAGE_SIZE = 10;
export type Status = 'draft' | 'final';

export interface CaseListItem {
  id: string; clinicId: string; species: string; patientName: string;
  findings: string; status: Status; createdAt: string;
}
export interface CaseRecord extends CaseListItem { ownerName: string; ownerPhone: string }

export function listCases(db: Database.Database, clinicId: string, opts: { status?: Status; page: number }) {
  const where = opts.status ? 'clinic_id = ? AND status = ?' : 'clinic_id = ?';
  const params: (string | number)[] = opts.status ? [clinicId, opts.status] : [clinicId];
  const total = (db.prepare(`SELECT COUNT(*) AS n FROM cases WHERE ${where}`).get(...params) as { n: number }).n;
  const rows = db
    .prepare(
      `SELECT id, clinic_id AS clinicId, species, patient_name AS patientName, findings, status, created_at AS createdAt
       FROM cases WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, PAGE_SIZE, (opts.page - 1) * PAGE_SIZE) as CaseListItem[];
  return { items: rows, page: opts.page, pageSize: PAGE_SIZE, total };
}

export function getCase(db: Database.Database, clinicId: string, id: string): CaseRecord | undefined {
  return db
    .prepare(
      `SELECT id, clinic_id AS clinicId, species, patient_name AS patientName, owner_name AS ownerName,
              owner_phone AS ownerPhone, findings, status, created_at AS createdAt
       FROM cases WHERE clinic_id = ? AND id = ?`,
    )
    .get(clinicId, id) as CaseRecord | undefined;
}
