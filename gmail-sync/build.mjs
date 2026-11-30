// Bundles the Gmail import (and the shared parser) into dist/Code.gs for Apps Script.
// Apps Script needs plain top-level functions for triggers, so the bundle's exports are wrapped.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const out = 'dist/Code.gs';
mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'GiftyGmail',
  target: 'es2019',
  charset: 'utf8',
  legalComments: 'none',
  outfile: out,
});

const header = `// Gifty Gmail import. GENERATED from gmail-sync/src — don't edit here; see docs/GMAIL_IMPORT.md.
// Reads only mail you received (read-only access). Never sends, changes or deletes anything.
`;
const wrappers = `
/** Run once to start: checks the setup, schedules a search every 15 minutes, and searches now. */
function setup() { GiftyGmail.setup(); }
/** Searches for new gift card emails (the schedule runs this). */
function scan() { GiftyGmail.scan(); }
/** Run to turn the import off. */
function stop() { GiftyGmail.stop(); }
`;
writeFileSync(out, header + readFileSync(out, 'utf8') + wrappers);
copyFileSync('appsscript.json', 'dist/appsscript.json');
console.log(`Wrote ${out} and dist/appsscript.json`);
