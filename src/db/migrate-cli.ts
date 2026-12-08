import { openDb } from './index.js';
import { migrate } from './migrate.js';
migrate(openDb(process.env.DB_PATH ?? './data.db'));
console.log('migrated');
