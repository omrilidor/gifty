#!/usr/bin/env node
// Publishes a release APK as a GitHub Release, so installed apps offer it ("New app version").
// Usage (from apps/mobile): node scripts/publish-apk.mjs "What's new"
// Needs: gh logged in, android/app/build/outputs/apk/release/app-release.apk built from the current
// app.json (version + android.versionCode). See docs/APK_UPDATES.md.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'omrilidor/gifty';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const versionCode = app.android?.versionCode;
const version = app.version;
if (!Number.isInteger(versionCode)) throw new Error('app.json: android.versionCode is missing');

const apk = path.join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (!fs.existsSync(apk)) throw new Error(`No APK at ${apk}. Build it first.`);
const built = fs.statSync(apk).mtime;
console.log(`APK built ${built.toLocaleString()}, version ${version}, versionCode ${versionCode}`);

const tag = `apk-${versionCode}`;
const notes = process.argv[2] ?? '';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gifty-apk-'));
const apkOut = path.join(dir, 'Gifty.apk');
const manifestOut = path.join(dir, 'gifty-update.json');
fs.copyFileSync(apk, apkOut);
fs.writeFileSync(
  manifestOut,
  JSON.stringify(
    {
      versionCode,
      version,
      url: `https://github.com/${REPO}/releases/download/${tag}/Gifty.apk`,
      ...(notes ? { notes } : {}),
    },
    null,
    2,
  ) + '\n',
);

execFileSync(
  'gh',
  ['release', 'create', tag, apkOut, manifestOut, '--repo', REPO, '--title', `Gifty ${version} (build ${versionCode})`, '--notes', notes || 'Install from Gifty: Settings → App updates.', '--latest'],
  { stdio: 'inherit' },
);
console.log(`Published ${tag}. Phones offer it on the next start (or Settings → App updates → Check).`);
