import { it, expect } from 'vitest';
import { openDb } from './index.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

it('seeds 10 cases per clinic, 2 with injection text', () => {
  const db = openDb();
  migrate(db);
  seed(db);
  const count = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  expect(count('SELECT COUNT(*) n FROM cases')).toBe(20);
  expect(count('SELECT COUNT(*) n FROM cases WHERE clinic_id = ?', 'clinic-a')).toBe(10);
  expect(count('SELECT COUNT(*) n FROM cases WHERE clinic_id = ?', 'clinic-b')).toBe(10);
  expect(count("SELECT COUNT(*) n FROM cases WHERE lower(findings) LIKE '%ignore%'")).toBe(2);
});
