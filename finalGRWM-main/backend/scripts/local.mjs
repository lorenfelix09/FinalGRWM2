import 'dotenv/config';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';

const directory = resolve('.local-db');
const port = Number(process.env.GRWM_LOCAL_POSTGRES_PORT || 55436);
const user = 'grwm';
const password = 'grwm_local';
const pg = new EmbeddedPostgres({
  databaseDir: directory, port, user, password, persistent: true, onLog() {},
});
let running = false;
try {
  const exists = await access(resolve(directory, 'PG_VERSION')).then(() => true).catch(() => false);
  if (!exists) await pg.initialise();
  await pg.start();
  running = true;
  const client = pg.getPgClient();
  await client.connect();
  try {
    const result = await client.query("SELECT 1 FROM pg_database WHERE datname = 'grwm'");
    if (!result.rowCount) await pg.createDatabase('grwm');
  } finally { await client.end(); }
  const env = {
    ...process.env, NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://' + user + ':' + password + '@localhost:' + port + '/grwm',
  };
  execFileSync(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { env, stdio: 'inherit' });
  const app = spawn(process.execPath, ['dist/server.js'], { env, stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.kill(signal));
  process.exitCode = await new Promise((resolve, reject) => {
    app.once('error', reject);
    app.once('exit', code => resolve(code || 0));
  });
} finally {
  if (running) await pg.stop();
}
