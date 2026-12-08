import { openDb } from './index.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';
const db = openDb(process.env.DB_PATH ?? './data.db');
migrate(db);
seed(db);
console.log('seeded');
