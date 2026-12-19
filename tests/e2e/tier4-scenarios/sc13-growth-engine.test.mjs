import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { setupHeadlessEnv } from '../harness/headlessEnv.mjs';
import {
  CARD_W,
  CARD_H,
  VW,
  VH,
  buildFullDeck78,
  createCardFrontTexture,
  createCardBackTexture,
  getCardFrontDataURL
} from '../../../src/data/tarot78.js';
import { generateQrMatrix } from '../../../src/engine/qrMatrix.js';
import {
  CANONICAL_SATI_ORIGIN,
  buildInviteShareUrl,
  generateReadingShareCardDataURL
} from '../../../src/engine/shareCardCanvas.js';
import * as translations from '../../../src/i18n/translations.js';
import * as geminiProxy from '../../../backend/geminiProxyServer.js';

setupHeadlessEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}|\u20E3|\uFE0F/u;
const HYPE_CLAIM_RE = /(?:รวยพันล้าน|แม่น\s*100%|แม่นแน่นอน|เก่งที่สุดในโลก|พร้อมใช้งาน\s*100%)/u;

const EXPECTED_GROWTH_EVENTS = [
  'page_view',
  'instant_try_start',
  'instant_try_done',
  'start_click',
  'ledger_submit',
  'cards_drawn',
  'reading_done',
  'share_open',
  'share_download',
  'copy_invite',
  'daily_streak_hit',
  'upsell_full_ledger'
];

const QR_SPECS_L = {
  1: { size: 21, totalData: 19, eccPerBlock: 7, blocks: 1, dataPerBlock: 19, align: [] },
  2: { size: 25, totalData: 34, eccPerBlock: 10, blocks: 1, dataPerBlock: 34, align: [6, 18] },
  3: { size: 29, totalData: 55, eccPerBlock: 15, blocks: 1, dataPerBlock: 55, align: [6, 22] },
  4: { size: 33, totalData: 80, eccPerBlock: 20, blocks: 1, dataPerBlock: 80, align: [6, 26] },
  5: { size: 37, totalData: 108, eccPerBlock: 26, blocks: 1, dataPerBlock: 108, align: [6, 30] },
  6: { size: 41, totalData: 136, eccPerBlock: 18, blocks: 2, dataPerBlock: 68, align: [6, 34] }
};

function findEmojiLines(text, label) {
  const hits = [];
  String(text || '').split(/\r?\n/).forEach((line, idx) => {
    if (EMOJI_RE.test(line)) {
      hits.push(`${label}:${idx + 1}: ${line.trim().slice(0, 100)}`);
    }
  });
  return hits;
}

function rawHttpRequest(port, reqPath, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const payloadBuf = body === null
      ? null
      : Buffer.isBuffer(body)
        ? body
        : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
    const finalHeaders = { ...headers };
    if (payloadBuf && finalHeaders['Content-Length'] === undefined) {
      finalHeaders['Content-Length'] = payloadBuf.byteLength;
    }

    const req = http.request({
      host: '127.0.0.1',
      port,
      path: reqPath,
      method,
      headers: finalHeaders
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const rawBuf = Buffer.concat(chunks);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: rawBuf,
          text: rawBuf.toString('utf8')
        });
      });
    });
    req.on('error', reject);
    if (payloadBuf) req.write(payloadBuf);
    req.end();
  });
}

async function withIsolatedGrowthServer(options, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sati-sc13-'));
  const usersDbFile = path.join(tmpDir, 'users_db.json');
  const feedbackDbFile = path.join(tmpDir, 'feedback_db.json');
  const analyticsDbFile = options?.analyticsDbFile || path.join(tmpDir, 'analytics_db.json');
  const app = geminiProxy.createSatiExpressApp({
    usersDbFile,
    feedbackDbFile,
    analyticsDbFile,
    ...options
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  try {
    return await fn({ port, tmpDir, usersDbFile, feedbackDbFile, analyticsDbFile });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Independent ISO/IEC 18004 verifier & decoder (GF(256) 0x11d + BCH(15,5) 0x537)
 * Verifies finder/separator/alignment/timing/dark-module geometry, both format info copies,
 * Reed-Solomon syndromes, and exact Byte-mode UTF-8 payload round-trip.
 */
function verifyAndDecodeIsoQr({ version, size, modules }) {
  const spec = QR_SPECS_L[version];
  assert.ok(spec, `Unsupported QR version: ${version}`);
  assert.equal(size, spec.size, `QR V${version} size mismatch`);
  assert.equal(modules.length, size);
  for (let r = 0; r < size; r += 1) {
    assert.equal(modules[r].length, size);
    for (let c = 0; c < size; c += 1) {
      assert.ok(modules[r][c] === 0 || modules[r][c] === 1, `Invalid module value at (${r},${c})`);
    }
  }

  const isFn = Array.from({ length: size }, () => new Array(size).fill(false));

  // Verify 3 Finder patterns + white separators
  const checkFinder = (topR, leftC) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      const r = topR + dr;
      if (r < 0 || r >= size) continue;
      for (let dc = -1; dc <= 7; dc += 1) {
        const c = leftC + dc;
        if (c < 0 || c >= size) continue;
        const inFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const expected = inFinder && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) ? 1 : 0;
        assert.equal(modules[r][c], expected, `Finder/separator mismatch at (${r},${c})`);
        isFn[r][c] = true;
      }
    }
  };
  checkFinder(0, 0);
  checkFinder(0, size - 7);
  checkFinder(size - 7, 0);

  // Verify Alignment patterns (V2-V6)
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= size - 9) || (ar >= size - 9 && ac <= 8)) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          const expected = dist === 2 || dist === 0 ? 1 : 0;
          assert.equal(modules[ar + dr][ac + dc], expected, `Alignment mismatch at (${ar + dr},${ac + dc})`);
          isFn[ar + dr][ac + dc] = true;
        }
      }
    }
  }

  // Verify Timing patterns (row 6 & col 6)
  for (let i = 8; i < size - 8; i += 1) {
    const expected = i % 2 === 0 ? 1 : 0;
    if (!isFn[6][i]) {
      assert.equal(modules[6][i], expected, `Row timing mismatch at (6,${i})`);
      isFn[6][i] = true;
    }
    if (!isFn[i][6]) {
      assert.equal(modules[i][6], expected, `Col timing mismatch at (${i},6)`);
      isFn[i][6] = true;
    }
  }

  // Verify Dark module
  const darkRow = 4 * version + 9;
  assert.equal(modules[darkRow][8], 1, `Dark module must be 1 at (${darkRow},8)`);
  isFn[darkRow][8] = true;

  // Read & cross-check Format Info Copy 1 and Copy 2
  let fmt1 = 0;
  for (let i = 0; i <= 5; i += 1) { fmt1 |= (modules[i][8] << i); isFn[i][8] = true; }
  fmt1 |= (modules[7][8] << 6); isFn[7][8] = true;
  fmt1 |= (modules[8][8] << 7); isFn[8][8] = true;
  fmt1 |= (modules[8][7] << 8); isFn[8][7] = true;
  for (let i = 9; i < 15; i += 1) { fmt1 |= (modules[8][14 - i] << i); isFn[8][14 - i] = true; }

  let fmt2 = 0;
  for (let i = 0; i < 8; i += 1) { fmt2 |= (modules[8][size - 1 - i] << i); isFn[8][size - 1 - i] = true; }
  for (let i = 8; i < 15; i += 1) { fmt2 |= (modules[size - 15 + i][8] << i); isFn[size - 15 + i][8] = true; }

  assert.equal(fmt1, fmt2, 'Format info Copy 1 and Copy 2 must match identically');

  const unmaskedFmt = fmt1 ^ 0x5412;
  let bchRem = unmaskedFmt;
  for (let b = 14; b >= 10; b -= 1) {
    if ((bchRem >> b) & 1) bchRem ^= 0x537 << (b - 10);
  }
  assert.equal(bchRem, 0, 'Format info BCH(15,5) remainder must be 0');

  const eccBits = (unmaskedFmt >> 13) & 0x3;
  const maskPattern = (unmaskedFmt >> 10) & 0x7;
  assert.equal(eccBits, 0b01, 'QR ECC level bits must be 01 (Level L)');

  const maskFn = (r, c) => {
    switch (maskPattern) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  };

  // Extract unmasked zigzag bits
  const rawBits = [];
  let dir = -1;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = dir === -1 ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = rightCol - dx;
        if (c < 0 || isFn[r][c]) continue;
        const bit = maskFn(r, c) ? (modules[r][c] ^ 1) : modules[r][c];
        rawBits.push(bit);
      }
    }
    dir = -dir;
  }

  const totalCodewords = spec.totalData + spec.blocks * spec.eccPerBlock;
  assert.ok(rawBits.length >= totalCodewords * 8, 'Insufficient module capacity');
  const codewords = new Uint8Array(totalCodewords);
  for (let i = 0; i < totalCodewords; i += 1) {
    let val = 0;
    for (let b = 0; b < 8; b += 1) val = (val << 1) | rawBits[i * 8 + b];
    codewords[i] = val;
  }

  // De-interleave data & ECC blocks
  const dataBlocks = Array.from({ length: spec.blocks }, () => new Uint8Array(spec.dataPerBlock));
  const eccBlocks = Array.from({ length: spec.blocks }, () => new Uint8Array(spec.eccPerBlock));
  let ptr = 0;
  for (let i = 0; i < spec.dataPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) dataBlocks[b][i] = codewords[ptr++];
  }
  for (let i = 0; i < spec.eccPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) eccBlocks[b][i] = codewords[ptr++];
  }

  // Verify Reed-Solomon syndromes over GF(256) poly 0x11d
  const gfExp = new Uint8Array(512);
  const gfLog = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    gfExp[i] = x;
    gfLog[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) gfExp[i] = gfExp[i - 255];
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

  for (let b = 0; b < spec.blocks; b += 1) {
    const fullBlock = new Uint8Array(spec.dataPerBlock + spec.eccPerBlock);
    fullBlock.set(dataBlocks[b], 0);
    fullBlock.set(eccBlocks[b], spec.dataPerBlock);
    for (let rootIdx = 0; rootIdx < spec.eccPerBlock; rootIdx += 1) {
      let syn = 0;
      const root = gfExp[rootIdx];
      for (const cw of fullBlock) {
        syn = gfMul(syn, root) ^ cw;
      }
      assert.equal(syn, 0, `Reed-Solomon syndrome ${rootIdx} nonzero on block ${b}`);
    }
  }

  // Concatenate data codewords & decode Byte-mode stream
  const dataBits = [];
  for (let b = 0; b < spec.blocks; b += 1) {
    for (const cw of dataBlocks[b]) {
      for (let bit = 7; bit >= 0; bit -= 1) dataBits.push((cw >> bit) & 1);
    }
  }
  const readBits = (offset, len) => {
    let v = 0;
    for (let i = 0; i < len; i += 1) v = (v << 1) | dataBits[offset + i];
    return v;
  };
  const mode = readBits(0, 4);
  assert.equal(mode, 0b0100, 'Expected QR Byte mode indicator 0100');
  const byteLen = readBits(4, 8);
  const payload = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) {
    payload[i] = readBits(12 + i * 8, 8);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(payload);
}

