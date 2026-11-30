'use strict';
// Two jobs, both for small hosts (Render free plan, 512 MB):
//   node src/prepare-db.js            create/open the embedded database during the build (render.yaml buildCommand)
//   node src/prepare-db.js --template rebuild src/empty-db.tar.gz, the empty database new installs start from
//                                     (run after changing src/schema.sql; `npm run db-template`)
const fs = require('fs');
const os = require('os');
const path = require('path');

async function template() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'triplog-template-'));
  process.env.PGLITE_DIR = path.join(dir, 'pglite');
  process.env.PGLITE_TEMPLATE = 'off'; // build it from schema.sql, not from the old template
  const db = require('./db');
  await db.init();
  const { PGlite } = await import('@electric-sql/pglite');
  await db.close();
  const pg = new PGlite(process.env.PGLITE_DIR);
  await pg.waitReady;
  const file = await pg.dumpDataDir('gzip');
  const out = path.join(__dirname, 'empty-db.tar.gz');
  fs.writeFileSync(out, Buffer.from(await file.arrayBuffer()));
  await pg.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`Wrote ${out} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
}

async function prepare() {
  const info = await require('./db').init();
  console.log(`Database ready (${info.kind}${info.fresh ? ', new' : info.template ? ', from template' : ''})`);
}

(process.argv.includes('--template') ? template() : prepare()).then(() => process.exit(0))
  .catch((e) => { console.error(e); process.exit(1); });
