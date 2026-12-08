import { createApp } from './app.js';
import { openDb } from './db/index.js';
import { migrate } from './db/migrate.js';
import { createLlmFromEnv } from './llm/index.js';

const db = openDb(process.env.DB_PATH ?? './data.db');
migrate(db);
const llm = createLlmFromEnv();
const port = Number(process.env.PORT ?? 3000);
createApp(db, llm).listen(port, () => console.log(`listening on ${port} (llm: ${llm.provider})`));