describe('Tier 4 - Scenario 13: SATI Growth & Viral Engine (Telemetry, QR Share Cards, Instant 1-Card UX, SEO & Playbook)', () => {
  const deck = buildFullDeck78();

  beforeEach(() => {
    geminiProxy.resetReadRateLimitForTest();
    geminiProxy.resetStateRateLimitForTest();
    geminiProxy.resetFeedbackRateLimitForTest();
    geminiProxy.resetEventRateLimitForTest();
    globalThis.localStorage?.clear();
  });

  afterEach(() => {
    geminiProxy.resetReadRateLimitForTest();
    geminiProxy.resetStateRateLimitForTest();
    geminiProxy.resetFeedbackRateLimitForTest();
    geminiProxy.resetEventRateLimitForTest();
    globalThis.localStorage?.clear();
  });

  it('SC-13-01: Track 1 funnel telemetry API (/api/sati/event & /api/sati/metrics) enforces allowlist, zero-PII sanitization, 60/min rate limit, 60-day pruning, and atomic persistence', async () => {
    assert.equal(Object.isFrozen(geminiProxy.ALLOWED_GROWTH_EVENTS), true, 'ALLOWED_GROWTH_EVENTS must be frozen');
    assert.deepEqual([...geminiProxy.ALLOWED_GROWTH_EVENTS], EXPECTED_GROWTH_EVENTS);

    // Unit-level PII & prototype-pollution sanitizer checks
    assert.equal(geminiProxy.sanitizeAnalyticsTag('share'), 'share');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('tiktok_bio-01'), 'tiktok_bio-01');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('a'.repeat(56)).length, 48, 'Tags <=64 chars should be clamped to 48 chars');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('a'.repeat(70)), '', 'Tags >64 chars must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('bom@example.com'), '', 'Emails must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('203.0.113.45'), '', 'IPv4 addresses must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('2001:db8::1'), '', 'IPv6 addresses must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('__proto__'), '', '__proto__ must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('constructor'), '', 'constructor must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('prototype'), '', 'prototype must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('<script>alert(1)</script>'), '', 'HTML/XSS payloads must be rejected');
    assert.equal(geminiProxy.sanitizeAnalyticsTag('ชื่อจริง นามสกุล 0812345678'), '', 'Spaces/raw text PII must be rejected');

    // Sliding window rate limiter unit check (60 req / 60s)
    const t0 = 1_760_000_000_000;
    for (let i = 0; i < 60; i += 1) {
      assert.equal(geminiProxy.checkEventRateLimit('198.51.100.77', t0 + i * 20).allowed, true);
    }
    assert.equal(geminiProxy.checkEventRateLimit('198.51.100.77', t0 + 2000).allowed, false);
    assert.equal(geminiProxy.checkEventRateLimit('198.51.100.77', t0 + 61_000).allowed, true);
    geminiProxy.resetEventRateLimitForTest();

    await withIsolatedGrowthServer({}, async ({ port, tmpDir, analyticsDbFile }) => {
      // 1. Empty baseline returns safe 0% rates without NaN
      const emptyRes = await rawHttpRequest(port, '/api/sati/metrics');
      assert.equal(emptyRes.status, 200);
      const emptyMetrics = JSON.parse(emptyRes.text);
      assert.equal(emptyMetrics.ok, true);
      assert.deepEqual(emptyMetrics.funnel, {
        instantTryRatePct: 0,
        startClickRatePct: 0,
        ledgerSubmitRatePct: 0,
        readingCompletionPct: 0,
        shareActionRatePct: 0
      });

      // 2. Invalid event names rejected with HTTP 400
      for (const badBody of [{ event: 'drop_table' }, { event: '' }, {}]) {
        const badRes = await rawHttpRequest(port, '/api/sati/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: badBody
        });
        assert.equal(badRes.status, 400);
        assert.equal(JSON.parse(badRes.text).error, 'INVALID_EVENT');
      }

      // 3. Post funnel sequence mixing clean tags + adversarial PII fields
      const postEvt = async (payload, ip = '203.0.113.10') => {
        const res = await rawHttpRequest(port, '/api/sati/event', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': ip,
            'User-Agent': 'SecretBrowser/99.0 (PII-Test)'
          },
          body: payload
        });
        assert.equal(res.status, 200);
        assert.deepEqual(JSON.parse(res.text), { ok: true });
      };

      // 4 page_views (2 from tiktok, 1 from share, 1 with PII email/IP that must be stripped)
      await postEvt({ event: 'page_view', utmSource: 'tiktok', utmMedium: 'bio', lang: 'th', mode: 'natal10' });
      await postEvt({ event: 'page_view', utmSource: 'tiktok', lang: 'th', mode: 'natal10' });
      await postEvt({ event: 'page_view', ref: 'share', utmSource: 'threads', lang: 'en', mode: 'instant1' });
      await postEvt({
        event: 'page_view',
        ref: 'leak@private-email.com',
        utmSource: '192.168.1.250',
        email: 'leak@private-email.com',
        question: 'คำถามลับส่วนตัวห้ามบันทึก'
      });

      // 2 instant_try_start, 1 start_click, 1 ledger_submit, 1 cards_drawn, 1 instant_try_done, 2 reading_done, 1 share_download, 1 copy_invite
      await postEvt({ event: 'instant_try_start', ref: 'share', lang: 'th', mode: 'instant1' });
      await postEvt({ event: 'instant_try_start', utmSource: 'tiktok', lang: 'th', mode: 'instant1' });
      await postEvt({ event: 'start_click', utmSource: 'tiktok', lang: 'th', mode: 'natal10' });
      await postEvt({ event: 'ledger_submit', utmSource: 'tiktok', lang: 'th', mode: 'quick3' });
      await postEvt({ event: 'cards_drawn', lang: 'th', mode: 'quick3' });
      await postEvt({ event: 'instant_try_done', ref: 'share', lang: 'th', mode: 'instant1' });
      await postEvt({ event: 'reading_done', lang: 'th', mode: 'quick3' });
      await postEvt({ event: 'reading_done', lang: 'th', mode: 'natal10' });
      await postEvt({ event: 'share_download', ref: 'share', lang: 'th', mode: 'quick3' });
      await postEvt({ event: 'copy_invite', ref: 'invite', lang: 'th', mode: 'instant1' });

      const metricsRes = await rawHttpRequest(port, '/api/sati/metrics');
      assert.equal(metricsRes.status, 200);
      const metrics = JSON.parse(metricsRes.text);
      assert.equal(metrics.ok, true);
      assert.equal(metrics.totals.page_view, 4);
      assert.equal(metrics.totals.instant_try_start, 2);
      assert.equal(metrics.totals.reading_done, 2);
      assert.deepEqual(metrics.funnel, {
        instantTryRatePct: 50,
        startClickRatePct: 25,
        ledgerSubmitRatePct: 25,
        readingCompletionPct: 100,
        shareActionRatePct: 66.7
      });
      assert.equal(metrics.topRefs[0].key, 'share');
      assert.equal(metrics.topRefs[0].count, 4);
      assert.equal(metrics.topUtmSources[0].key, 'tiktok');
      assert.equal(metrics.topUtmSources[0].count, 5);

      // 4. Verify atomic file persistence & strict zero-PII on disk
      assert.equal(fs.existsSync(analyticsDbFile), true, 'analytics_db.json must be persisted');
      const leftoverTmp = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.tmp'));
      assert.deepEqual(leftoverTmp, [], 'Atomic write must leave zero .tmp files');
      const rawDiskJson = fs.readFileSync(analyticsDbFile, 'utf8');
      for (const forbidden of ['leak@private-email.com', '192.168.1.250', '203.0.113.10', 'SecretBrowser', 'คำถามลับส่วนตัว']) {
        assert.equal(rawDiskJson.includes(forbidden), false, `Analytics DB leaked PII/IP/UA token: ${forbidden}`);
      }

      // 5. Verify live HTTP 429 rate limiting on 61st request from a single IP
      geminiProxy.resetEventRateLimitForTest();
      for (let i = 0; i < 60; i += 1) {
        const okRes = await rawHttpRequest(port, '/api/sati/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.200' },
          body: { event: 'page_view' }
        });
        assert.equal(okRes.status, 200);
      }
      const limitedRes = await rawHttpRequest(port, '/api/sati/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.200' },
        body: { event: 'page_view' }
      });
      assert.equal(limitedRes.status, 429);
      const limitedBody = JSON.parse(limitedRes.text);
      assert.equal(limitedBody.error, 'RATE_LIMITED');
      assert.equal(limitedBody.rateLimited, true);
    });

    // 6. Verify 60-day byDay retention pruning on reload + write
    const seedTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sati-sc13-prune-'));
    try {
      const seededAnalyticsPath = path.join(seedTmpDir, 'analytics_db.json');
      const byDaySeed = {};
      const baseMs = Date.UTC(2026, 0, 1);
      for (let d = 0; d < 66; d += 1) {
        const dayStr = new Date(baseMs + d * 86_400_000).toISOString().slice(0, 10);
        byDaySeed[dayStr] = { page_view: d + 1 };
      }
      fs.writeFileSync(seededAnalyticsPath, JSON.stringify({ totals: { page_view: 100 }, byDay: byDaySeed }), 'utf8');

      await withIsolatedGrowthServer({ analyticsDbFile: seededAnalyticsPath }, async ({ port }) => {
        const res = await rawHttpRequest(port, '/api/sati/metrics');
        const summary = JSON.parse(res.text);
        const dayKeys = Object.keys(summary.byDay);
        assert.equal(dayKeys.length, 60, 'byDay must prune to latest 60 days');
        assert.equal(dayKeys.includes('2026-01-01'), false, 'Oldest day beyond 60-day window must be pruned');
      });
    } finally {
      fs.rmSync(seedTmpDir, { recursive: true, force: true });
    }
  });

  it('SC-13-02: Track 1 SEO files (robots.txt, sitemap.xml) & Vercel production config match production specs', async () => {
    const robotsPath = path.join(PROJECT_ROOT, 'public', 'robots.txt');
    const sitemapPath = path.join(PROJECT_ROOT, 'public', 'sitemap.xml');
    const vercelJsonPath = path.join(PROJECT_ROOT, 'vercel.json');
    const apiEntryPath = path.join(PROJECT_ROOT, 'api', 'index.js');
    const renderYamlPath = path.join(PROJECT_ROOT, 'render.yaml');
    const keepWarmPath = path.join(PROJECT_ROOT, '.github', 'workflows', 'keep-warm.yml');

    assert.equal(fs.existsSync(robotsPath), true, 'public/robots.txt must exist');
    assert.equal(fs.existsSync(sitemapPath), true, 'public/sitemap.xml must exist');
    assert.equal(fs.existsSync(vercelJsonPath), true, 'vercel.json must exist');
    assert.equal(fs.existsSync(apiEntryPath), true, 'api/index.js must exist');
    assert.equal(fs.existsSync(renderYamlPath), false, 'render.yaml must be removed after migrating to Vercel');
    assert.equal(fs.existsSync(keepWarmPath), false, '.github/workflows/keep-warm.yml must be removed after migrating to Vercel');

    const robots = fs.readFileSync(robotsPath, 'utf8');
    assert.ok(robots.includes('User-agent: *'));
    assert.ok(robots.includes('Allow: /'));
    assert.ok(robots.includes('Disallow: /api/'));
    assert.ok(robots.includes('Sitemap: https://sati-tarot-3d.vercel.app/sitemap.xml'));

    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(sitemap.includes('<loc>https://sati-tarot-3d.vercel.app/</loc>'));
    assert.ok(sitemap.includes('<changefreq>daily</changefreq>'));
    assert.ok(sitemap.includes('<priority>1.0</priority>'));
    assert.ok(sitemap.trim().endsWith('</urlset>'));

    const vercelConfig = JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'));
    assert.equal(vercelConfig.functions?.['api/index.js']?.maxDuration, 60);
    assert.ok(Array.isArray(vercelConfig.rewrites) && vercelConfig.rewrites.some((r) => r.source === '/api/(.*)' && r.destination === '/api/index'));

    // If dist/ is built, confirm Express serves /robots.txt and /sitemap.xml directly (not SPA HTML)
    if (fs.existsSync(path.join(PROJECT_ROOT, 'dist', 'robots.txt'))) {
      await withIsolatedGrowthServer({}, async ({ port }) => {
        const rRes = await rawHttpRequest(port, '/robots.txt');
        assert.equal(rRes.status, 200);
        assert.ok(rRes.text.includes('Sitemap: https://sati-tarot-3d.vercel.app/sitemap.xml'));

        const sRes = await rawHttpRequest(port, '/sitemap.xml');
        assert.equal(sRes.status, 200);
        assert.ok(sRes.text.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
      });
    }
  });

  it('SC-13-03: Track 2 pure-JS QR matrix generator passes full ISO/IEC 18004 round-trip decode (V1-V6) & renders scannable QR badges on standard and 1080x1920 story9x16 share cards', async () => {
    assert.equal(CANONICAL_SATI_ORIGIN, 'https://sati-tarot-3d.vercel.app');
    assert.equal(
      buildInviteShareUrl({ cardUid: 'M_19', ref: 'share' }),
      'https://sati-tarot-3d.vercel.app/?ref=share&card=M_19'
    );
    assert.equal(
      buildInviteShareUrl({ cardUid: 'M_0', ref: 'story', utmSource: 'ig' }),
      'https://sati-tarot-3d.vercel.app/?ref=story&card=M_0&utm_source=ig'
    );
    assert.equal(
      buildInviteShareUrl({ ref: '', cardUid: '', utmSource: '' }),
      'https://sati-tarot-3d.vercel.app/'
    );

    const versionSamples = [
      { expectedVersion: 1, text: 'https://sati.th/' },
      { expectedVersion: 2, text: 'https://sati.th/?ref=share&c=1' },
      { expectedVersion: 3, text: 'https://sati-tarot-3d.vercel.app/?ref=share' },
      { expectedVersion: 4, text: 'https://sati-tarot-3d.vercel.app/?ref=share&card=Wands_Ace' },
      { expectedVersion: 5, text: 'https://sati-tarot-3d.vercel.app/?ref=story&card=Swords_Queen&utm_source=tiktok_bio_01' },
      { expectedVersion: 6, text: 'https://sati-tarot-3d.vercel.app/?ref=invite&card=Pentacles_Ten&utm_source=facebook_group_post_thai_tarot_community' }
    ];

    for (const sample of versionSamples) {
      const qrA = generateQrMatrix(sample.text);
      const qrB = generateQrMatrix(sample.text);
      assert.equal(qrA.version, sample.expectedVersion, `Expected QR V${sample.expectedVersion} for len=${Buffer.byteLength(sample.text)}`);
      assert.deepEqual(qrA, qrB, 'generateQrMatrix must be 100% deterministic');
      const decoded = verifyAndDecodeIsoQr(qrA);
      assert.equal(decoded, sample.text, `QR V${qrA.version} round-trip decode mismatch`);
    }

    // Over-length UTF-8 Thai text (>134 bytes) must clamp cleanly on UTF-8 codepoint boundary and still decode validly
    const longThai = 'https://sati-tarot-3d.vercel.app/?q=' + 'สติสำรับไพ่ทาโรต์สามมิติทักษาไทย'.repeat(4);
    assert.ok(Buffer.byteLength(longThai, 'utf8') > 134);
    const clampedQr = generateQrMatrix(longThai);
    assert.equal(clampedQr.version, 6);
    const clampedDecoded = verifyAndDecodeIsoQr(clampedQr);
    assert.ok(longThai.startsWith(clampedDecoded) && clampedDecoded.length > 38);

    // Spy on 2D canvas drawing for BOTH standard and 1080x1920 story9x16 share cards
    const origCreateElement = globalThis.document.createElement.bind(globalThis.document);
    const capturedRenders = [];
    const wrappedContexts = new WeakSet();
    globalThis.document.createElement = (tag) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        const record = { canvas: el, rects: [], texts: [] };
        const origGetCtx = el.getContext.bind(el);
        el.getContext = (type, ...rest) => {
          const ctx = origGetCtx(type, ...rest);
          if (type === '2d' && ctx && !wrappedContexts.has(ctx)) {
            const origFillRect = ctx.fillRect.bind(ctx);
            const origFillText = ctx.fillText.bind(ctx);
            ctx.fillRect = (x, y, w, h) => {
              record.rects.push({ fillStyle: String(ctx.fillStyle), x, y, w, h });
              return origFillRect(x, y, w, h);
            };
            ctx.fillText = (text, x, y, maxW) => {
              record.texts.push({ text: String(text), x, y, maxW });
              return origFillText(text, x, y, maxW);
            };
            wrappedContexts.add(ctx);
          }
          return ctx;
        };
        capturedRenders.push(record);
      }
      return el;
    };

    try {
      const sampleEntry = {
        speaker: 'สติ',
        role: 'sati',
        text: 'จังหวะการงานเดือนนี้เปิดทางชัดเจน ลุยเสนองานชิ้นสำคัญได้เลยโดยเน้นเอกสารให้รัดกุม',
        meta: { cards: [deck[19], deck[0], deck[1]] }
      };
      const sampleBreakdown = {
        isNatal10: false,
        primaryCards: [deck[19], deck[0], deck[1]].map((card, idx) => ({
          card,
          posLabel: `#${idx + 1}`,
          isCited: idx === 0
        }))
      };

      // A) Standard format (W=1080, QR badge 108x108 with >=4-module white quiet zone)
      capturedRenders.length = 0;
      const stdShareUrl = buildInviteShareUrl({ cardUid: deck[19].uid, ref: 'share' });
      const expectedStdQr = generateQrMatrix(stdShareUrl);
      const expectedStdDarkCount = expectedStdQr.modules.flat().reduce((acc, b) => acc + b, 0);

      const stdPng = await generateReadingShareCardDataURL({
        entry: sampleEntry,
        question: 'งานใหม่ที่กำลังคุยอยู่ควรตัดสินใจอย่างไร',
        breakdown: sampleBreakdown,
        user: { nickname: 'บอม', dayName: 'วันอังคาร', elemShort: 'ลม', birthCard: 'The Hermit' },
        lang: 'th',
        format: 'standard',
        shareUrl: stdShareUrl
      });
      assert.ok(stdPng.startsWith('data:image/png;base64,'));
      const stdRender = capturedRenders.find((r) => r.canvas.width === 1080 && r.canvas.height >= 1080);
      assert.ok(stdRender, 'Standard share card canvas (W=1080) must be rendered');
      const stdQrBg = stdRender.rects.find((r) => r.fillStyle === '#ffffff' && r.w === 108 && r.h === 108);
      assert.ok(stdQrBg, 'Standard share card must draw 108x108 #ffffff QR quiet-zone badge');
      assert.ok(stdQrBg.y + stdQrBg.h <= stdRender.canvas.height - 20, 'Standard QR badge must fit inside bottom border');

      const stdModulePx = Math.floor(108 / (expectedStdQr.size + 8));
      const stdDarkModules = stdRender.rects.filter(
        (r) => r.fillStyle === '#090b16' &&
          r.w === stdModulePx &&
          r.h === stdModulePx &&
          r.x >= stdQrBg.x + 4 * stdModulePx &&
          r.y >= stdQrBg.y + 4 * stdModulePx &&
          r.x + r.w <= stdQrBg.x + 108 - 4 * stdModulePx &&
          r.y + r.h <= stdQrBg.y + 108 - 4 * stdModulePx
      );
      assert.equal(stdDarkModules.length, expectedStdDarkCount, 'All QR dark modules must render inside >=4-module white quiet zone');
      assert.ok(stdRender.texts.some((tObj) => tObj.text.includes('สแกน QR ลองหยิบไพ่ของคุณฟรี')));

      // B) Story 9:16 format (exact 1080x1920, QR badge 116x116 across en & zh locales too)
      for (const [lang, expectedPrompt] of [
        ['th', 'สแกน QR ลองหยิบไพ่ของคุณฟรี'],
        ['en', 'Scan QR to draw your free card'],
        ['zh', '扫码免费抽取你的专属塔罗牌']
      ]) {
        capturedRenders.length = 0;
        const storyUrl = buildInviteShareUrl({ cardUid: deck[19].uid, ref: 'story' });
        const expectedStoryQr = generateQrMatrix(storyUrl);
        const expectedStoryDarkCount = expectedStoryQr.modules.flat().reduce((acc, b) => acc + b, 0);

        const storyPng = await generateReadingShareCardDataURL({
          entry: sampleEntry,
          question: 'What should I focus on this week?',
          breakdown: sampleBreakdown,
          user: { nickname: 'Bom', dayName: 'Tuesday', birthCard: 'The Hermit' },
          lang,
          format: 'story9x16'
        });
        assert.ok(storyPng.startsWith('data:image/png;base64,'));
        const storyRender = capturedRenders.find((r) => r.canvas.width === 1080 && r.canvas.height === 1920);
        assert.ok(storyRender, `Story 9:16 canvas (1080x1920) must be rendered for lang=${lang}`);

        const storyQrBg = storyRender.rects.find((r) => r.fillStyle === '#ffffff' && r.w === 116 && r.h === 116);
        assert.ok(storyQrBg, 'Story 9:16 share card must draw 116x116 #ffffff QR quiet-zone badge');
        assert.ok(storyQrBg.y >= 1748 && storyQrBg.y + storyQrBg.h <= 1876, 'Story QR badge must sit cleanly inside footer box');

        const storyModulePx = Math.floor(116 / (expectedStoryQr.size + 8));
        const storyDarkModules = storyRender.rects.filter(
          (r) => r.fillStyle === '#090b16' &&
            r.w === storyModulePx &&
            r.h === storyModulePx &&
            r.x >= storyQrBg.x + 4 * storyModulePx &&
            r.y >= storyQrBg.y + 4 * storyModulePx &&
            r.x + r.w <= storyQrBg.x + 116 - 4 * storyModulePx &&
            r.y + r.h <= storyQrBg.y + 116 - 4 * storyModulePx
        );
        assert.equal(storyDarkModules.length, expectedStoryDarkCount, `Story 9:16 QR dark modules mismatch for lang=${lang}`);
        assert.ok(storyRender.texts.some((tObj) => tObj.text.includes(expectedPrompt)), `Missing localized scanQrPrompt for lang=${lang}`);
        for (const tObj of storyRender.texts) {
          assert.equal(EMOJI_RE.test(tObj.text), false, `Emoji found on rendered share card text: ${tObj.text}`);
        }
      }
    } finally {
      globalThis.document.createElement = origCreateElement;
    }
  });

  it('SC-13-04: Track 3 wires JSON-LD SEO, 0-form Instant 1-Card Try, friend referral banner, daily streak badge, upsell CTA, invite link copy, and preserves all HUD/E2E invariants', () => {
    const html = fs.readFileSync(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');

    // 1. Canonical URL + valid Schema.org JSON-LD (@graph: WebApplication + FAQPage)
    assert.ok(html.includes('<link rel="canonical" href="https://sati-tarot-3d.vercel.app/" />'));
    const ldMatch = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    assert.ok(ldMatch, 'index.html must contain <script type="application/ld+json">');
    const ldJson = JSON.parse(ldMatch[1]);
    assert.equal(ldJson['@context'], 'https://schema.org');
    assert.ok(Array.isArray(ldJson['@graph']) && ldJson['@graph'].length >= 2);

    const webAppNode = ldJson['@graph'].find((n) => n['@type'] === 'WebApplication');
    const faqNode = ldJson['@graph'].find((n) => n['@type'] === 'FAQPage');
    assert.ok(webAppNode, 'JSON-LD must include WebApplication node');
    assert.equal(webAppNode.name, 'SATI — สำรับแห่งสติ');
    assert.equal(webAppNode.applicationCategory, 'LifestyleApplication');
    assert.equal(webAppNode.offers?.price, '0');
    assert.equal(webAppNode.offers?.priceCurrency, 'THB');
    assert.ok(faqNode && Array.isArray(faqNode.mainEntity) && faqNode.mainEntity.length === 3, 'JSON-LD FAQPage must include 3 Q&As');
    assert.equal(EMOJI_RE.test(ldMatch[1]), false, 'JSON-LD must contain zero emojis');

    // 2. Growth UX DOM hooks & preserved E2E invariants
    for (const id of [
      'invite-ref-banner',
      'btn-instant-try-1',
      'daily-streak-badge',
      'btn-instant-unlock-natal',
      'btn-copy-invite-link'
    ]) {
      assert.ok(html.includes(`id="${id}"`), `Missing growth DOM element #${id} in index.html`);
    }

    // Preserved HUD & onboarding invariants
    const topHudMatch = html.match(/<header id="top-hud"[\s\S]*?<\/header>/);
    assert.ok(topHudMatch, '#top-hud header must exist');
    assert.equal(topHudMatch[0].includes('btn-discard-pile'), false, '#top-hud must not contain btn-discard-pile');
    assert.equal(topHudMatch[0].includes('btn-deck-gallery'), false, '#top-hud must not contain btn-deck-gallery');
    assert.ok(topHudMatch[0].includes('id="daily-streak-badge"'), '#daily-streak-badge must live inside #top-hud');

    for (const preservedId of [
      'btn-entry-mode-3',
      'btn-entry-mode-10',
      'wednesday-period-wrap',
      'btn-expand-dialogue',
      'btn-calib-accurate',
      'btn-calib-inaccurate',
      'expand-prev-bar',
      'btn-toggle-dock',
      'chat-input'
    ]) {
      assert.ok(html.includes(`id="${preservedId}"`), `Preserved element #${preservedId} missing in index.html`);
    }
    assert.ok(/id="btn-entry-mode-3"[^>]*aria-pressed="true"/.test(html), '#btn-entry-mode-3 must default to aria-pressed="true"');
    assert.ok(/id="expand-prev-bar"[^>]*flex-row/.test(html), '#expand-prev-bar must preserve flex-row');
    assert.ok(/id="btn-toggle-dock"[^>]*pointer-auto/.test(html), '#btn-toggle-dock must preserve pointer-auto');
    const chatInputTag = html.match(/<textarea id="chat-input"[^>]*>/)?.[0] || '';
    assert.ok(chatInputTag.includes('max-h-[140px]') && chatInputTag.includes('resize-none'), '#chat-input must preserve max-h-[140px] and resize-none');

    // 3. Translations (th, en, zh) for all 9 new growth keys
    const staticKeys = [
      'btnInstantTry1',
      'instantTryPickPrompt',
      'instantTryDefaultQ',
      'btnInstantUnlockNatal',
      'btnCopyInviteLink',
      'toastInviteCopied'
    ];
    for (const lang of ['th', 'en', 'zh']) {
      for (const key of staticKeys) {
        const val = translations.t(lang, key);
        assert.ok(typeof val === 'string' && val.trim().length > 0 && val !== key, `Missing translation ${lang}.${key}`);
        assert.equal(EMOJI_RE.test(val), false, `Emoji detected in ${lang}.${key}`);
      }
      const greet = translations.t(lang, 'instantTryGreeting', 'Bom');
      const refWithCard = translations.t(lang, 'inviteRefBannerFmt', 'The Sun');
      const refNoCard = translations.t(lang, 'inviteRefBannerFmt', '');
      const streakTxt = translations.t(lang, 'dailyStreakFmt', 5);
      assert.ok(greet.includes('Bom') && !EMOJI_RE.test(greet));
      assert.ok(refWithCard.includes('The Sun') && refWithCard !== refNoCard && !EMOJI_RE.test(refWithCard));
      assert.ok(refNoCard.length > 10 && !EMOJI_RE.test(refNoCard));
      assert.ok(streakTxt.includes('5') && !EMOJI_RE.test(streakTxt));
    }

    // 4. Controller integration & guest state isolation invariants in src/main.js
    for (const expectedSnippet of [
      "const DAILY_STREAK_STORAGE_KEY = 'sati_daily_streak_v1';",
      'if (targetState?.isGuestInstantTry) return;',
      "fetch('/api/sati/event'",
      "trackGrowthEvent('page_view')",
      "trackGrowthEvent('instant_try_start')",
      "enterPickingPhase(1, 'instant1')",
      "trackGrowthEvent(state.isGuestInstantTry ? 'instant_try_done' : 'reading_done')",
      "trackGrowthEvent('upsell_full_ledger')",
      "trackGrowthEvent('daily_streak_hit'",
      "trackGrowthEvent('share_open')",
      "trackGrowthEvent('share_download'",
      "trackGrowthEvent('copy_invite')",
      'syncInviteRefBanner',
      'recordDailyReadingStreak',
      'buildLocalInviteUrl'
    ]) {
      assert.ok(mainJs.includes(expectedSnippet), `Expected growth wiring missing in src/main.js: ${expectedSnippet}`);
    }
  });

  it('SC-13-05: Track 4 Zero-Budget Thai Growth Playbook is complete, honest (zero hype), and ALL growth engine files pass the Strict Zero-Emoji Ban', () => {
    const playbookPath = path.join(PROJECT_ROOT, 'docs', 'SATI_GROWTH_PLAYBOOK.md');
    assert.equal(fs.existsSync(playbookPath), true, 'docs/SATI_GROWTH_PLAYBOOK.md must exist');

    const playbook = fs.readFileSync(playbookPath, 'utf8');
    assert.ok(playbook.length >= 6000, `Playbook must be >= 6000 chars, got ${playbook.length}`);
    assert.equal(HYPE_CLAIM_RE.test(playbook), false, 'Playbook must contain zero hyped/fake promises');

    // Verify all 5 required playbook sections, 10 video scripts, 6 community templates, UTM links, and 14-day table
    for (const token of [
      '/api/sati/metrics',
      'utm_source=tiktok',
      'utm_source=threads',
      'utm_source=fb_group',
      'utm_source=pantip',
      'สคริปต์ที่ 1',
      'สคริปต์ที่ 10',
      'รูปแบบที่ 1',
      'รูปแบบที่ 6',
      'vercel.json',
      'sitemap.xml',
      'Search Console',
      'Day 1',
      'Day 7',
      'Day 14'
    ]) {
      assert.ok(playbook.includes(token), `Playbook missing required strategic content: ${token}`);
    }

    const auditedFiles = [
      'backend/geminiProxyServer.js',
      'public/robots.txt',
      'public/sitemap.xml',
      'vercel.json',
      'src/data/tarot78.js',
      'src/data/lowPolyCardArt.js',
      'src/engine/qrMatrix.js',
      'src/engine/shareCardCanvas.js',
      'index.html',
      'src/i18n/translations.js',
      'src/main.js',
      'docs/SATI_GROWTH_PLAYBOOK.md',
      'tests/e2e/tier4-scenarios/sc13-growth-engine.test.mjs'
    ];

    for (const relPath of auditedFiles) {
      const fullPath = path.join(PROJECT_ROOT, relPath);
      assert.equal(fs.existsSync(fullPath), true, `Expected file missing: ${relPath}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.deepEqual(findEmojiLines(content, relPath), [], `Unicode emoji detected in ${relPath}`);
    }
  });

  it('SC-13-06: High-craft 512x768 obsidian-gold faceted low-poly card front & back textures render all Majors & Minors without flat beige margins', () => {
    assert.equal(CARD_W, 512, 'CARD_W must be 512');
    assert.equal(CARD_H, 768, 'CARD_H must be 768');
    assert.equal(VW, 256, 'Logical VW must be 256');
    assert.equal(VH, 384, 'Logical VH must be 384');
    assert.equal(deck.length, 78, 'Full Tarot deck must contain 78 cards');

    const cardByUid = new Map(deck.map((c) => [c.uid, c]));
    const wheelCard = cardByUid.get('M_10');
    const sunCard = cardByUid.get('M_19');
    const cupsAce = cardByUid.get('Cups_Ace');
    const swordsThree = cardByUid.get('Swords_Three');
    assert.ok(wheelCard && sunCard && cupsAce && swordsThree, 'Sampled Major & Minor cards must exist in deck');

    // Spy on 2D canvas drawing calls for uncached card fronts + card back
    const origCreateElement = globalThis.document.createElement.bind(globalThis.document);
    const drawRecords = [];
    const wrappedCtx = new WeakSet();

    globalThis.document.createElement = (tag) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        const rec = {
          canvas: el,
          scales: [],
          clips: 0,
          rects: [],
          fills: [],
          strokes: [],
          gradientStops: [],
          texts: []
        };
        const origGetCtx = el.getContext.bind(el);
        el.getContext = (type, ...rest) => {
          const ctx = origGetCtx(type, ...rest);
          if (type === '2d' && ctx && !wrappedCtx.has(ctx)) {
            const origScale = ctx.scale.bind(ctx);
            const origClip = ctx.clip.bind(ctx);
            const origFillRect = ctx.fillRect.bind(ctx);
            const origFill = ctx.fill.bind(ctx);
            const origStroke = ctx.stroke.bind(ctx);
            const origFillText = ctx.fillText.bind(ctx);
            const origLinearGrad = ctx.createLinearGradient.bind(ctx);
            const origRadialGrad = ctx.createRadialGradient.bind(ctx);

            ctx.scale = (sx, sy) => {
              rec.scales.push([sx, sy]);
              return origScale(sx, sy);
            };
            ctx.clip = (...args) => {
              rec.clips += 1;
              return origClip(...args);
            };
            ctx.fillRect = (x, y, w, h) => {
              rec.rects.push({ fillStyle: String(ctx.fillStyle), x, y, w, h });
              return origFillRect(x, y, w, h);
            };
            ctx.fill = (...args) => {
              rec.fills.push(String(ctx.fillStyle));
              return origFill(...args);
            };
            ctx.stroke = (...args) => {
              rec.strokes.push(String(ctx.strokeStyle));
              return origStroke(...args);
            };
            ctx.fillText = (text, x, y, maxW) => {
              rec.texts.push({ text: String(text), fillStyle: String(ctx.fillStyle), x, y, maxW });
              return origFillText(text, x, y, maxW);
            };
            const makeGradSpy = () => ({
              addColorStop(offset, color) {
                rec.gradientStops.push({ offset, color: String(color).toLowerCase() });
              }
            });
            ctx.createLinearGradient = (...args) => {
              origLinearGrad(...args);
              return makeGradSpy();
            };
            ctx.createRadialGradient = (...args) => {
              origRadialGrad(...args);
              return makeGradSpy();
            };
            wrappedCtx.add(ctx);
          }
          return ctx;
        };
        drawRecords.push(rec);
      }
      return el;
    };

    const assertParchmentGoldMarginRecord = (rec, label) => {
      assert.equal(rec.canvas.width, 512, `${label} canvas width must be 512`);
      assert.equal(rec.canvas.height, 768, `${label} canvas height must be 768`);
      assert.deepEqual(rec.scales[0], [2, 2], `${label} must scale 256x384 logical coords by 2x`);
      assert.ok(rec.clips >= 1, `${label} must clip scene/prism geometry cleanly`);
      assert.ok(
        rec.rects.some((r) => r.x === 0 && r.y === 0 && r.w === 256 && r.h === 384),
        `${label} must fill outer 256x384 base margin`
      );
      const stops = rec.gradientStops.map((s) => s.color);
      for (const parchmentStop of ['#f4ead6', '#eadbc0', '#decba8', '#381420', '#4d1d2d']) {
        assert.ok(stops.includes(parchmentStop), `${label} gradient missing warm parchment/burgundy stop ${parchmentStop}`);
      }
      for (const bevelTone of ['#faf2e3', '#f0e3cb', '#d8c39f', '#cbb38a']) {
        assert.ok(rec.fills.map((c) => c.toLowerCase()).includes(bevelTone), `${label} missing parchment bevel facet ${bevelTone}`);
      }
      for (const legacyBeige of ['#f3ebd8', '#efe5d2']) {
        assert.equal(stops.includes(legacyBeige), false, `${label} must not contain flat beige gradient stop ${legacyBeige}`);
        assert.equal(rec.fills.map((c) => c.toLowerCase()).includes(legacyBeige), false, `${label} must not fill flat beige ${legacyBeige}`);
      }
    };

    try {
      // 1. Wheel of Fortune (M_10) — sculpted 8-facet mandala + warm burgundy-gold cartouche
      drawRecords.length = 0;
      const wheelTex = createCardFrontTexture(wheelCard);
      assert.equal(wheelTex.image.width, 512);
      assert.equal(wheelTex.image.height, 768);
      assert.equal(wheelTex.colorSpace, 'srgb');
      assert.equal(drawRecords.length, 1);
      assertParchmentGoldMarginRecord(drawRecords[0], 'M_10 Wheel of Fortune');
      assert.ok(drawRecords[0].fills.length >= 120, 'Wheel of Fortune must render rich faceted low-poly mesh');
      assert.ok(drawRecords[0].texts.some((t) => t.text === 'ARCANA · X'));
      assert.ok(drawRecords[0].texts.some((t) => t.text === 'WHEEL OF FORTUNE' && t.fillStyle.toLowerCase() === '#f7e5b4'));
      assert.ok(drawRecords[0].texts.some((t) => t.text === wheelCard.th && t.fillStyle.toLowerCase() === '#f3d266'));

      // 2. The Sun (M_19) — cached or fresh 512x768 SRGB texture
      const sunTex = createCardFrontTexture(sunCard);
      assert.equal(sunTex.image.width, 512);
      assert.equal(sunTex.image.height, 768);
      assert.equal(sunTex.colorSpace, 'srgb');

      // 3. Minor Arcana: Cups_Ace & Swords_Three
      drawRecords.length = 0;
      const cupsAceTex = createCardFrontTexture(cupsAce);
      const swordsThreeTex = createCardFrontTexture(swordsThree);
      assert.equal(cupsAceTex.image.width, 512);
      assert.equal(cupsAceTex.image.height, 768);
      assert.equal(swordsThreeTex.image.width, 512);
      assert.equal(swordsThreeTex.image.height, 768);
      assert.equal(drawRecords.length, 2);
      assertParchmentGoldMarginRecord(drawRecords[0], 'Cups_Ace');
      assertParchmentGoldMarginRecord(drawRecords[1], 'Swords_Three');
      assert.ok(drawRecords[0].texts.some((t) => t.text === 'ACE · CUPS'));
      assert.ok(drawRecords[1].texts.some((t) => t.text === 'THREE · SWORDS'));

      // 4. Sanctuary Card Back Texture (512x768 ivory-cream parchment & champagne-gold prism + 16-ray sunburst)
      drawRecords.length = 0;
      const backTex = createCardBackTexture();
      assert.equal(backTex.image.width, 512);
      assert.equal(backTex.image.height, 768);
      assert.equal(backTex.colorSpace, 'srgb');
      assert.equal(createCardBackTexture(), backTex, 'createCardBackTexture must return cached singleton texture');
      assert.equal(drawRecords.length, 1);
      const backRec = drawRecords[0];
      assert.equal(backRec.canvas.width, 512, 'Card Back canvas width must be 512');
      assert.equal(backRec.canvas.height, 768, 'Card Back canvas height must be 768');
      assert.deepEqual(backRec.scales[0], [2, 2], 'Card Back must scale 256x384 logical coords by 2x');
      assert.ok(backRec.clips >= 1, 'Card Back must clip prism geometry cleanly');
      assert.ok(
        backRec.rects.some((r) => r.x === 0 && r.y === 0 && r.w === 256 && r.h === 384),
        'Card Back must fill outer 256x384 base margin'
      );
      const backStops = backRec.gradientStops.map((s) => s.color);
      for (const parchmentStop of ['#faf3e6', '#f2e6d1', '#e4d4b7', '#d8b467', '#b88d3e']) {
        assert.ok(backStops.includes(parchmentStop), `Card Back gradient missing ivory-gold stop ${parchmentStop}`);
      }
      for (const legacyBeige of ['#f3ebd8', '#efe5d2']) {
        assert.equal(backStops.includes(legacyBeige), false, `Card Back must not contain flat beige gradient stop ${legacyBeige}`);
        assert.equal(backRec.fills.map((c) => c.toLowerCase()).includes(legacyBeige), false, `Card Back must not fill legacy beige ${legacyBeige}`);
      }
      assert.ok(backRec.fills.length >= 90, 'Card back must render faceted ivory prism + celestial gold sunburst geometry');

      // 5. Full 78-card deck smoke render & LRU/cache parity at 512x768
      for (const card of deck) {
        const tex = createCardFrontTexture(card);
        assert.equal(tex.image.width, 512, `Card ${card.uid} width must be 512`);
        assert.equal(tex.image.height, 768, `Card ${card.uid} height must be 768`);
        assert.equal(tex.colorSpace, 'srgb');
        const url = getCardFrontDataURL(card);
        assert.ok(url.startsWith('data:image/png;base64,'), `getCardFrontDataURL(${card.uid}) must return PNG data URL`);
      }
      for (const rec of drawRecords) {
        for (const legacyBeige of ['#f3ebd8', '#efe5d2']) {
          assert.equal(
            rec.fills.map((c) => c.toLowerCase()).includes(legacyBeige),
            false,
            `Rendered deck card leaked flat beige fill ${legacyBeige}`
          );
        }
      }
    } finally {
      globalThis.document.createElement = origCreateElement;
    }
  });

  it('SC-13-07: Share preview preserves 9:16 aspect ratio, separates desktop FB link vs mobile file-share cleanly, removes misleading IG/TikTok buttons, removes AI from STORY_FOOTER_COPY, and passes zero-emoji audit', async () => {
    const html = fs.readFileSync(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
    const shareCanvasJs = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'engine', 'shareCardCanvas.js'), 'utf8');
    const lowPolyArtJs = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'data', 'lowPolyCardArt.js'), 'utf8');

    // 1. #modal-share-preview aspect-ratio preservation & honest Approach-A controls
    const shareModalStart = html.indexOf('id="modal-share-preview"');
    assert.ok(shareModalStart !== -1, '#modal-share-preview must exist in index.html');
    const shareModalEnd = html.indexOf('</dialog>', shareModalStart);
    assert.ok(shareModalEnd !== -1, '#modal-share-preview must close with </dialog>');
    const shareModalHtml = html.slice(shareModalStart, shareModalEnd + '</dialog>'.length);

    const previewImgTag = shareModalHtml.match(/<img\s+[^>]*id="share-preview-img"[^>]*>/)?.[0] || '';
    assert.ok(previewImgTag, '#share-preview-img must exist inside #modal-share-preview');
    for (const cls of ['w-auto', 'h-auto', 'max-w-full', 'object-contain', 'mx-auto']) {
      assert.ok(previewImgTag.includes(cls), `#share-preview-img missing aspect-preservation class: ${cls}`);
    }
    assert.match(previewImgTag, /max-h-\[(?:48|52)d?vh\]/, '#share-preview-img missing viewport height cap');
    const previewWrapperMatch = shareModalHtml.match(/<div\s+class="[^"]*items-start[^"]*">\s*<img\s+[^>]*id="share-preview-img"/);
    assert.ok(previewWrapperMatch, '#share-preview-img parent flex container must include items-start');

    // Approach A: misleading IG/TikTok buttons that fell back to download must be removed
    for (const removedId of ['btn-share-instagram', 'btn-share-tiktok']) {
      assert.equal(shareModalHtml.includes(`id="${removedId}"`), false, `Misleading button #${removedId} must be removed from #modal-share-preview`);
      assert.equal(mainJs.includes(removedId), false, `Removed listener/reference #${removedId} must not remain in src/main.js`);
    }

    const fbBtnRe = /<button[^>]*id="btn-share-facebook"[^>]*type="button"[^>]*>[\s\S]*?<svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>[\s\S]*?data-i18n="btnShareFacebook"[\s\S]*?<\/button>/;
    assert.ok(fbBtnRe.test(shareModalHtml), '#btn-share-facebook must render inline brand SVG (aria-hidden="true") and data-i18n="btnShareFacebook"');
    assert.ok(
      /id="share-platform-hint"[^>]*data-i18n="sharePlatformHintDesktop"/.test(shareModalHtml),
      '#share-platform-hint with data-i18n="sharePlatformHintDesktop" must exist in #modal-share-preview'
    );
    for (const preservedBtn of [
      'btn-share-fmt-standard',
      'btn-share-fmt-story',
      'btn-download-share-png',
      'btn-native-share-png',
      'btn-copy-invite-link',
      'btn-share-facebook'
    ]) {
      assert.ok(shareModalHtml.includes(`id="${preservedBtn}"`), `Required share button #${preservedBtn} must remain intact`);
    }

    // 2. STORY_FOOTER_COPY zero-"AI" persona immersion & obsidian card slot glow/smoothing
    const storyFooterBlock = shareCanvasJs.match(/const STORY_FOOTER_COPY\s*=\s*\{[\s\S]*?\n\};/)?.[0] || '';
    assert.ok(storyFooterBlock.length > 50, 'STORY_FOOTER_COPY constant must exist in shareCardCanvas.js');
    assert.equal(/\bAI\b/i.test(storyFooterBlock), false, 'STORY_FOOTER_COPY must contain zero "AI" tokens');
    assert.equal(shareCanvasJs.includes('#efe5d2'), false, 'shareCardCanvas.js must replace legacy #efe5d2 beige card backing plate');
    assert.ok(shareCanvasJs.includes("ctx.imageSmoothingQuality = 'high'"), 'shareCardCanvas.js must enable high-quality smoothing');

    // Compact social Story URLs stay <= 96 bytes and decode cleanly via ISO QR
    for (const [ref, utmSource] of [
      ['ig_story', 'instagram'],
      ['tiktok_story', 'tiktok'],
      ['fb_story', 'facebook'],
      ['ig_story', 'instagram_story_campaign_very_long_utm_source_tag']
    ]) {
      const socialUrl = buildInviteShareUrl({ cardUid: 'Pentacles_Queen', ref, utmSource });
      assert.ok(
        Buffer.byteLength(socialUrl, 'utf8') <= 96,
        `Social share URL exceeded 96 bytes (${Buffer.byteLength(socialUrl, 'utf8')}): ${socialUrl}`
      );
      const qr = generateQrMatrix(socialUrl);
      assert.ok(qr.version <= 5, `Compact social URL should fit within QR V5, got V${qr.version}`);
      assert.equal(verifyAndDecodeIsoQr(qr), socialUrl);
    }

    // Spy on rendered story9x16 texts across th/en/zh to verify updated subBadges & zero "AI"
    const origCreateElement = globalThis.document.createElement.bind(globalThis.document);
    const renderedStoryTexts = [];
    let sawHighSmoothing = false;
    globalThis.document.createElement = (tag) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        const origGetCtx = el.getContext.bind(el);
        el.getContext = (type, ...rest) => {
          const ctx = origGetCtx(type, ...rest);
          if (type === '2d' && ctx) {
            const origFillText = ctx.fillText.bind(ctx);
            ctx.fillText = (text, x, y, maxW) => {
              if (ctx.imageSmoothingQuality === 'high' && ctx.imageSmoothingEnabled === true) {
                sawHighSmoothing = true;
              }
              renderedStoryTexts.push(String(text));
              return origFillText(text, x, y, maxW);
            };
          }
          return ctx;
        };
      }
      return el;
    };

    try {
      const expectedSubBadges = [
        ['th', 'ไพ่ทาโรต์ 3 มิติ · ทักษาไทย · หมอดูสติ'],
        ['en', '3D Tarot · Thai Thaksa · Master Sati'],
        ['zh', '3D 立体塔罗 · 泰式命理 · 思谛']
      ];
      for (const [lang, expectedSubBadge] of expectedSubBadges) {
        renderedStoryTexts.length = 0;
        await generateReadingShareCardDataURL({
          entry: {
            speaker: 'สติ',
            role: 'sati',
            text: 'จังหวะชีวิตกำลังหมุนเปิดรับโอกาสใหม่ที่มั่นคง',
            meta: { cards: [deck[10]] }
          },
          question: 'แนวโน้มการงานเดือนนี้',
          breakdown: {
            isNatal10: false,
            primaryCards: [{ card: deck[10], posLabel: '#1', isCited: true }]
          },
          user: { nickname: 'Bom', dayName: 'Tuesday', birthCard: 'The Hermit' },
          lang,
          format: 'story9x16',
          utmSource: 'instagram'
        });
        assert.ok(
          renderedStoryTexts.includes(expectedSubBadge),
          `Rendered story9x16 (${lang}) missing expected subBadge: ${expectedSubBadge}`
        );
        for (const txt of renderedStoryTexts) {
          assert.equal(/\bAI\b/.test(txt), false, `Rendered story9x16 (${lang}) leaked "AI" in copy: ${txt}`);
          assert.equal(EMOJI_RE.test(txt), false, `Rendered story9x16 (${lang}) leaked emoji in copy: ${txt}`);
        }
      }
      assert.equal(sawHighSmoothing, true, 'story9x16 canvas must render with imageSmoothingQuality="high"');
    } finally {
      globalThis.document.createElement = origCreateElement;
    }

    // 3. Localized social share i18n keys across th/en/zh (zero emojis, zero "AI")
    for (const lang of ['th', 'en', 'zh']) {
      for (const key of ['btnNativeSharePng', 'btnShareFacebook', 'sharePlatformHintMobile', 'sharePlatformHintDesktop', 'toastFacebookShareOpened']) {
        const val = translations.t(lang, key);
        assert.ok(typeof val === 'string' && val.trim().length > 0 && val !== key, `Missing social i18n ${lang}.${key}`);
        assert.equal(EMOJI_RE.test(val), false, `Emoji detected in ${lang}.${key}`);
        assert.equal(/\bAI\b/i.test(val), false, `"AI" token detected in ${lang}.${key}`);
      }
      const sampleUrl = 'https://sati-tarot-3d.vercel.app/?ref=fb_share&card=M_10&utm_source=facebook';
      const captionWithCard = translations.t(lang, 'shareSocialCaptionFmt', 'Wheel of Fortune', sampleUrl);
      const captionFallback = translations.t(lang, 'shareSocialCaptionFmt', '', sampleUrl);
      assert.ok(captionWithCard.includes('Wheel of Fortune') && captionWithCard.includes(sampleUrl));
      assert.ok(captionFallback.includes(sampleUrl) && captionFallback !== captionWithCard);
      for (const dynamicStr of [captionWithCard, captionFallback]) {
        assert.equal(EMOJI_RE.test(dynamicStr), false, `Emoji detected in dynamic social string (${lang}): ${dynamicStr}`);
        assert.equal(/\bAI\b/i.test(dynamicStr), false, `"AI" detected in dynamic social string (${lang}): ${dynamicStr}`);
      }
    }

    // 4. Device-aware Approach-A controller wiring & honest Facebook sharer in src/main.js
    for (const snippet of [
      'function canUseNativeFileShare()',
      'function syncShareActionButtonsForDevice()',
      'async function shareLinkToFacebook()',
      'function triggerSharePngDownload(dataUrl)',
      'function resolveTopCardTitleForShare(',
      "'fb_share'",
      "trackGrowthEvent('share_download', { shareType: 'facebook' })",
      "if (err?.name === 'AbortError') return;",
      'https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}&quote=${encodeURIComponent(caption)}',
      "window.open?.(fbUrl, '_blank', 'noopener,noreferrer');",
      "document.getElementById('btn-share-facebook')?.addEventListener('click'"
    ]) {
      assert.ok(mainJs.includes(snippet), `Missing expected Approach-A share wiring in src/main.js: ${snippet}`);
    }

    const fbFnStart = mainJs.indexOf('async function shareLinkToFacebook()');
    const fbFnEnd = mainJs.indexOf('document.getElementById(\'btn-share-facebook\')', fbFnStart);
    assert.ok(fbFnStart !== -1 && fbFnEnd !== -1, 'shareLinkToFacebook block boundaries missing');
    const fbFnBody = mainJs.slice(fbFnStart, fbFnEnd);
    assert.equal(fbFnBody.includes('triggerSharePngDownload'), false, 'shareLinkToFacebook must never trigger surprise PNG download');

    // Ensure no unsafe window.open calls without noopener,noreferrer exist in src/main.js
    const windowOpenCalls = mainJs.match(/window\.open(?:\?\.)?\([^)]*\)/g) || [];
    assert.ok(windowOpenCalls.length >= 1, 'Expected Facebook sharer window.open?.() call in src/main.js');
    for (const callExpr of windowOpenCalls) {
      assert.ok(callExpr.includes('noopener') && callExpr.includes('noreferrer'), `Unsafe window.open call missing noopener,noreferrer: ${callExpr}`);
    }

    // 5. Zero-Emoji verification across lowPolyCardArt.js and all touched modules
    assert.deepEqual(findEmojiLines(lowPolyArtJs, 'src/data/lowPolyCardArt.js'), []);
    assert.deepEqual(findEmojiLines(shareCanvasJs, 'src/engine/shareCardCanvas.js'), []);
    assert.deepEqual(findEmojiLines(html, 'index.html'), []);
    assert.deepEqual(findEmojiLines(mainJs, 'src/main.js'), []);
  });
});
