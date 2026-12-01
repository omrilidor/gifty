import { describe, expect, it } from 'vitest';
import { newerApk, parseApkRelease } from './apkRelease';

const good = {
  versionCode: 3,
  version: '1.2.0',
  url: 'https://github.com/omrilidor/gifty/releases/download/apk-3/Gifty.apk',
  notes: 'Share to Gifty',
};

describe('new APK releases', () => {
  it('accepts a release of this repo', () => {
    expect(parseApkRelease(good)).toEqual(good);
  });

  it('rejects downloads from anywhere else', () => {
    for (const url of [
      'https://example.com/Gifty.apk',
      'http://github.com/omrilidor/gifty/releases/download/apk-3/Gifty.apk',
      'https://github.com/someone/gifty/releases/download/apk-3/Gifty.apk',
      'https://github.com/omrilidor/gifty/releases/download/../../../evil/Gifty.apk',
    ]) {
      expect(parseApkRelease({ ...good, url })).toBeUndefined();
    }
  });

  it('rejects malformed manifests', () => {
    expect(parseApkRelease(null)).toBeUndefined();
    expect(parseApkRelease('x')).toBeUndefined();
    expect(parseApkRelease({ ...good, versionCode: '3' })).toBeUndefined();
    expect(parseApkRelease({ ...good, versionCode: 2.5 })).toBeUndefined();
    expect(parseApkRelease({ ...good, version: ' ' })).toBeUndefined();
  });

  it('only offers a higher versionCode', () => {
    const r = parseApkRelease(good);
    expect(newerApk(r, 2)).toEqual(r);
    expect(newerApk(r, 3)).toBeUndefined();
    expect(newerApk(r, 4)).toBeUndefined();
    expect(newerApk(undefined, 1)).toBeUndefined();
  });
});
