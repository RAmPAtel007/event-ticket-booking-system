// tsc compiles only TypeScript, so the SQL migrations are copied next to the compiled runner.
import { cpSync } from 'node:fs';

cpSync('src/db/migrations', 'dist/db/migrations', { recursive: true });
