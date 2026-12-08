import Database from 'better-sqlite3';

export function openDb(file: string = ':memory:'): Database.Database {
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  return db;
}
