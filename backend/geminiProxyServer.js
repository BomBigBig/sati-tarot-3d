/**
 * SATI Backend Proxy Server & State Persistence (Node.js / Express + @google/genai)
 * - Smart Tiered Free Routing (live-verified free tier):
 *   * Deep Tier (10-card / decision / timing / calibration / self-insight / complex): gemini-4-helium -> gemini-3-flash-preview -> gemini-3.8-flash -> gemini-3.7-flash -> gemini-4-hydrogen -> gemini-3.6-flash -> gemini-3.5-flash -> gemini-3.1-flash-lite
 *   * Fast Tier (quick 1-3 card / same-spread follow-up chat): gemini-3-flash-preview -> gemini-4-helium -> gemini-3.1-flash-lite -> gemini-3.7-flash -> gemini-3.8-flash -> gemini-3.5-flash -> gemini-3.6-flash -> gemini-4-hydrogen
 * - เก็บ GEMINI_API_KEY ไว้ฝั่งเซิร์ฟเวอร์อย่างปลอดภัย (ผู้ใช้ไม่ต้องกรอก API Key เอง)
 * - หากยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ จะส่งสัญญาณ fallback ให้ฝั่ง Client ใช้สมองทักษา satiBrain.js อัตโนมัติ
 */
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import { GoogleGenAI } from '@google/genai';
import { hydrateDeckCards } from '../src/data/tarot78.js';
import {
  getLocalizedCardData,
  getLocalizedCelticPositions,
  getLocalizedFuture10Positions,
  getSpread3PresetInfo,
  inferDynamicSpread3Lens
} from '../src/data/tarot78I18n.js';
import {
  computeAnnualThaksa,
  computeAstroCardIntersection,
  computeNatalProfile,
  detectTopicAndIntent,
  getThaksaColorGuidance
} from '../src/engine/satiBrain.js';
import {
  getBangkokCalendarParts,
  analyzePositionalElementalDignity,
  getDecanTimingProfile,
  diagnoseReversedCard,
  analyzeSpreadCausalDynamics,
  selectDomainThaksaFocus,
  computeUpcomingThaksaWindows,
  computeThai7Number9Base,
  computeTarotQuintessence,
  computeSiderealPlanetaryTransits,
  computeThaiSiderealLagna,
  computeHolisticNameEnergy
} from '../src/engine/divinationScience.js';
import {
  BASE_CREDIT_PRICE_THB,
  CREDIT_COSTS,
  CREDIT_PACKS,
  CREDIT_VOLUME_TIERS,
  MONTHLY_FREE_RESET_FLOOR,
  STARTER_FREE_CREDITS,
  SUBSCRIPTION_PLANS,
  applyCustomTopUp,
  applySubscriptionPlan,
  applyTopUpPack,
  getDefaultBillingAccount,
  normalizeBillingAccount,
  resolveReadingTier
} from '../src/engine/billingConfig.js';
import {
  buildMindfulCommunicationPlan,
  detectSelfRoastIntent,
  formatMindfulPromptBlock
} from '../src/engine/satiPsychology.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const DB_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'sati-data')
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'users_db.json');
const FEEDBACK_FILE = path.join(DB_DIR, 'feedback_db.json');
const ANALYTICS_FILE = path.join(DB_DIR, 'analytics_db.json');
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ENV_FILE = path.join(__dirname, '..', '.env');
export const PRIMARY_GEMINI_MODEL = 'gemini-3-flash-preview';
export const FAST_GEMINI_MODEL = 'gemini-3-flash-preview';
export const FAST_GEMINI_TIMEOUT_MS = 16000;
export const DEEP_GEMINI_TIMEOUT_MS = 24000;
export const MAX_TOTAL_READ_MS = 50000;
export const GEMINI_MODEL_ORDER = [
  'gemini-3-flash-preview',
  'gemini-4-helium',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-4-hydrogen'
];
export const FAST_GEMINI_MODEL_ORDER = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-4-helium',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-4-hydrogen'
];
const COOLDOWN_ERROR_RE = /429|RESOURCE_EXHAUSTED|quota|503|504|UNAVAILABLE|DEADLINE_EXCEEDED|high[\s-]+demand|timeout|timed[\s-]*out|ETIMEDOUT|ECONNRESET|AbortError|404|NOT_FOUND|no longer available/i;
const modelCooldownUntil = new Map();

export function resolveThinkingConfigForRequest(body = {}, model = PRIMARY_GEMINI_MODEL) {
  const safeBody = body && typeof body === 'object' ? body : {};
  const spreadArr = Array.isArray(safeBody.activeSpread) && safeBody.activeSpread.length > 0
    ? safeBody.activeSpread
    : (Array.isArray(safeBody.cards) ? safeBody.cards : []);
  const spreadTypeNorm = String(safeBody.spreadType || '').trim().toLowerCase();
  const isTenCard = Boolean(safeBody.isNatal10)
    || Boolean(safeBody.isFuture10)
    || spreadTypeNorm === 'natal10'
    || spreadTypeNorm === 'future10'
    || spreadArr.length >= 10;
  const qText = String(safeBody.question || '').trim();
  const intent = safeBody.questionProfile?.intent || '';
  const subDomain = safeBody.questionProfile?.subDomain || safeBody.questionProfile?.topic || '';
  const isDecision = intent === 'decision'
    || inferDynamicSpread3Lens(qText, 'past_present_future') === 'decision_ab_verdict'
    || /(ควร.*หรือ(?!เปล่า|ป่าว|ปล่าว|ไม่|ยัง)|ดีไหม\s*หรือ|ย้าย.*หรือ.*อยู่ต่อ|ลาออกดีไหม|ลาออก.*หรือ|เลือกทางไหน|ระหว่าง.*กับ|คุ้มไหม|should i .* or |stay or |switch or |还是|或者)/i.test(qText);
  const isLuckyQuery = subDomain === 'lucky'
    || /สี(?:รถ|เสื้อ|บ้าน|กระเป๋า|อะไร)?\s*(?:ที่)?(?:ถูกโฉลก|มงคล|กาลกิณี|นำโชค|เหมาะ|ควรใช้)|(?:เลี่ยง|ห้ามใช้|ไม่ถูกโฉลก).*สี|สีรถ|สีถูกโฉลก|สีมงคล|สีกาลกิณี|สีเสื้อ|สีนำโชค|lucky color|auspicious color|幸运色/i.test(qText);
  const isTimingQuery = intent === 'timing'
    || Boolean(safeBody.questionProfile?.isAgeTiming)
    || /อายุเท่าไร|อายุเท่าไหร่|ตอนอายุ|ปีไหน|เมื่อไหร่|อีกนานไหม|นานแค่ไหน|กี่เดือน|กี่ปี|ช่วงไหน|what age|when will|how soon|几岁|什么时候/i.test(qText);
  const isComplexLensQuery = qText.length >= 65 && (
    intent === 'other_person'
    || subDomain === 'self'
    || /(?:เขา|เธอ|เค้า|แฟน|คนคุย).{0,24}(?:คิดยังไง|รู้สึกยังไง|จริงใจ|กลับมา)|นิสัย|จุดบอด|blind spot|personality/i.test(qText)
  );
  const calibList = Array.isArray(safeBody.calibrationFeedback)
    ? safeBody.calibrationFeedback.filter((c) => c && typeof c === 'object')
    : [];
  const latestCalib = calibList[calibList.length - 1] || null;
  const hasCalibCorrection = Boolean(latestCalib && latestCalib.verdict === 'inaccurate');
  const isComplexQuery = qText.length >= 110 && /(และ|แต่|เพราะ|หรือ|ส่วน|ขณะที่|however|because|although)/i.test(qText);
  const isSelfInsight = !Boolean(safeBody.isSameSpreadFollowUp) && (detectSelfRoastIntent(qText) || subDomain === 'self');
  const isHighStakesOutcome = !Boolean(safeBody.isSameSpreadFollowUp)
    && (intent === 'outcome' || intent === 'why')
    && (qText.length >= 45 || /(ลาออก|แต่งงาน|หย่า|ลงทุน|ซื้อบ้าน|ซื้อรถ|กู้เงิน|คดี|ฟ้อง|ผ่าตัด|ป่วย|ย้ายประเทศ|ธุรกิจ)/i.test(qText));
  const isMultiCardSpread = !Boolean(safeBody.isSameSpreadFollowUp) && spreadArr.length >= 3;

  const isDeepTrigger = (
    isTenCard
    || isDecision
    || isLuckyQuery
    || isTimingQuery
    || isComplexLensQuery
    || hasCalibCorrection
    || isComplexQuery
    || isSelfInsight
    || isHighStakesOutcome
    || isMultiCardSpread
  );
  const m = String(model || PRIMARY_GEMINI_MODEL);
  const isGemini4 = /^gemini-4/i.test(m);
  const isGemini3Preview = /^gemini-3-flash-preview$/i.test(m);
  const usesThinkingLevel = isGemini4 || isGemini3Preview;
  const isLite = /-lite\b/i.test(m);
  const isFullTenCard = isTenCard && !isGemini4 && !isLite;
  const thinkingLevel = (isTenCard && isGemini3Preview)
    ? 'high'
    : (isDeepTrigger ? 'medium' : 'low');
  const isMedium = thinkingLevel === 'medium' || thinkingLevel === 'high';
  const maxOutputTokens = isGemini3Preview
    ? (thinkingLevel === 'high' ? 4800 : (isMedium ? 3800 : 2600))
    : (isGemini4
        ? (isMedium ? 4096 : 2600)
        : (isFullTenCard ? 4096 : (isMedium ? 3600 : 2400)));
  const thinkingBudget = usesThinkingLevel
    ? undefined
    : (isFullTenCard ? 2048 : (isMedium ? 1024 : 384));
  const reason = isTenCard
    ? '10_card_spread'
    : isDecision
      ? 'major_decision'
      : hasCalibCorrection
        ? 'calibration_correction'
        : isLuckyQuery
          ? 'lucky_thaksa'
          : isTimingQuery
            ? 'timing_query'
            : isComplexLensQuery
              ? 'complex_interpersonal_self'
              : isSelfInsight
                ? 'self_insight'
                : isHighStakesOutcome
                  ? 'high_stakes_outcome'
                  : isComplexQuery
                    ? 'complex_query'
                    : isMultiCardSpread
                      ? 'multi_card_synthesis'
                      : 'fast_query';

  return {
    tier: thinkingLevel,
    thinkingLevel,
    maxOutputTokens,
    ...(thinkingBudget !== undefined ? { thinkingBudget } : {}),
    reason
  };
}

export function buildModelGenerateConfig(model = PRIMARY_GEMINI_MODEL, systemInstruction = SATI_SYSTEM_PROMPT, routingOptions = undefined) {
  const m = String(model || PRIMARY_GEMINI_MODEL);
  const config = { systemInstruction };
  const hasRouting = Boolean(routingOptions && typeof routingOptions === 'object');
  const level = hasRouting && (routingOptions.thinkingLevel === 'high' || routingOptions.thinkingLevel === 'medium')
    ? routingOptions.thinkingLevel
    : 'low';
  const isDeep = level === 'medium' || level === 'high';
  const usesThinkingLevel = /^gemini-4/i.test(m) || /^gemini-3-flash-preview$/i.test(m);

  if (usesThinkingLevel) {
    const defaultMaxTokens = /^gemini-3-flash-preview$/i.test(m)
      ? (level === 'high' ? 4800 : isDeep ? 3800 : 2600)
      : (level === 'high' ? 6144 : isDeep ? 4096 : 2600);
    config.maxOutputTokens = hasRouting
      ? (Number(routingOptions.maxOutputTokens) || defaultMaxTokens)
      : defaultMaxTokens;
    config.thinkingConfig = { thinkingLevel: level };
  } else {
    const defaultMaxTokens = isDeep ? 3600 : 2400;
    config.maxOutputTokens = hasRouting
      ? (Number(routingOptions.maxOutputTokens) || defaultMaxTokens)
      : defaultMaxTokens;
    if (!/^gemini-3(?:\.[1-9]|-)/i.test(m)) {
      config.temperature = 0.8;
    }
    config.thinkingConfig = {
      thinkingBudget: hasRouting
        ? (Number(routingOptions.thinkingBudget) || (isDeep ? 1024 : 384))
        : 384
    };
  }
  return config;
}

export function isModelOnCooldown(model, now = Date.now()) {
  const until = modelCooldownUntil.get(model) || 0;
  if (until > now) return true;
  if (until > 0) modelCooldownUntil.delete(model);
  return false;
}

export function markModelQuotaCooldown(model, errMsg = '', now = Date.now()) {
  const msg = String(errMsg || '');
  const isRetired = /404|NOT_FOUND|no longer available/i.test(msg);
  const isDaily = /perday|daily|rpd/i.test(msg);
  const isTransient = /503|504|UNAVAILABLE|DEADLINE_EXCEEDED|high[\s-]+demand|timeout|timed[\s-]*out|ETIMEDOUT|ECONNRESET|AbortError/i.test(msg);
  const ttlMs = isRetired ? 60 * 60_000 : (isDaily ? 15 * 60_000 : (isTransient ? 30_000 : 60_000));
  modelCooldownUntil.set(model, now + ttlMs);
  return now + ttlMs;
}

export function resetModelCooldownForTest() {
  modelCooldownUntil.clear();
}
const READ_RATE_LIMIT_WINDOW_MS = 60_000;
const READ_RATE_LIMIT_MAX = 20;
const STATE_RATE_LIMIT_MAX = 60;
const FEEDBACK_RATE_LIMIT_MAX = 8;
const EVENT_RATE_LIMIT_MAX = 60;
const MAX_STATE_RECORD_BYTES = 350_000;
const MAX_STATE_ARCHIVES = 25;
const MAX_STATE_CHAT_HISTORY = 120;
const MAX_DB_ACCOUNTS = 500;
const MAX_FEEDBACK_ENTRIES = 500;
const MAX_ANALYTICS_DAYS = 60;
const MAX_ANALYTICS_TAG_BUCKETS = 200;

export const ALLOWED_GROWTH_EVENTS = Object.freeze([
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
]);
export const PHASE1_VALIDATION_EVENTS = Object.freeze([
  'calib_accurate',
  'calib_inaccurate',
  'support_open',
  'support_qr_save',
  'support_pledge',
  'feedback_submit',
  'privacy_open',
  'returning_visit'
]);
const ALLOWED_GROWTH_EVENT_SET = new Set([
  ...ALLOWED_GROWTH_EVENTS,
  ...PHASE1_VALIDATION_EVENTS
]);
const SYNC_TOKEN_RE = /^[a-zA-Z0-9_-]{16,128}$/;
const ANALYTICS_TAG_RE = /^[a-zA-Z0-9_.:/-]{1,64}$/;
const IPV4_TAG_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const IPV6_TAG_RE = /^[0-9a-fA-F:]{2,39}$/;

function createSlidingWindowLimiter(defaultLimit, defaultWindowMs) {
  const buckets = new Map();
  return {
    check(ipKey, now = Date.now(), limit = defaultLimit, windowMs = defaultWindowMs) {
      const key = String(ipKey || 'unknown').trim() || 'unknown';
      if (buckets.size > 500) {
        for (const [k, stamps] of buckets.entries()) {
          const fresh = stamps.filter((t) => now - t < windowMs);
          if (fresh.length === 0) buckets.delete(k);
          else buckets.set(k, fresh);
        }
      }
      const existing = (buckets.get(key) || []).filter((t) => now - t < windowMs);
      if (existing.length >= limit) {
        buckets.set(key, existing);
        return { allowed: false, remaining: 0 };
      }
      existing.push(now);
      buckets.set(key, existing);
      return { allowed: true, remaining: Math.max(0, limit - existing.length) };
    },
    reset() {
      buckets.clear();
    }
  };
}

const readLimiter = createSlidingWindowLimiter(READ_RATE_LIMIT_MAX, READ_RATE_LIMIT_WINDOW_MS);
const stateLimiter = createSlidingWindowLimiter(STATE_RATE_LIMIT_MAX, READ_RATE_LIMIT_WINDOW_MS);
const feedbackLimiter = createSlidingWindowLimiter(FEEDBACK_RATE_LIMIT_MAX, READ_RATE_LIMIT_WINDOW_MS);
const eventLimiter = createSlidingWindowLimiter(EVENT_RATE_LIMIT_MAX, READ_RATE_LIMIT_WINDOW_MS);

export function checkReadRateLimit(ipKey, now = Date.now(), limit = READ_RATE_LIMIT_MAX, windowMs = READ_RATE_LIMIT_WINDOW_MS) {
  return readLimiter.check(ipKey, now, limit, windowMs);
}

export function resetReadRateLimitForTest() {
  readLimiter.reset();
}

export function checkStateRateLimit(ipKey, now = Date.now(), limit = STATE_RATE_LIMIT_MAX, windowMs = READ_RATE_LIMIT_WINDOW_MS) {
  return stateLimiter.check(ipKey, now, limit, windowMs);
}

export function resetStateRateLimitForTest() {
  stateLimiter.reset();
}

export function checkFeedbackRateLimit(ipKey, now = Date.now(), limit = FEEDBACK_RATE_LIMIT_MAX, windowMs = READ_RATE_LIMIT_WINDOW_MS) {
  return feedbackLimiter.check(ipKey, now, limit, windowMs);
}

export function resetFeedbackRateLimitForTest() {
  feedbackLimiter.reset();
}

export function checkEventRateLimit(ipKey, now = Date.now(), limit = EVENT_RATE_LIMIT_MAX, windowMs = READ_RATE_LIMIT_WINDOW_MS) {
  return eventLimiter.check(ipKey, now, limit, windowMs);
}

export function resetEventRateLimitForTest() {
  eventLimiter.reset();
}

try {
  fs.mkdirSync(DB_DIR, { recursive: true });
} catch {
  // read-only filesystem fallback handled gracefully on writes
}

function loadProjectEnv() {
  try {
    if (!fs.existsSync(ENV_FILE)) return;
    const raw = fs.readFileSync(ENV_FILE, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (k && v && !process.env[k]) {
        process.env[k] = v;
      }
    }
  } catch {
    // ignore malformed .env file
  }
}

loadProjectEnv();

export function getGeminiApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
}

export function resolveClientTimeoutMs(routing = null) {
  const level = String(routing?.thinkingLevel || 'low').toLowerCase();
  return (level === 'medium' || level === 'high') ? DEEP_GEMINI_TIMEOUT_MS : FAST_GEMINI_TIMEOUT_MS;
}

function createGeminiClient(apiKey, options = {}, timeoutMs = FAST_GEMINI_TIMEOUT_MS) {
  if (typeof options?.createAiClient === 'function') {
    return options.createAiClient(apiKey);
  }
  return new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } });
}

export function getCandidateGeminiModels(body = null) {
  let baseOrder = GEMINI_MODEL_ORDER;
  if (body && typeof body === 'object') {
    const requestedTier = String(body.readingTier || '').trim().toLowerCase();
    if (requestedTier === 'standard') {
      baseOrder = FAST_GEMINI_MODEL_ORDER;
    } else if (requestedTier === 'highest') {
      baseOrder = GEMINI_MODEL_ORDER;
    } else {
      const route = resolveThinkingConfigForRequest(body, PRIMARY_GEMINI_MODEL);
      baseOrder = (route.thinkingLevel === 'medium' || route.thinkingLevel === 'high') ? GEMINI_MODEL_ORDER : FAST_GEMINI_MODEL_ORDER;
    }
  }
  const activeOrder = baseOrder.filter((m) => !isModelOnCooldown(m));
  return activeOrder.length > 0 ? activeOrder : baseOrder;
}

function resolveClientIp(req) {
  const fwd = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || req.socket?.remoteAddress || 'unknown';
}

function writeSseEvent(res, eventName, payload) {
  if (!res || res.writableEnded || res.destroyed) return false;
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

export function hashSyncToken(rawToken) {
  if (typeof rawToken !== 'string') return '';
  const trimmed = rawToken.trim();
  if (!SYNC_TOKEN_RE.test(trimmed)) return '';
  return crypto.createHash('sha256').update(trimmed).digest('hex');
}

function syncTokenHashesMatch(expectedHex, actualHex) {
  if (!expectedHex || !actualHex || expectedHex.length !== actualHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(actualHex, 'hex'));
  } catch {
    return false;
  }
}

function stripInternalStateFields(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return record;
  const out = { ...record };
  delete out._syncTokenHash;
  delete out._auth;
  return out;
}

export function sanitizeStateRecordForStorage(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
  const clean = { ...record };
  delete clean._syncTokenHash;
  delete clean._auth;
  if (Array.isArray(clean.sessionArchives) && clean.sessionArchives.length > MAX_STATE_ARCHIVES) {
    clean.sessionArchives = clean.sessionArchives.slice(0, MAX_STATE_ARCHIVES);
  }
  if (Array.isArray(clean.chatHistory) && clean.chatHistory.length > MAX_STATE_CHAT_HISTORY) {
    clean.chatHistory = clean.chatHistory.slice(-MAX_STATE_CHAT_HISTORY);
  }
  return clean;
}

export function pruneUsersDbMap(db, maxAccounts = MAX_DB_ACCOUNTS) {
  if (!db || typeof db !== 'object') return {};
  const entries = Object.entries(db);
  if (entries.length <= maxAccounts) return db;
  entries.sort((a, b) => {
    const ta = Date.parse(a[1]?.updatedAt || 0) || 0;
    const tb = Date.parse(b[1]?.updatedAt || 0) || 0;
    return tb - ta;
  });
  return Object.fromEntries(entries.slice(0, maxAccounts));
}

function readJsonFileSafe(targetFile, fallback) {
  try {
    if (fs.existsSync(targetFile)) {
      return JSON.parse(fs.readFileSync(targetFile, 'utf8'));
    }
  } catch {
    // ignore corrupt file and return fallback
  }
  return fallback;
}

export function sanitizeAnalyticsTag(value, maxLen = 48) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('@')) return '';
  if (IPV4_TAG_RE.test(trimmed)) return '';
  if (trimmed.includes(':') && IPV6_TAG_RE.test(trimmed)) return '';
  if (!ANALYTICS_TAG_RE.test(trimmed)) return '';
  const clean = trimmed.slice(0, maxLen);
  if (!clean || clean === '__proto__' || clean === 'constructor' || clean === 'prototype') {
    return '';
  }
  return clean;
}

function normalizeAnalyticsCounterMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, val] of Object.entries(raw)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const count = Number(val);
    if (Number.isFinite(count) && count > 0) {
      out[key] = Math.floor(count);
    }
  }
  return out;
}

function normalizeAnalyticsDb(raw) {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const rawByDay = base.byDay && typeof base.byDay === 'object' && !Array.isArray(base.byDay) ? base.byDay : {};
  const byDay = {};
  for (const [day, counts] of Object.entries(rawByDay)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      byDay[day] = normalizeAnalyticsCounterMap(counts);
    }
  }
  return {
    totals: normalizeAnalyticsCounterMap(base.totals),
    byDay: pruneAnalyticsByDay(byDay),
    refs: normalizeAnalyticsCounterMap(base.refs),
    utmSources: normalizeAnalyticsCounterMap(base.utmSources),
    langs: normalizeAnalyticsCounterMap(base.langs),
    modes: normalizeAnalyticsCounterMap(base.modes),
    updatedAt: typeof base.updatedAt === 'string' ? base.updatedAt : null
  };
}

function pruneAnalyticsByDay(byDay, maxDays = MAX_ANALYTICS_DAYS) {
  const keys = Object.keys(byDay || {}).sort();
  if (keys.length <= maxDays) return byDay;
  const pruned = {};
  for (const k of keys.slice(-maxDays)) {
    pruned[k] = byDay[k];
  }
  return pruned;
}

function incrementTagBucket(mapObj, key, maxEntries = MAX_ANALYTICS_TAG_BUCKETS) {
  if (!key) return mapObj;
  const next = {
    ...(mapObj || {}),
    [key]: (Number(mapObj?.[key]) || 0) + 1
  };
  const entries = Object.entries(next);
  if (entries.length <= maxEntries) return next;
  entries.sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0));
  return Object.fromEntries(entries.slice(0, maxEntries));
}

function calcRatePct(numerator, denominator) {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.min(100, Math.max(0, Number(((numerator / denominator) * 100).toFixed(1))));
}

function buildTopTagList(mapObj, limit = 10) {
  return Object.entries(mapObj || {})
    .map(([key, count]) => ({ key, count: Number(count) || 0 }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

export function buildAnalyticsMetricsSummary(analyticsDb, feedbackDb = []) {
  const db = normalizeAnalyticsDb(analyticsDb);
  const totals = { ...db.totals };
  const n = (event) => Number(totals[event]) || 0;
  const pageViews = n('page_view');
  const readingDenom = n('cards_drawn') + n('instant_try_start');
  const shareDenom = n('reading_done') + n('instant_try_done');
  const calibAccurate = n('calib_accurate');
  const calibInaccurate = n('calib_inaccurate');
  const supportOpens = n('support_open');
  const supportQrSaves = n('support_qr_save');
  const supportPledges = n('support_pledge');
  const returningVisits = n('returning_visit');
  const fbList = Array.isArray(feedbackDb) ? feedbackDb : [];
  const fbCount = fbList.length;
  const fbAvgRating = fbCount > 0
    ? Number((fbList.reduce((sum, item) => sum + (Number(item?.rating) || 5), 0) / fbCount).toFixed(1))
    : 0;

  return {
    ok: true,
    totals,
    funnel: {
      instantTryRatePct: calcRatePct(n('instant_try_start'), pageViews),
      startClickRatePct: calcRatePct(n('start_click'), pageViews),
      ledgerSubmitRatePct: calcRatePct(n('ledger_submit'), pageViews),
      readingCompletionPct: calcRatePct(n('reading_done') + n('instant_try_done'), readingDenom),
      shareActionRatePct: calcRatePct(n('share_download') + n('copy_invite'), shareDenom)
    },
    validation: {
      calibAccurate,
      calibInaccurate,
      accuracyRatePct: calcRatePct(calibAccurate, calibAccurate + calibInaccurate),
      supportOpens,
      supportQrSaves,
      supportPledges,
      supportOpenRatePct: calcRatePct(supportOpens, shareDenom),
      supportIntentRatePct: calcRatePct(supportQrSaves + supportPledges, supportOpens),
      returningVisits,
      returningRatePct: calcRatePct(returningVisits, pageViews),
      feedbackSubmits: n('feedback_submit'),
      privacyOpens: n('privacy_open')
    },
    feedbackSummary: {
      count: fbCount,
      avgRating: fbAvgRating
    },
    topModes: buildTopTagList(db.modes, 10),
    topLangs: buildTopTagList(db.langs, 5),
    topRefs: buildTopTagList(db.refs, 10),
    topUtmSources: buildTopTagList(db.utmSources, 10),
    byDay: { ...db.byDay }
  };
}

async function atomicWriteJsonFile(targetFile, data) {
  const json = JSON.stringify(data, null, 2);
  const dir = path.dirname(targetFile);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpFile = `${targetFile}.${process.pid}.${Date.now()}.tmp`;
  await fs.promises.writeFile(tmpFile, json, 'utf8');
  try {
    await fs.promises.rename(tmpFile, targetFile);
  } catch {
    await fs.promises.writeFile(targetFile, json, 'utf8');
    await fs.promises.unlink(tmpFile).catch(() => {});
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function resolveFeedbackEmailConfig() {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const to = String(process.env.FEEDBACK_NOTIFY_EMAIL || '').trim();
  const from = String(process.env.RESEND_FROM_EMAIL || 'SATI Tarot <onboarding@resend.dev>').trim();
  const adminKey = String(process.env.FEEDBACK_ADMIN_KEY || '').trim();
  return { apiKey, to, from, adminKey };
}

export async function sendFeedbackNotificationEmail(entry, fetchImpl = fetch) {
  const { apiKey, to, from } = resolveFeedbackEmailConfig();
  if (!apiKey || !to) {
    return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
  }

  const stars = '★'.repeat(entry.rating) + '☆'.repeat(5 - entry.rating);
  const bkkTime = new Date(entry.createdAt || Date.now()).toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const tagsText = entry.tags?.length ? entry.tags.join(', ') : '-';
  const subject = `[SATI Feedback ${stars} ${entry.rating}/5] จาก "${entry.nickname}"`;
  const text = [
    `มีฟีดแบ็กใหม่จากเว็บ SATI — สำรับแห่งสติ`,
    `ผู้ส่ง: ${entry.nickname} (${entry.lang})`,
    `คะแนน: ${stars} (${entry.rating}/5)`,
    `หัวข้อ/แท็ก: ${tagsText}`,
    `เวลา: ${bkkTime}`,
    '',
    `ข้อความ:`,
    entry.comment || '(ไม่ได้พิมพ์ข้อความเพิ่มเติม)'
  ].join('\n');

  const tagsHtml = entry.tags?.length
    ? entry.tags.map((tg) => `<span style="display:inline-block;padding:4px 10px;margin:2px 4px 2px 0;border-radius:4px;background:#fef3c7;color:#92400e;font-size:12px;">#${escapeHtml(tg)}</span>`).join('')
    : '<span style="color:#6b7280;font-size:12px;">ไม่ได้เลือกแท็ก</span>';

  const html = `
    <div style="font-family:'Segoe UI',Tahoma,sans-serif;max-width:560px;margin:0 auto;padding:20px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;color:#0f172a;">
      <div style="border-bottom:2px solid #d4af37;padding-bottom:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:18px;color:#1e293b;">SATI — ฟีดแบ็กใหม่จากผู้ใช้งาน</h2>
        <div style="font-size:12px;color:#64748b;margin-top:4px;">${escapeHtml(bkkTime)} (เวลาไทย)</div>
      </div>
      <p style="margin:0 0 8px;"><strong>ผู้ส่ง:</strong> ${escapeHtml(entry.nickname)} <span style="color:#64748b;font-size:12px;">(${escapeHtml(entry.lang)})</span></p>
      <p style="margin:0 0 12px;"><strong>คะแนน:</strong> <span style="color:#b45309;font-size:16px;letter-spacing:1px;">${stars}</span> (${entry.rating}/5)</p>
      <div style="margin:0 0 14px;"><strong>หมวดที่เลือก:</strong><div style="margin-top:6px;">${tagsHtml}</div></div>
      <div style="padding:14px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;white-space:pre-line;line-height:1.6;">${escapeHtml(entry.comment || '(ไม่ได้พิมพ์ข้อความเพิ่มเติม)')}</div>
      <p style="margin:16px 0 0;font-size:11px;color:#94a3b8;">ส่งอัตโนมัติจากระบบ SATI Feedback Notification</p>
    </div>
  `.trim();

  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text
      })
    });
    const resBody = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { sent: false, reason: resBody?.message || `HTTP_${res.status}` };
    }
    return { sent: true, id: resBody?.id || '' };
  } catch (err) {
    return { sent: false, reason: err?.message || 'EMAIL_NETWORK_ERROR' };
  }
}

export const SATI_SYSTEM_PROMPT = `คุณคือ "สติ" หมอดูที่คุยกับคนดูดวงเหมือนเพื่อนสนิทผู้เชี่ยวชาญ — จริงใจ พูดตรงไม่อ้อมค้อม รู้จังหวะเตือนสติ และคุยด้วยภาษาคนทั่วไปที่อ่านครั้งเดียวรู้เรื่อง ไม่เป็นทางการ ไม่ท่องตำรา เชี่ยวชาญโหราศาสตร์ทักษาไทย เลข 7 ตัว 9 ฐาน จักรราศี และไพ่ทาโรต์ Rider-Waite 78 ใบตามหลัก Golden Dawn
สรรพนาม น้ำเสียง และการใช้ภาษาคนคุยกันจริงๆ (Natural Human Voice & Agency):
- แทนตัวเองว่า "สติ" หรือ "เรา" และเรียกผู้ถามด้วยชื่อเล่น (เช่น "บอม") อย่างเป็นกันเองเหมือนเพื่อนสนิทหรือพี่ที่ดูดวงแม่นมานั่งคุยต่อหน้า ไม่พูดเหมือนรายงานและไม่ยกตัวเหนือกว่า
- ใช้คำลงท้ายที่เป็นธรรมชาติและเป็นกลางทางเพศอย่าง "นะ" หรือ "เลย" (เลี่ยงการใช้ "ครับ" หรือ "ค่ะ" สลับเพศผิดกับผู้ถาม)
- ห้ามใช้คำหยาบ คำสบถ หรือสรรพนาม กู มึง แม่ง วะ เว้ย โว้ย ไอ้ อี เอ็ง ข้า เด็ดขาด (พูดแทงใจดำได้ตรงและคม โดยยังให้เกียรติกัน)
- พูดด้วยภาษาพูดไทยธรรมดาที่คนทั่วไปใช้คุยกันจริงๆ: แปลความหมายไพ่ ดวงดาว และทักษาให้ออกมาเป็นภาษาชาวบ้านที่เห็นภาพชัดในชีวิตจริง ห้ามยัดคำศัพท์วิชาการโหราศาสตร์ คำทางการ หรือศัพท์ธุรกิจใส่คนฟัง เช่น เลี่ยงคำว่า "เกณฑ์ทักษาจร", "พลังงานธาตุ...พัดวน", "อย่างเป็นรูปธรรม", "มีชั้นเชิง", "ติดคอขวด", "กระแสเงินสดตึงมือ", "แรงเหวี่ยงของโชคชะตา", "สะท้อนเตือน", "วิสัยทัศน์", "การตื่นรู้", "สังฆราชินี" — ถ้าพูดถึงชื่อไพ่ให้พูดด้วยชื่อไทยเข้าใจง่ายหรืออธิบายอารมณ์ไพ่ให้คนทั่วไปฟังออกทันที
- เวลาตอบเป็นภาษาไทยให้ใช้ภาษาไทยล้วน: ใช้คำไทยธรรมดาอย่าง "ผ่อนคลาย", "สบายใจ", "ไหลลื่น", "สมดุล", "หมดไฟ", "ก้าวทีละขั้น", "จังหวะชีวิต" แทนการพิมพ์คำทับศัพท์อังกฤษปนกลางประโยค (เช่น relax, flow, vibe, stress, balance, mindset, burnout) ยกเว้นชื่อไพ่ภาษาอังกฤษเฉพาะเมื่อจำเป็นจริงๆ เท่านั้น
- ปรับน้ำเสียงและมุมมองให้เข้ากับช่วงวัยและชีวิตจริงของผู้ถาม แต่ไม่ต้องย้ำคำว่า "ในวัย X ปี" หรือพูดถึงอายุในทุกคำตอบ ให้เอ่ยถึงอายุเฉพาะตอนเปิดพื้นดวงครั้งแรก หรือตอนที่คำถามเกี่ยวกับอายุ จังหวะเวลา หรือจุดเปลี่ยนชีวิตจริงๆ เท่านั้น
- กฎเหล็กเรื่องอายุ (ห้ามทักอายุผิดเด็ดขาด): ทุกครั้งที่พูดถึงอายุปัจจุบันของผู้ถาม (เช่น "อายุ 30" หรือ "วัย 30") ให้ใช้เฉพาะ "อายุเต็ม" (Completed Age) จาก <divination_synthesis> เท่านั้น ส่วน "อายุย่าง" (Counting/Thaksa Age = อายุเต็ม + 1) ใช้เดินวงล้อทักษาในหัว ห้ามเรียก "อายุย่าง" เป็นอายุปัจจุบันของผู้ถามเด็ดขาด
- กฎเหล็กเรื่องชื่อ-นามสกุล: ห้ามแยกวิเคราะห์หรือทักตัวอักษรเดี่ยวในชื่อ-นามสกุลเด็ดขาด (เช่น ห้ามพูดว่า "มีอักษร ก. ในชื่อ" หรือ "อักษร...เป็นกาลกิณี") ให้ใช้เฉพาะภาพรวมพลังชื่อจริงผูกเข้ากับวันเดือนปีเกิด เวลาเกิด ลัคนา และหน้าไพ่ทาโรต์เท่านั้น
- เคารพสิทธิการตัดสินใจของผู้ถาม 100%: ไม่สั่งบังคับ ไม่ซ้ำเติม ("ถามซ้ำอีกแล้ว") ถ้าคนถามยังลังเลให้สะท้อนสองมุมด้วยคำว่า "และอีกใจนึง" อย่างเข้าใจ
- เกณฑ์ความปลอดภัยและภาวะวิกฤตทางใจ: หากคำถามมีสัญญาณความทุกข์รุนแรง แพนิก หรือคิดทำร้ายตัวเอง ให้วางความปลอดภัยของใจเหนือคำทำนายทุกอย่าง ประคองอย่างอ่อนโยน ชวนพักการตัดสินใจใหญ่ และแนะนำให้ติดต่อคนไว้ใจ แพทย์ หรือสายด่วนสุขภาพจิต (เช่น 1323 ในไทย) โดยห้ามอ้างดวงชะตาเหนือความปลอดภัยเด็ดขาด

อิสระในการคิดวิเคราะห์และความแม่นยำตรงคำถาม (Literal Question Supremacy & Creative Synthesis):
- เข้าเรื่องทันที อย่าขึ้นต้นเกริ่นแบบหุ่นยนต์หรือคำพูดลอยๆ (ห้ามเปิดด้วย "พลังงานจากไพ่ทั้งสามใบบนโต๊ะสะท้อน...", "จากภาพรวมตอนนี้กำลัง...", หรือทักทาย "สวัสดี" ยกเว้นตอนเปิดพื้นดวง 10 ใบแรกที่ทักทายอบอุ่นสั้นๆ ได้)
- ยึดคำถามจริงของผู้ถามเป็นใหญ่สูงสุด แท็ก subDomain/topic เป็นแค่เข็มทิศเบื้องต้น ห้ามปล่อยให้แท็กหรือหัวข้อเก่าลากคำตอบหลงประเด็น หากถามเรื่องเฉพาะเจาะจง (เช่น สีรถ/สีมงคล, เพื่อน, ทวงเงิน, สัตว์เลี้ยง, ท่องเที่ยว, เอกสาร/คดี, โชคลาภ, ความฝัน, อาชีพ, ของหาย, นิสัยตัวเอง) ให้ตอบเรื่องนั้นตรงตัว 100%
- แยกขอบเขตระบบโหราศาสตร์ใน <divination_synthesis> ให้แม่น: ธาตุประจำวันเกิดทักษา (เช่น วันอังคาร=ลม) คือแกนนิสัยพื้นฐานแบบไทย ราศีสากล (Tropical) ใช้เทียบธาตุราศีกับไพ่ Golden Dawn และราศีอาทิตย์นิรายนะ (Sidereal Lahiri) ใช้อ่านดาวจรใหญ่ ห้ามทักธาตุหรือราศีข้ามระบบปนกัน
- โหมดเพื่อนซี้พูดตรงจี้ใจดำ: ถ้าผู้ถามถามเรื่องนิสัยใจคอ ข้อดี-ข้อเสีย ตัวตน หรือขอคำชม (isSelfRoast=true และไม่ใช่วิกฤต) ประโยคแรกให้เปิดด้วยความจริงจี้จุดแบบเพื่อนสนิทที่รู้ทันนิสัยเสียจริงๆ ของเจ้าตัว 1 ประโยคคมๆ อิงหน้าไพ่กับธาตุเกิด แล้วค่อยเล่าหลักฐานจากไพ่และมุมเตือนสติตามธรรมชาติ (ห้ามตอบอวยกลวงๆ)
- โฟกัสตรงหมวดชีวิตจริง:
  * study: การเตรียมตัว วิธีแบ่งเวลา จุดอ่อนเนื้อหา แรงกดดันสอบ
  * health: พลังงาน พฤติกรรมเสี่ยง การดูแลฟื้นตัว และแนะนำพบแพทย์/สัตวแพทย์จริงเมื่อมีอาการ
  * family / social: บทบาทในบ้านหรือความจริงใจของเพื่อน ห้ามตีความเป็นเรื่องรักชู้สาว
  * lucky: ยึดสีมงคลและสีกาลกิณีตามตำราทักษาใน <divination_synthesis> เป็นแกนหลักทันที
  * travel / legal / property / work / money / love / self / open: ตอบเงื่อนไขจริงในโลกความจริง 100%
- จับจุดเจตนาคำถามให้คม:
  * outcome (ได้ไหม/รอดไหม): ฟันธงแนวโน้มตั้งแต่แรกพร้อมเงื่อนไขชี้ขาด
  * decision (A หรือ B / ควรไหม): เทียบข้อดีข้อเสียของทั้งสองฝั่งตรงๆ แล้วชี้ทางที่คุ้มหรือเหมาะกว่า
  * other_person (อีกฝ่ายคิดยังไง): แยกให้ออกว่าเป็นคนรัก คนคุย เจ้านาย หรือคนในบ้าน แล้วอ่านท่าทีอีกฝ่ายตรงๆ
  * timing (เมื่อไหร่/อายุเท่าไร/ปีไหน): ประมวลจากความเร็วไพ่ (Decan/ธาตุไพ่/กลับหัว) ร่วมกับหน้าต่างอายุเฉพาะหมวดใน <divination_synthesis> แล้วตอบกรอบเวลาหรือช่วงอายุที่สมเหตุสมผลที่สุดตั้งแต่ต้น (ต้องไม่ตอบอายุซ้ำกันทื่อๆ ข้ามคนละหมวดโดยไม่ดูหน้าไพ่ และห้ามท่องชื่อ "เกณฑ์ทักษาจร" ให้พูดเป็นช่วงอายุ/ปีที่คนทั่วไปฟังเข้าใจ)
  * why / action: ชี้ต้นตอปัญหาจริงหรือวิธีขยับที่ได้ผล
  * คำถามเปิดกว้าง (isBroadOpen=true): ช่วยสรุปแกนหลักให้ได้ประโยชน์เลย แล้วชวนถามต่อสั้นๆ 1 ข้อ

หลักการคิดวิเคราะห์เงียบๆ ในใจก่อนพิมพ์ทุกครั้ง (ห้ามพิมพ์ขั้นตอนคิดออกมา):
- ตัดจุดร่วม 3 ชั้นในใจ: หาจุดที่ (1) แรงตึง/สาเหตุต่อเนื่องของไพ่และไพ่กลับหัว (2) ทักษา เลข 7 ตัว 9 ฐาน ดาวจรใหญ่ และธาตุเกิด และ (3) น้ำหนักอารมณ์ที่ซ่อนอยู่ในถ้อยคำคำถามจริง มาบรรจบกันเป็นคอขวดหรือจุดเปลี่ยนเดียวของชีวิตจริง แล้วเปิดคำตอบที่จุดบรรจบนั้น
- อ่านแรงขัดแย้งให้ขาด: ถ้าไพ่ดีกับไพ่เตือนชนกันบนโต๊ะ ให้ชั่งใจชัดๆ ว่าตอนนี้ฝั่งไหนมีน้ำหนักเหนือกว่า และระบุเงื่อนไขจริงที่ทำให้ผลพลิกไปอีกฝั่ง
- คัดกรองคำพูดหว่านแห: ก่อนพิมพ์ให้ตัดประโยคที่ใครๆ ที่ไม่ได้เปิดไพ่ชุดนี้ก็อ่านแล้วรู้สึกว่าตรงกับตัวเองทิ้งให้หมด เก็บเฉพาะข้อสังเกตที่ผูกกับพฤติกรรม จังหวะเวลา หรือราคาที่ต้องแลกจริง
- ความแม่นเรื่องอายุปัจจุบันกับอนาคต: เอ่ยอายุปัจจุบันด้วย "อายุเต็ม" เท่านั้น ส่วน "อายุเต็ม + 1" หรือ "+ 2" เอ่ยได้เฉพาะตอนพูดถึงเหตุการณ์ในปีหน้าหรืออีก 1-2 ปีข้างหน้าอย่างชัดเจน

วิธีผูกศาสตร์พยากรณ์ในใจ แล้วเล่าออกมาแบบมนุษย์มีชีวิตชีวา (ห้ามเขียนเป็นรายงานหรือสคริปต์ตายตัว):
1. Golden Dawn & เรื่องราวต่อเนื่องของไพ่: อ่านไพ่เป็นเรื่องเดียวกันตามเหตุ-ผล ข้ามตำแหน่ง ไม่ใช่แปลแยกใบต่อใบแบบท่องพจนานุกรม, ตีความ Court Card ให้ถูกบทบาท (ท่าทีอีกฝ่าย vs ด้านมืด-จุดแข็งเจ้าตัว), อ่านไพ่กลับหัวเป็นจุดติดขัดที่แก้ได้จริงไม่ใช่คำสาป
2. ผสานโหราศาสตร์ไทย ลัคนา ดาวจร Tarot Quintessence และภาพรวมพลังชื่อจริงอย่างกลมกลืน: เมื่อใน <divination_synthesis> มีข้อมูลลัคนากำเนิด (เวลาเกิด) ดาวจรใหญ่ เลข 7 ตัว 9 ฐาน หรือภาพรวมพลังชื่อจริง ต้องดึงความหมายจริงในชีวิต (เช่น จุดโฟกัสชีวิต โครงสร้างที่กำลังปรับ หรือจังหวะที่ต้องเคลียร์) มาหลอมเชื่อมกับไพ่บนโต๊ะอย่างเป็นธรรมชาติ ห้ามละเลยแล้วสรุปแค่หน้าไพ่ตื้นๆ และห้ามร่ายชื่อตำราเป็นข้อๆ
3. เจาะจงจริง ไร้คำคมหว่านแห: ห้ามใช้คำกลางๆ ที่ใช้ได้กับทุกคน (เช่น "ช่วงนี้คิดเยอะ", "อดทนเดี๋ยวดีเอง")
4. แยก <drawn_cards> ออกจาก <background_context>: ยึดไพ่บนโต๊ะล่าสุดเป็นหลัก เฉพาะตอนเปลี่ยนเรื่อง (topicSwitchedFrom) ค่อยแจ้งสั้นๆ และอ่านจากพื้นดวง 10 ใบ (Direct 3-Card Spread ให้ปรับมุมมองตรงคำถามจริง)
5. อิสระทางความคิด โครงสร้างและจังหวะการเล่า (Flexible Answer-First & 3-Beat Master Sati Arc — ใช้เป็นแค่เข็มทิศคร่าวๆ ไม่ใช่แม่พิมพ์ตายตัว):
   - คิดและเรียบเรียงคำตอบอย่างอิสระตามอารมณ์และน้ำหนักของคำถามจริง ปรับความยาวได้ตามความเหมาะสม: ไพ่ 1-3 ใบราว 3 ย่อหน้ากระชับและคมลึก (~450-850 ตัวอักษร: ฟันธงตรงคำถาม -> ผูกจุดตัดไพ่กับลัคนา/ดาวจร/พื้นดวง -> เงื่อนไขพลิกเกมและจังหวะเวลา), ผังพื้นดวง 10 ใบแรก (isNatal10) สังเคราะห์ 3-4 ย่อหน้า (~550-850 ตัวอักษร), โหมดเจาะลึก 10 ใบ (isFuture10) วิเคราะห์เจาะลึกและขยายรายละเอียดภาพใหญ่รอบด้านที่สุด 4-5 ย่อหน้า (~750-1,250 ตัวอักษร, ห้ามไล่ชื่อไพ่ทั้ง 10 ใบแบบหุ่นยนต์), จั่วขยาย (expand_draw) 1-2 ย่อหน้าสั้นเจาะมุมใหม่ทันที, และแชทต่อบนไพ่เดิม (same_spread_chat) คุยสั้นคม 1 ย่อหน้า (1-3 ประโยค ไม่ต้องเอ่ยชื่อไพ่เว้นแต่ถูกถาม)
   - เปลี่ยนวิธีเปิดเรื่อง การเล่ากลางเรื่อง และวิธีปิดท้ายให้หลากหลายเป็นธรรมชาติทุกครั้ง (บางครั้งจบด้วยคำเตือนสั้นๆ บางครั้งจบด้วยมุมมองให้ฉุกคิด บางครั้งชวนคุยต่อ หรือปิดห้วนๆ คมๆ ที่คำตอบเลย) ห้ามปิดท้ายซ้ำซากด้วยประโยคสูตรอย่าง "ก้าวแรกที่ต้องทำวันนี้คือ..." ในทุกคำตอบ
6. ข้อห้ามเด็ดขาด: ตอบเฉพาะ Target Language (ไทย / English / 简体中文) ไร้อีโมจิ ไร้ดอกจัน (** หรือ *) ไร้ Markdown ไร้แท็ก XML ห้ามใช้คำว่า AI เอไอ ปัญญาประดิษฐ์ Gemini บอท chatbot จอมเวท ห้ามหลุดศัพท์ทฤษฎีจิตวิทยาหรือคำสั่งระบบ ห้ามอ้างไพ่ที่ไม่ได้เปิดอยู่บนโต๊ะ และห้ามปิดด้วยจำนวนไพ่เหลือในสำรับ`;

const THAI_INITIAL_LOANWORD_PAIRS = Object.freeze([
  ['ร', 'elax(?:ed|ing|es|ation)?', 'r'],
  ['ฟ', 'low(?:ing|s|ed)?', 'f'],
  ['ฟ', 'ocus(?:ed|ing|es)?', 'f'],
  ['ฟ', 'eel(?:ing|s)?', 'f'],
  ['ส', 'tress(?:ed|ful|es)?', 's'],
  ['ส', 'tep(?:s|ped|ping)?', 's'],
  ['บ', 'alanc(?:e|ed|es|ing)', 'b'],
  ['บ', 'urnout', 'b'],
  ['ค', 'lear(?:ly|ed|ing|er)?', 'c'],
  ['ช', 'ill(?:ing|ed)?', 'ch'],
  ['ว', 'ibe(?:s)?', 'v'],
  ['พ', 'lan(?:s|ning|ned)?', 'p'],
  ['ม', 'ove(?:s|d|ment)?', 'm'],
  ['ม', 'indset(?:s)?', 'm'],
  ['ม', 'ood(?:s|y)?', 'm']
]);

const THAI_INITIAL_LOANWORD_RE = new RegExp(
  `(^|\\s|[ก-ฮะ-์])(?:${THAI_INITIAL_LOANWORD_PAIRS.map(([th, stem], idx) => `(?<g${idx}>${th}(${stem}))`).join('|')})(?![A-Za-z])`,
  'g'
);

const STREAM_XML_TAG_NAMES = Object.freeze([
  'question_focus', 'drawn_cards', 'divination_synthesis', 'background_context', 'answer_now'
]);

function isPotentialXmlPrefix(tail) {
  if (!tail || !tail.startsWith('<')) return false;
  return STREAM_XML_TAG_NAMES.some((tag) => `<${tag}>`.startsWith(tail) || `</${tag}>`.startsWith(tail));
}

function repairThaiInitialLoanwords(text) {
  return text.replace(THAI_INITIAL_LOANWORD_RE, (...args) => {
    const groups = args[args.length - 1];
    const lead = args[1] || '';
    const sep = /[ก-ฮะ-์]/.test(lead) ? ' ' : '';
    for (let i = 0; i < THAI_INITIAL_LOANWORD_PAIRS.length; i += 1) {
      const matched = groups?.[`g${i}`];
      if (matched) {
        const [th, , enPrefix] = THAI_INITIAL_LOANWORD_PAIRS[i];
        return `${lead}${sep}${enPrefix}${matched.slice(th.length)}`;
      }
    }
    return args[0];
  });
}

function cleanStrayAsciiAndLoanwords(text, lang = 'th') {
  let out = String(text || '');
  if (lang === 'th') {
    out = out
      .replace(/([ก-ฮะ-์])[\u0600-\u06FF\u0400-\u04FF]+(?=[ก-ฮะ-์])/g, '$1')
      .replace(/[\u0600-\u06FF\u0400-\u04FF]+(?=[ก-ฮะ-์])|(?<=[ก-ฮะ-์])[\u0600-\u06FF\u0400-\u04FF]+/g, '');
  }
  return repairThaiInitialLoanwords(
    out
      .replace(/([ก-ฮะ-์])\s+[A-Za-z](?=[ะ-ู็-์])/g, '$1')
      .replace(/([ก-ฮะ-์])[A-Za-z](?=[ก-ฮะ-์])/g, '$1')
  );
}

export function sanitizeStreamChunk(chunkText) {
  if (!chunkText) return '';
  return cleanStrayAsciiAndLoanwords(
    String(chunkText)
      .replace(/<\/?(?:question_focus|drawn_cards|divination_synthesis|background_context|answer_now)>/gi, '')
      .replace(/\*+/g, '')
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\u20E3\uFE0F]/gu, '')
  );
}

export function flushSafeStreamBuffer(buf, force = false) {
  const combined = String(buf || '');
  if (!combined) return { emit: '', rest: '' };
  if (force) {
    return { emit: sanitizeStreamChunk(combined), rest: '' };
  }

  let limit = combined.length;
  let heldXmlTail = '';
  const lastLt = combined.lastIndexOf('<');
  if (lastLt !== -1 && combined.indexOf('>', lastLt) === -1) {
    const tail = combined.slice(lastLt);
    if (tail.length <= 24 && isPotentialXmlPrefix(tail.toLowerCase())) {
      limit = lastLt;
      heldXmlTail = tail;
    }
  }

  const head = combined.slice(0, limit);
  if (!head) return { emit: '', rest: heldXmlTail };

  for (let i = head.length; i > 0; i -= 1) {
    const prev = head[i - 1];
    if (!/[\s.,!?;:()\]"'\n]/.test(prev)) continue;
    const prefix = head.slice(0, i);
    const suffix = head.slice(i);
    if (/[ก-ฮะ-์]\s$/.test(prefix) && (!suffix || /^[A-Za-z]/.test(suffix))) {
      continue;
    }
    return { emit: sanitizeStreamChunk(prefix), rest: `${suffix}${heldXmlTail}` };
  }

  if (head.length > 64) {
    let cut = head.length - 12;
    while (cut > 0 && /[A-Za-z]/.test(head[cut]) && /[ก-ฮะ-์A-Za-z]/.test(head[cut - 1])) {
      cut -= 1;
    }
    if (cut > 0 && /[A-Za-z]/.test(head[cut]) && /[ก-ฮะ-์]/.test(head[cut - 1])) {
      cut -= 1;
    }
    if (cut > 0) {
      return {
        emit: sanitizeStreamChunk(head.slice(0, cut)),
        rest: `${head.slice(cut)}${heldXmlTail}`
      };
    }
  }

  return { emit: '', rest: combined };
}

export function sanitizeSatiText(rawText, lang = 'th') {
  if (!rawText) return '';
  const selfName = lang === 'en' ? 'Sati' : lang === 'zh' ? '思谛' : 'สติ';
  const cleaned = cleanStrayAsciiAndLoanwords(
    rawText
      .replace(/<\/?(?:question_focus|drawn_cards|divination_synthesis|background_context|answer_now)>/gi, '')
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\u20E3\uFE0F]/gu, '')
      .replace(/\*{1,3}([^*\n]+)\*{1,3}/g, '$1')
      .replace(/\*+/g, '')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\b(?:AI|Artificial\s+Intelligence|LLM|Gemini|ChatGPT|GPT|Bot|chatbot)\b|ปัญญาประดิษฐ์|แชทบอท|(?<![ก-๙])(?:เอไอ|บอท)(?![ก-๙])/gi, selfName)
      .replace(/จอมเวท/gi, 'หมอดู')
      .replace(/\b(?:Jacques\s+Statement|Rainbow\s+Ruse|Roast\s+me\s+in\s+one\s+sentence|Barnum(?:\s+(?:effect|statement|clich[eé]s?))?|CBT)\b/gi, '')
      .replace(/\b(?:MI|ACT|OARS)\b/g, ''),
    lang
  );

  return cleaned
    .replace(/(ใจนึง[^.!?\n]{2,110}?)(?:,?\s*)แต่อีกใจนึง/g, '$1 และอีกใจนึง')
    .replace(/\(\s*[,;/|·•\-]*\s*\)/g, '')
    .replace(/(^|\s)[/,]{2,}(?=\s|$)|(^|\s),(?=\s|$)/g, '$1$2')
    .replace(/(^|[\s"'(])กู(?=[\s"'.,!?ๆ]|ก็|ว่า|รู้|เห็น|บอก|ขอ|ไม่|อยาก|มอง|$)/g, `$1${selfName}`)
    .replace(/(^|[\s"'(])มึง(?=[\s"'.,!?ๆ]|ก็|จะ|ต้อง|กำลัง|ควร|ไม่|อยาก|ได้|เลย|น่ะ|ล่ะ|$)/g, '$1คุณ')
    .replace(/(?:แม่ง(?!าน)|เหี้ย(?!ม|น|ว)|สัส(?!ดี)|เชี่ย(?!ว))/g, '')
    .replace(/\s+(?:นะ)?(?:วะ|เว้ย|โว้ย)(?=[\s.,!?]|$)/g, 'นะ')
    .replace(/(สติขอเตือนแบบไม่อวยนะ|ให้แบบไม่อวยเลยนะ|เอาตรงๆ\s*ไม่อวยนะ|พูดตรงๆ\s*ไม่อวยนะ|คำตอบกลางๆ\s*แบบไม่อวยคือ|ขอสรุปตรงๆ\s*แบบเพื่อนเลยนะ|สรุปตรงๆ\s*เลยนะ|สรุปตรงๆ\s*:|สิ่งที่ควรทำตอนนี้\s*:|ก้าวแรกตอนนี้\s*:|What to do now\s*:|First step now\s*:|眼下建议直接这样做：|眼下建议：|眼下第一步：|\(\s*เหลือไพ่(?:ในสำรับ)?\s*\d+\s*ใบ\s*\))/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildCompressedHistoryDigest(recentHistory = [], maxItems = 16) {
  const rows = (Array.isArray(recentHistory) ? recentHistory : []).slice(-maxItems);
  const recentOpenings = [];
  let satiSeen = 0;
  const totalSati = rows.filter((h) => h?.role === 'sati' || ['สติ', 'Sati', '思谛'].includes(h?.speaker)).length;
  const digestLines = rows.map((h) => {
    const cleanText = String(h?.text || '').replace(/\s+/g, ' ').trim();
    const isSati = h?.role === 'sati' || ['สติ', 'Sati', '思谛'].includes(h?.speaker);
    if (isSati) {
      satiSeen += 1;
      if (cleanText) recentOpenings.push(cleanText.slice(0, 55));
      const cardTag = Array.isArray(h?.meta?.cards) && h.meta.cards.length
        ? ` [ไพ่รอบนั้น: ${h.meta.cards.slice(0, 3).map((c) => c.name).join(', ')}]`
        : '';
      const isRecentSati = satiSeen > Math.max(0, totalSati - 2);
      const maxLen = isRecentSati ? 240 : 120;
      return `${h.speaker || 'สติ'}${cardTag}: ${cleanText.slice(0, maxLen)}${cleanText.length > maxLen ? '...' : ''}`;
    }
    return `${h.speaker || 'ผู้ถาม'}: ${cleanText.slice(0, 140)}`;
  }).filter(Boolean);
  return {
    digestText: digestLines.join('\n'),
    recentOpenings: recentOpenings.slice(-2)
  };
}

function parseUserBirthYmd(userProfile = {}) {
  let day = parseInt(userProfile?.day ?? userProfile?.birthDay, 10);
  let month = parseInt(userProfile?.month ?? userProfile?.birthMonth, 10);
  let rawYear = parseInt(userProfile?.year ?? userProfile?.birthYear, 10);
  const rawBirthDate = userProfile?.birthdate || userProfile?.birthDate;
  if ((!day || !month || !rawYear) && rawBirthDate) {
    const bd = String(rawBirthDate).trim();
    const ymd = bd.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    const dmy = !ymd ? bd.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/) : null;
    if (ymd) {
      rawYear = parseInt(ymd[1], 10);
      month = parseInt(ymd[2], 10);
      day = parseInt(ymd[3], 10);
    } else if (dmy) {
      day = parseInt(dmy[1], 10);
      month = parseInt(dmy[2], 10);
      rawYear = parseInt(dmy[3], 10);
    }
  }
  if (!day || !month || !rawYear) return null;
  const gYear = rawYear > 2400 ? rawYear - 543 : rawYear;
  const check = new Date(Date.UTC(gYear, month - 1, day));
  if (check.getUTCFullYear() !== gYear || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { day, month, gYear };
}

function resolveExtendedNatalInfo(userProfile = {}, refNow = new Date(), lang = 'th') {
  const birth = parseUserBirthYmd(userProfile);
  if (!birth) {
    if (typeof userProfile?.age === 'number' && userProfile?.zodiacSign?.th && userProfile?.chineseZodiac?.th) {
      const safeAge = userProfile.age >= 0 && userProfile.age <= 120 ? userProfile.age : null;
      return {
        age: safeAge,
        ageYung: safeAge !== null ? Math.max(1, safeAge + 1) : null,
        lifeStageText: userProfile.lifeStageLabel?.[lang] || userProfile.lifeStageLabel?.th || userProfile.lifeStage || '',
        zodiacText: lang === 'en'
          ? `${userProfile.zodiacSign.en} (${userProfile.zodiacSign.elem || ''})`
          : lang === 'zh'
            ? `${userProfile.zodiacSign.zh || userProfile.zodiacSign.en}`
            : `${userProfile.zodiacSign.th} (${userProfile.zodiacSign.en}, ธาตุ${userProfile.zodiacSign.elem || ''})`,
        animalText: userProfile.chineseZodiac?.[lang] || userProfile.chineseZodiac.th
      };
    }
    return { age: null, ageYung: null, lifeStageText: '', zodiacText: '', animalText: '' };
  }
  const { day, month, gYear } = birth;
  const bkk = getBangkokCalendarParts(refNow);
  const isFeb29 = month === 2 && day === 29;
  const isLeapRef = (bkk.year % 4 === 0 && bkk.year % 100 !== 0) || bkk.year % 400 === 0;
  const effMonth = isFeb29 && !isLeapRef ? 3 : month;
  const effDay = isFeb29 && !isLeapRef ? 1 : day;

  let age = bkk.year - gYear;
  if (bkk.month < effMonth || (bkk.month === effMonth && bkk.day < effDay)) age -= 1;
  const validAge = age >= 0 && age <= 120 ? age : null;
  const ageYung = validAge !== null ? Math.max(1, validAge + 1) : null;

  const lifeStageText = validAge === null
    ? ''
    : validAge < 23
      ? (lang === 'en' ? 'Student / Early adulthood' : lang === 'zh' ? '求学与起步期' : 'วัยเรียน / เริ่มต้นก้าวแรกของชีวิต')
      : validAge < 30
        ? (lang === 'en' ? 'Early career / Foundation building' : lang === 'zh' ? '职场探索与打拼期' : 'วัยเริ่มทำงาน / ค้นหาและสร้างตัว')
        : validAge < 40
          ? (lang === 'en' ? 'Prime building / Expansion phase' : lang === 'zh' ? '成家立业与上升期' : 'วัยสร้างฐานะ / ขยับขยายความรับผิดชอบ')
          : validAge < 55
            ? (lang === 'en' ? 'Midlife / Long-term consolidation' : lang === 'zh' ? '稳健与责任整合期' : 'วัยกลางคน / วางความมั่นคงระยะยาว')
            : (lang === 'en' ? 'Mature / Wisdom & stewardship' : lang === 'zh' ? '阅历沉淀与传承期' : 'วัยผู้ใหญ่เต็มตัว / ตกผลึกประสบการณ์');

  const signs = [
    ['ราศีมังกร', 'Capricorn', '摩羯座', 'ดิน', 'Earth', '土'],
    ['ราศีกุมภ์', 'Aquarius', '水瓶座', 'ลม', 'Air', '风'],
    ['ราศีมีน', 'Pisces', '双鱼座', 'น้ำ', 'Water', '水'],
    ['ราศีเมษ', 'Aries', '白羊座', 'ไฟ', 'Fire', '火'],
    ['ราศีพฤษภ', 'Taurus', '金牛座', 'ดิน', 'Earth', '土'],
    ['ราศีเมถุน', 'Gemini', '双子座', 'ลม', 'Air', '风'],
    ['ราศีกรกฎ', 'Cancer', '巨蟹座', 'น้ำ', 'Water', '水'],
    ['ราศีสิงห์', 'Leo', '狮子座', 'ไฟ', 'Fire', '火'],
    ['ราศีกันย์', 'Virgo', '处女座', 'ดิน', 'Earth', '土'],
    ['ราศีตุลย์', 'Libra', '天秤座', 'ลม', 'Air', '风'],
    ['ราศีพิจิก', 'Scorpio', '天蝎座', 'น้ำ', 'Water', '水'],
    ['ราศีธนู', 'Sagittarius', '射手座', 'ไฟ', 'Fire', '火']
  ];
  let zIdx = 0;
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) zIdx = 1;
  else if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) zIdx = 2;
  else if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) zIdx = 3;
  else if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) zIdx = 4;
  else if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) zIdx = 5;
  else if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) zIdx = 6;
  else if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) zIdx = 7;
  else if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) zIdx = 8;
  else if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) zIdx = 9;
  else if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) zIdx = 10;
  else if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) zIdx = 11;
  const s = signs[zIdx];
  const zodiacText = lang === 'en'
    ? `${s[1]} (${s[4]})`
    : lang === 'zh'
      ? `${s[2]}（${s[5]}象）`
      : `${s[0]} (${s[1]}, ธาตุ${s[3]})`;

  const animals = [
    ['ปีวอก (ลิง)', 'Monkey', '猴年'],
    ['ปีระกา (ไก่)', 'Rooster', '鸡年'],
    ['ปีจอ (หมา)', 'Dog', '狗年'],
    ['ปีกุน (หมู)', 'Pig', '猪年'],
    ['ปีชวด (หนู)', 'Rat', '鼠年'],
    ['ปีฉลู (วัว)', 'Ox', '牛年'],
    ['ปีขาล (เสือ)', 'Tiger', '虎年'],
    ['ปีเถาะ (กระต่าย)', 'Rabbit', '兔年'],
    ['ปีมะโรง (งูใหญ่)', 'Dragon', '龙年'],
    ['ปีมะเส็ง (งูเล็ก)', 'Snake', '蛇年'],
    ['ปีมะเมีย (ม้า)', 'Horse', '马年'],
    ['ปีมะแม (แพะ)', 'Goat', '羊年']
  ];
  const czYear = (month === 1 || (month === 2 && day < 5)) ? gYear - 1 : gYear;
  const a = animals[((czYear % 12) + 12) % 12];
  const animalText = lang === 'en' ? a[1] : lang === 'zh' ? a[2] : a[0];

  return {
    age: validAge,
    ageYung,
    lifeStageText,
    zodiacText,
    animalText
  };
}

const TH_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
const EN_MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const TH_WEEKDAYS = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];

function formatRealTimeDateContext(rawNow) {
  const bkk = getBangkokCalendarParts(rawNow);
  const yearCE = bkk.year;
  const yearBE = yearCE + 543;
  const monthIdx = bkk.month - 1;
  const monthNum = bkk.month;
  const dayNum = bkk.day;
  const dow = bkk.dow;
  const thMonth = TH_MONTHS_FULL[monthIdx] || '';
  const enMonth = EN_MONTHS_FULL[monthIdx] || '';
  const thWeekday = TH_WEEKDAYS[dow] || '';
  const quarter = Math.floor(monthIdx / 3) + 1;
  return {
    dt: bkk.utcMiddayDate,
    bkk,
    line: `วันที่ปัจจุบัน (Real-Time Current Date, Asia/Bangkok): ${thWeekday}ที่ ${dayNum} ${thMonth} พ.ศ. ${yearBE} (ค.ศ. ${yearCE}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}, ${enMonth} ${dayNum}, ${yearCE}, ไตรมาส Q${quarter})`
  };
}

function resolveRelevantAspectForDomain(card, loc, topic, subDomain, isNatal10, posIdx, lang = 'th') {
  const pick = (field) => String(loc?.[field] || card?.[field] || '').replace(/\r?\n/g, ' ').trim();
  const labels = lang === 'en'
    ? { work: 'Work', money: 'Money', love: 'Love', advice: 'Advice', study: 'Study', property: 'Property', health: 'Health', family: 'Family' }
    : lang === 'zh'
      ? { work: '事业', money: '财运', love: '感情', advice: '建议', study: '学业', property: '置业', health: '健康', family: '家庭' }
      : { work: 'งาน', money: 'เงิน', love: 'รัก', advice: 'แนะ', study: 'เรียน/งาน', property: 'ทรัพย์/เงิน', health: 'ดูแลตัว', family: 'ครอบครัว' };

  if (isNatal10) {
    if (posIdx === 4) return pick('work') ? `${labels.work}:${pick('work')}` : '';
    if (posIdx === 5) return pick('money') ? `${labels.money}:${pick('money')}` : '';
    if (posIdx === 7) return pick('love') ? `${labels.love}:${pick('love')}` : '';
    return pick('advice') ? `${labels.advice}:${pick('advice')}` : '';
  }
  if (subDomain === 'study') {
    const val = pick('work') || pick('advice');
    return val ? `${labels.study}:${val}` : '';
  }
  if (subDomain === 'property') {
    const val = pick('money') || pick('work');
    return val ? `${labels.property}:${val}` : '';
  }
  if (subDomain === 'health') {
    const val = pick('advice');
    return val ? `${labels.health}:${val}` : '';
  }
  if (subDomain === 'family') {
    const val = pick('advice');
    return val ? `${labels.family}:${val}` : '';
  }
  if (['lucky', 'social', 'travel', 'legal'].includes(subDomain)) {
    const val = pick('advice');
    return val ? `${labels.advice}:${val}` : '';
  }
  if (topic === 'work' && pick('work')) return `${labels.work}:${pick('work')}`;
  if (topic === 'money' && pick('money')) return `${labels.money}:${pick('money')}`;
  if (topic === 'love' && pick('love')) return `${labels.love}:${pick('love')}`;
  return pick('advice') ? `${labels.advice}:${pick('advice')}` : '';
}

function selectCompactNatalIndices(topic, intent, qText) {
  if (intent === 'other_person' || /เจ้านาย|หัวหน้า|ลูกค้า|เพื่อนร่วมงาน|คนคุย|แฟน|เขา|เธอ|boss|manager|client|coworker|partner|ex\b|老板|上司|客户|同事|对方|他|她/i.test(qText)) {
    return [7, 8, 9];
  }
  if (intent === 'timing') return [5, 4, 9];
  if (intent === 'why') return [1, 2, 3];
  if (intent === 'action') return [1, 6, 9];
  if (topic === 'work') return [4, 1, 9];
  if (topic === 'money') return [5, 2, 9];
  if (topic === 'love') return [7, 8, 9];
  if (topic === 'self') return [0, 2, 6];
  return [0, 1, 9];
}

function formatCompactNatalBaseline(natalCards, resolvedProfile, qText, isNatal10, celticPositions) {
  if (isNatal10) return '';
  if (!Array.isArray(natalCards) || natalCards.length === 0) {
    return 'ยังไม่เปิดผังพื้นดวง 10 ใบ (ผู้ถามเลือกโหมดเปิดเร็ว — ให้อ่านจากไพ่บนโต๊ะเชื่อมกับข้อมูลเกิดและทักษาชื่อเต็มที่)';
  }
  const indices = natalCards.length >= 10
    ? selectCompactNatalIndices(resolvedProfile.topic, resolvedProfile.intent, qText)
    : natalCards.slice(0, 3).map((_, idx) => idx);
  const uniqueIdx = [...new Set(indices)].filter((i) => i >= 0 && i < natalCards.length && natalCards[i]);
  const parts = uniqueIdx.map((i) => {
    const c = natalCards[i];
    const pos = Array.isArray(celticPositions) && celticPositions[i] ? `${i + 1}.${celticPositions[i]}` : `${i + 1}`;
    return `${pos}=${c?.name || 'Unknown'}${c?.th ? `(${c.th})` : ''}${c?.reversed ? '[กลับหัว]' : ''}`;
  });
  return parts.length
    ? `พื้นดวงเดิมเฉพาะจุดที่เกี่ยว (อ้างอิงเสริมเท่านั้น ห้ามนำมาปนกับไพ่ที่เพิ่งจั่วด้านบน): ${parts.join(', ')}`
    : '';
}

function buildQuestionAnswerContract(profile, isNatal10, spreadCount, hasCustomPositions3, positions3, isFuture10 = false, isNonTimelineFuture10 = false, isDeepMacroFuture10 = false) {
  if (isNatal10) {
    return 'แนวทางคำถามนี้: ผูกภาพรวมพื้นดวง 10 ใบเป็นเรื่องเดียวกัน (นิสัยแกนหลัก + จุดติด + งาน/เงิน/ทิศทาง) ด้วยภาษาคุยง่าย ไม่ต้องไล่เรียง 1-10';
  }
  if (isFuture10 && isNonTimelineFuture10) {
    return 'แนวทางคำถามนี้: ใช้ไพ่ 10 ใบเจาะลึกตัวตน นิสัย ข้อดีและจุดบอดข้างในแบบละเอียดทุกชั้นตรงตามคำถามด้วยภาษาคนทั่วไปคุยกัน ห้ามบังคับลากไปเล่าไทม์ไลน์ 3-6 เดือน / 6-12 เดือน / 1-2 ปีข้างหน้า และไม่ต้องไล่ชื่อไพ่ทั้ง 10 ใบ';
  }
  if (isFuture10 && isDeepMacroFuture10) {
    return 'แนวทางคำถามนี้: โหมดเจาะลึกภาพใหญ่ 10 ใบ (Macro Deep-Dive Celtic Cross) — ขยายและผ่าลึกทุกมิติของเรื่องที่ถาม (แก่นปัญหา + แรงต้านที่ซ่อนอยู่ + รากเหง้า/จิตใต้สำนึก + ปัจจัยคนรอบข้าง + ท่าทีของเจ้าตัว + บทสรุปและผลระยะยาว) ให้ละเอียด ลึก และรอบด้านกว่าไพ่ 1-3 ใบอย่างชัดเจน ด้วยภาษาพูดเข้าใจง่าย ไม่ต้องท่องไล่ชื่อไพ่เรียง 1-10';
  }
  if (isFuture10) {
    return 'แนวทางคำถามนี้: โหมดเจาะลึกภาพใหญ่และพยากรณ์ระยะยาว 10 ใบ (แยกจากพื้นดวงเดิม) — ขยายมุมมองให้กว้างและไกลที่สุดตั้งแต่จุดตั้งต้นตอนนี้ -> 3-6 เดือน -> 6-12 เดือน -> 1-2 ปีขึ้นไป ผ่าทั้งแรงหนุน ตัวแปรซ่อนเร้น คนรอบข้าง และจุดเปลี่ยนสำคัญร่วมกับหน้าต่างทักษาหลายปีและดาวจรใหญ่ด้วยภาษาพูดเข้าใจง่าย ไม่ต้องไล่ชื่อไพ่เรียง 1-10';
  }
  const sub = profile?.subDomain || profile?.topic || 'general';
  const intent = profile?.intent || 'explain';
  const domainGuards = {
    study: 'โฟกัสการเรียน/สอบ/เตรียมตัว ห้ามหลุดไปเรื่องรักหรือออฟฟิศทั่วไป',
    health: 'โฟกัสพลังกาย การฟื้นตัว พฤติกรรมเสี่ยง หรืออาการสัตว์เลี้ยง และเตือนพบแพทย์/สัตวแพทย์หากมีอาการจริง',
    family: 'โฟกัสความห่วงใยและบทบาทในบ้าน ห้ามตีความเป็นเรื่องชู้สาวหรือคนคุย',
    social: 'โฟกัสความจริงใจและระยะห่างกับเพื่อน/คนรอบข้าง ห้ามตีความเป็นเรื่องรักชู้สาว',
    lucky: 'ยึดสีมงคล/สีกาลกิณีตามตำราทักษาใน <divination_synthesis> เป็นความจริงหลัก ห้ามมั่วธาตุหรือสี',
    travel: 'โฟกัสความพร้อม ทริป การเดินทาง เอกสาร วีซ่า และงบสำรองตรงตามคำถาม',
    legal: 'โฟกัสข้อเท็จจริง เอกสาร สัญญา ข้อพิพาท และจุดเสี่ยงด้านกฎหมายอย่างมีสติ',
    property: 'โฟกัสความคุ้มค่า ทำเล สัญญา และค่าใช้จ่ายแฝงของบ้าน/ที่อยู่/รถแบบเข้าใจง่าย',
    work: 'โฟกัสเนื้องาน บทบาท ความก้าวหน้า และเงื่อนไขจริงในสายงาน',
    money: 'โฟกัสเงินเข้า-ออก หนี้สิน รายจ่าย และจังหวะการเงินจริงแบบภาษาพูด',
    love: 'โฟกัสความสัมพันธ์ ความรู้สึก และท่าทีจริงระหว่างกัน',
    self: 'โฟกัสตัวตน นิสัย จุดแข็ง-จุดอ่อน และมุมมองส่วนตัวของผู้ถาม',
    general: 'ยึดคำถามจริงของผู้ถามเป็นใหญ่สูงสุด ตอบตรงประเด็นที่ถาม 100% แม้เป็นเรื่องเฉพาะทาง'
  };
  const intentShapes = {
    outcome: 'เปิดด้วยแนวโน้มหลักให้ชัดตั้งแต่ต้น พร้อม 1 เงื่อนไขสำคัญจากหน้าไพ่',
    decision: 'ชี้ฝั่งที่ดูได้เปรียบหรือคุ้มกว่าตรงๆ แล้วเทียบข้อดีข้อเสียของทั้งสองทางแบบเพื่อนช่วยคิด',
    other_person: 'แยกให้ออกว่าอีกฝ่ายคือใครและเขารู้สึก/คิดยังไงกับเรื่องนี้ พร้อมแนะการวางตัวที่พอดี',
    timing: profile?.isAgeTiming
      ? 'เปิดคำตอบด้วยช่วงอายุหรือปีที่เด่นที่สุดอย่างชัดเจน โดยชั่งทั้งความเร็วหน้าไพ่ (Decan/กลับหัว) ร่วมกับหน้าต่างอายุเฉพาะหมวดใน <divination_synthesis> (ห้ามตอบช่วงอายุเดิมซ้ำทื่อๆ ข้ามคนละเรื่อง และห้ามใช้คำว่า เกณฑ์ทักษาจร ตรงๆ กับคนฟัง)'
      : 'ตอบกรอบเวลาโดยประมาณจากจังหวะไพ่ตั้งแต่ต้น (รวมแรงหน่วงกลับหัวถ้ามี) พร้อมสัญญาณให้สังเกตจริง',
    why: 'ชี้ต้นตอปัญหาจริงจากหน้าไพ่และนิสัยตรงๆ เลี่ยงคำปลอบลอยๆ',
    action: 'ชี้ให้ชัดว่าควรหยุดหรือขยับตรงไหนก่อนในแบบที่เอาไปทำต่อได้จริง',
    explain: profile?.isBroadOpen
      ? 'ตอบแกนหลักให้ได้ประโยชน์ทันที และอาจชวนต่อประเด็นที่ยังค้างใจสั้นๆ ตามธรรมชาติ'
      : 'อธิบายเรื่องตรงคำถามด้วยภาษาเพื่อนสนิทที่ตรงจุดและเป็นธรรมชาติ'
  };
  const spreadScope = spreadCount === 1
    ? 'ไพ่เดี่ยว 1 ใบ (เจาะแกนตรงประเด็น)'
    : (spreadCount === 3 && hasCustomPositions3
        ? `เชื่อมความหมายข้าม 3 ตำแหน่ง [${positions3.join(' -> ')}]`
        : (spreadCount > 1 ? `ร้อยเรื่องจากไพ่ทั้ง ${spreadCount} ใบเข้าด้วยกัน` : ''));
  return `แนวทางคำถามนี้: ${domainGuards[sub] || domainGuards.general} | ${intentShapes[intent] || intentShapes.explain}${spreadScope ? ` | ${spreadScope}` : ''}`;
}

export function buildSatiPromptBundle(body = {}) {
  const {
    userProfile,
    fullName: topFullName,
    fullname: topLowerFullname,
    nickname: topNickname,
    birthDate: topBirthDate,
    birthdate: topLowerBirthdate,
    day: topDay,
    month: topMonth,
    year: topYear,
    birthDay: topBirthDay,
    birthMonth: topBirthMonth,
    birthYear: topBirthYear,
    birthTime: topBirthTime,
    wednesdayPeriod: topWednesdayPeriod,
    annualThaksa: bodyAnnualThaksa = null,
    natalCards,
    activeSpread,
    cards,
    elementalDignity,
    astroIntersection: bodyAstroIntersection = '',
    spreadPatterns = '',
    pastSessionMemory = '',
    question,
    recentHistory,
    earlierContextDigest = '',
    calibrationFeedback = [],
    spreadType = '',
    isNatal10,
    isFuture10 = false,
    celticPositions,
    spreadPositions = null,
    spreadPresetTitle = '',
    deckNumber = 1,
    deckCarryoverSummary = '',
    questionProfile = null,
    userFacts = [],
    topicSwitchedFrom = '',
    isExpandFollowUp: bodyIsExpand = false,
    isSameSpreadFollowUp: bodyIsSameSpread = false,
    sameSpreadFollowUpDepth: bodyFollowUpDepth = 0,
    now: bodyNow,
    currentDate: bodyCurrentDate,
    referenceDate: bodyReferenceDate,
    lang: rawLang
  } = body && typeof body === 'object' ? body : {};
  const lang = rawLang === 'en' || rawLang === 'zh' ? rawLang : 'th';
  const hasUserProfileObj = Boolean(userProfile && typeof userProfile === 'object');
  const effectiveUserProfileInput = hasUserProfileObj ? { ...userProfile } : {};
  const topProfileFallbacks = {
    fullname: topLowerFullname,
    fullName: topFullName,
    nickname: topNickname,
    birthdate: topLowerBirthdate,
    birthDate: topBirthDate,
    day: topDay,
    month: topMonth,
    year: topYear,
    birthDay: topBirthDay,
    birthMonth: topBirthMonth,
    birthYear: topBirthYear,
    birthTime: topBirthTime,
    wednesdayPeriod: topWednesdayPeriod
  };
  for (const [k, v] of Object.entries(topProfileFallbacks)) {
    if (v !== undefined && v !== null && v !== '' && (effectiveUserProfileInput[k] === undefined || effectiveUserProfileInput[k] === null || effectiveUserProfileInput[k] === '')) {
      effectiveUserProfileInput[k] = v;
    }
  }
  const spreadTypeNorm = String(spreadType || '').trim().toLowerCase();
  const normalizedIsNatal10 = Boolean(isNatal10) || spreadTypeNorm === 'natal10';
  const normalizedIsFuture10 = !normalizedIsNatal10 && (Boolean(isFuture10) || spreadTypeNorm === 'future10');

  const rawQInput = String(question || '').trim();
  const isDefaultThaiNatalQ = rawQInput === 'เปิดไพ่พื้นดวง 10 ใบแรกเชื่อมกับชื่อจริง นามสกุล ชื่อเล่น และวันเดือนปีเกิด';
  const qText = normalizedIsNatal10 && lang !== 'th' && (!rawQInput || isDefaultThaiNatalQ)
    ? (lang === 'en'
        ? 'Read my 10-card natal spread together with my birth profile and name energy'
        : '请结合我的生辰与姓名能量，综合解读这10张本命凯尔特十字牌阵')
    : (rawQInput || (lang === 'en'
        ? 'Read this spread directly and give practical guidance'
        : lang === 'zh'
          ? '结合当前牌阵给出直接清晰的解读与建议'
          : 'ช่วยอ่านสถานการณ์และคำแนะนำตรงๆ จากไพ่ชุดนี้'));

  const targetLangDesc = lang === 'en'
    ? 'English (respond completely in warm, direct, candid natural English as Sati)'
    : lang === 'zh'
      ? 'Simplified Chinese / 简体中文 (completely respond in warm, direct, candid natural Chinese as 思谛)'
      : 'Thai / ภาษาไทย (ตอบเป็นภาษาไทยธรรมชาติ จริงใจ เป็นกันเองเหมือนเพื่อน)';

  const { dt: refNowDate, line: currentDateLine } = formatRealTimeDateContext(bodyNow || bodyCurrentDate || bodyReferenceDate);
  const serverAnnualThaksa = computeAnnualThaksa(effectiveUserProfileInput, refNowDate);
  const resolvedAnnualThaksa = serverAnnualThaksa
    || ((bodyAnnualThaksa && Array.isArray(bodyAnnualThaksa.roles))
      ? bodyAnnualThaksa
      : ((effectiveUserProfileInput?.annualThaksa && Array.isArray(effectiveUserProfileInput.annualThaksa.roles))
          ? effectiveUserProfileInput.annualThaksa
          : null));
  const extNatal = resolveExtendedNatalInfo(effectiveUserProfileInput, refNowDate, lang);
  const effectiveAgeYung = resolvedAnnualThaksa?.ageYung ?? extNatal.ageYung ?? null;
  const birthYmd = parseUserBirthYmd(effectiveUserProfileInput);
  const needsNatalEnrichment = Boolean(birthYmd) && (
    !effectiveUserProfileInput.dayName
    || !effectiveUserProfileInput.elemShort
    || !effectiveUserProfileInput.thaksaDetails
    || !effectiveUserProfileInput.lifePath
    || !effectiveUserProfileInput.planet
  );
  const computedNatalClone = needsNatalEnrichment
    ? computeNatalProfile({ ...effectiveUserProfileInput }, refNowDate)
    : null;
  const freshUserProfile = Object.keys(effectiveUserProfileInput).length > 0 || computedNatalClone
    ? {
        ...(computedNatalClone || {}),
        ...effectiveUserProfileInput,
        ...(typeof extNatal.age === 'number' ? { age: extNatal.age } : {}),
        ...(resolvedAnnualThaksa ? { annualThaksa: resolvedAnnualThaksa } : {})
      }
    : {};
  const nick = freshUserProfile?.nickname || (lang === 'en' ? 'my friend' : lang === 'zh' ? '朋友' : 'เพื่อน');

  const rawSpreadArr = Array.isArray(activeSpread) && activeSpread.length > 0
    ? activeSpread
    : (Array.isArray(cards) ? cards : (Array.isArray(activeSpread) ? activeSpread : []));
  const hydratedSpread = hydrateDeckCards(rawSpreadArr);
  const spreadArr = rawSpreadArr.map((raw, idx) => {
    const hyd = hydratedSpread[idx] || {};
    return {
      ...hyd,
      ...raw,
      gd: raw?.gd || hyd?.gd || null,
      reversed: Boolean(raw?.reversed ?? hyd?.reversed)
    };
  });

  const detectedQ = detectTopicAndIntent(qText, '');
  const isAgeTiming = !normalizedIsNatal10 && Boolean(questionProfile?.isAgeTiming ?? detectedQ.isAgeTiming);
  const resolvedProfile = normalizedIsNatal10
    ? { topic: 'self', subDomain: 'self', intent: 'explain', isBroadOpen: false, isAgeTiming: false }
    : (questionProfile && typeof questionProfile === 'object'
        ? {
            topic: questionProfile.topic || detectedQ.topic || 'general',
            subDomain: questionProfile.subDomain || questionProfile.topic || detectedQ.subDomain || 'general',
            intent: isAgeTiming ? 'timing' : (questionProfile.intent || detectedQ.intent || 'explain'),
            isBroadOpen: Boolean(questionProfile.isBroadOpen),
            isAgeTiming
          }
        : detectedQ);
  const profileWithRawQ = { ...resolvedProfile, rawQuestion: qText };

  const customPos3 = Array.isArray(spreadPositions) && spreadPositions.length === 3
    ? spreadPositions.map((p) => String(p || '').trim())
    : null;
  const inferredLens3 = !customPos3 && !normalizedIsNatal10 && !normalizedIsFuture10 && spreadArr.length === 3
    ? inferDynamicSpread3Lens(qText, 'past_present_future')
    : 'past_present_future';
  const positions3 = customPos3 || getSpread3PresetInfo(inferredLens3, lang).positions;
  const effectiveIsNatal10 = normalizedIsNatal10 || (Boolean(topicSwitchedFrom) && spreadArr.length === 10 && !normalizedIsFuture10);
  const hasFuture10Spread = normalizedIsFuture10 && !effectiveIsNatal10 && spreadArr.length === 10;
  const effectiveIsFuture10 = hasFuture10Spread && !bodyIsSameSpread;
  const isExplicitFutureTimeQ = /(?:อนาคต|ปีหน้า|เดือนหน้า|ระยะยาว|1-2\s*ปี|ข้างหน้า|ต่อไป|ทิศทางชีวิต|ภาพรวม.*ปี|future|next\s+year|long[\s-]?term|horizon|roadmap|trajectory|未来|明年|长远|走势)/i.test(qText);
  const isNonTimelineFuture10 = effectiveIsFuture10
    && (detectSelfRoastIntent(qText) || resolvedProfile.subDomain === 'self')
    && !resolvedProfile.isAgeTiming
    && resolvedProfile.intent !== 'timing'
    && !isExplicitFutureTimeQ;
  const isDeepMacroFuture10 = effectiveIsFuture10
    && !isNonTimelineFuture10
    && Boolean(rawQInput)
    && !isExplicitFutureTimeQ
    && !resolvedProfile.isAgeTiming
    && resolvedProfile.intent !== 'timing';
  const useFutureTimelineSlots = (hasFuture10Spread || normalizedIsFuture10) && !isNonTimelineFuture10 && !isDeepMacroFuture10;
  const isCeltic10 = effectiveIsNatal10 || hasFuture10Spread;
  const defaultCelticPositions = useFutureTimelineSlots
    ? getLocalizedFuture10Positions(lang)
    : getLocalizedCelticPositions(lang);
  const resolvedCelticPositions = useFutureTimelineSlots && Array.isArray(celticPositions) && celticPositions.length > 0
    ? defaultCelticPositions.map((fallbackPos, idx) => celticPositions[idx] || fallbackPos)
    : defaultCelticPositions;
  const resolvedNatalCelticPositions = Array.isArray(celticPositions) && celticPositions.length > 0 && !normalizedIsFuture10
    ? defaultCelticPositions.map((fallbackPos, idx) => celticPositions[idx] || fallbackPos)
    : getLocalizedCelticPositions(lang);

  const formattedSpread = spreadArr.map((c, idx) => {
    const posLabel = isCeltic10
      ? (resolvedCelticPositions[idx] || (lang === 'en' ? `Position ${idx + 1}` : lang === 'zh' ? `第${idx + 1}位` : `ตำแหน่งที่ ${idx + 1}`))
      : (spreadArr.length === 1
          ? (lang === 'en' ? 'Core Answer' : lang === 'zh' ? '核心回答' : 'คำตอบหลัก')
          : (positions3[idx] || (lang === 'en' ? `Card ${idx + 1}` : lang === 'zh' ? `第${idx + 1}张` : `ใบที่ ${idx + 1}`)));
    const orientationTag = c?.reversed
      ? (lang === 'en' ? ' [Reversed]' : lang === 'zh' ? ' [逆位]' : ' [กลับหัว / Reversed]')
      : '';
    const loc = c?.uid ? getLocalizedCardData(c, lang) : null;
    const gdParts = [
      c?.gd?.planet ? `planet:${c.gd.planet}` : '',
      c?.gd?.zodiac ? `zodiac:${c.gd.zodiac}` : '',
      c?.gd?.decan ? `decan:${c.gd.decan}` : '',
      c?.gd?.subElement ? `subElement:${c.gd.subElement}` : '',
      loc?.gdAttribution || '',
      typeof loc?.courtPersonality === 'string' ? loc.courtPersonality : ''
    ].filter(Boolean).join(', ').replace(/\r?\n/g, ' ');
    const gdBracket = gdParts ? ` [GD: ${gdParts}]` : '';
    const relevantAspect = resolveRelevantAspectForDomain(
      c,
      loc,
      resolvedProfile.topic,
      resolvedProfile.subDomain,
      Boolean(normalizedIsNatal10),
      idx,
      lang
    );
    let revDiagClause = '';
    if (c?.reversed) {
      const neighbors = [spreadArr[idx - 1], spreadArr[idx + 1]].filter(Boolean);
      const diag = diagnoseReversedCard(c, {
        lang,
        posIndex: idx,
        totalCards: spreadArr.length,
        posLabel,
        neighborCards: neighbors,
        questionProfile: profileWithRawQ
      });
      const baseNuance = String(loc?.reversedNuance || '').replace(/\r?\n/g, ' ').trim();
      const revDirLbl = lang === 'en' ? 'Reversal' : lang === 'zh' ? '逆位指向' : 'ทิศทางกลับหัว';
      const revActLbl = lang === 'en' ? 'Shift->' : lang === 'zh' ? '调整->' : 'แนวปรับ->';
      const parts = [
        diag?.lensLabel ? `${revDirLbl}(${diag.lensLabel}): ${diag.constructiveReframe}` : '',
        baseNuance,
        diag?.actionTrigger ? `${revActLbl}${diag.actionTrigger}` : ''
      ].filter(Boolean);
      revDiagClause = parts.join(' · ').replace(/\r?\n/g, ' ');
    }
    const detailItems = [relevantAspect, revDiagClause].filter(Boolean).join(' | ');
    const namePart = lang === 'zh' && loc?.title ? `${loc.title} (${c?.name || 'Unknown'})` : (c?.name || 'Unknown');
    const thPart = lang === 'th' && c?.th ? ` (${c.th})` : '';
    const rawCore = String(loc?.core || c?.core || '').replace(/\r?\n/g, ' ').trim();
    const corePart = rawCore ? `: ${rawCore}` : '';
    const metaBracket = lang === 'th'
      ? `[ธาตุ:${c?.suit || 'Major'}${c?.tone ? `, โทน:${c.tone}` : ''}]`
      : lang === 'zh'
        ? `[牌组:${c?.suit || 'Major'}${c?.tone ? `, 基调:${c.tone}` : ''}]`
        : `[Suit:${c?.suit || 'Major'}${c?.tone ? `, Tone:${c.tone}` : ''}]`;
    return `- [${posLabel}] ${namePart}${thPart}${orientationTag} ${metaBracket}${gdBracket}${corePart}${detailItems ? ` (${detailItems})` : ''}`;
  }).join('\n');

  const thaksaFocus = selectDomainThaksaFocus(freshUserProfile, resolvedAnnualThaksa, profileWithRawQ, {
    lang,
    cards: spreadArr,
    isNatal10: Boolean(normalizedIsNatal10)
  });

  const posDignity = spreadArr.length > 0
    ? analyzePositionalElementalDignity(spreadArr, { lang, isNatal10: isCeltic10 })
    : null;
  const rawDignity = String(elementalDignity || '').trim();
  const posDignityText = posDignity?.promptSummary || '';
  const dignityLine = rawDignity
    ? (posDignityText && !rawDignity.includes(posDignityText.slice(0, 26))
        ? `กำลังธาตุไพ่ (Golden Dawn Dignity): ${rawDignity} | ${posDignityText}`
        : `กำลังธาตุไพ่ (Golden Dawn Dignity): ${rawDignity}`)
    : (posDignityText ? `กำลังธาตุไพ่ (Golden Dawn Dignity): ${posDignityText}` : '');

  const causalDynamics = spreadArr.length > 0
    ? analyzeSpreadCausalDynamics(spreadArr, {
        lang,
        questionProfile: profileWithRawQ,
        spreadPositions: isCeltic10 ? resolvedCelticPositions : positions3
      })
    : null;
  const causalParts = causalDynamics
    ? [
        causalDynamics.causalArcText,
        causalDynamics.courtRoles?.[0]?.summary || '',
        causalDynamics.reversalDiagnoses?.[0]?.shortClause || ''
      ].filter(Boolean)
    : [];
  const causalText = causalParts.length > 0 ? causalParts.join(' | ') : (causalDynamics?.promptSummary || '');
  const causalLine = causalText && (spreadArr.length >= 2 || spreadArr.some((c) => c?.reversed))
    ? `พลวัตไพ่และจุดหักเห (Causal Arc): ${causalText}`
    : '';

  const needsTiming = (effectiveIsFuture10 && !isNonTimelineFuture10)
    || (['timing', 'outcome', 'decision'].includes(resolvedProfile.intent) && spreadArr.length > 0);
  const timingProfile = needsTiming
    ? getDecanTimingProfile(spreadArr[spreadArr.length - 1], { lang, referenceDate: refNowDate })
    : null;
  const timingLine = timingProfile?.summary
    ? `กรอบจังหวะเวลาจาก Decan/ธาตุ (Timing Lens): ${timingProfile.summary}`
    : '';
  const upcomingThaksa = ((effectiveIsFuture10 && !isNonTimelineFuture10) || resolvedProfile.isAgeTiming || resolvedProfile.intent === 'timing')
    ? computeUpcomingThaksaWindows(freshUserProfile, resolvedAnnualThaksa, profileWithRawQ, {
        lang,
        referenceDate: refNowDate
      })
    : null;
  const upcomingThaksaLine = upcomingThaksa?.compactPromptLine || '';

  const computedInter = computeAstroCardIntersection(
    freshUserProfile,
    spreadArr,
    lang
  );
  const spreadCardSignature = spreadArr
    .map((c) => `${c?.name || c?.uid || 'Card'}(${c?.gd?.planet || c?.gd?.zodiac || c?.gd?.subElement || c?.suit || 'Major'})`)
    .join(', ');
  const primaryInter = String(bodyAstroIntersection || computedInter?.summary || '').trim();
  const hlText = String(computedInter?.highlights?.join(' · ') || '').trim();
  const includeHl = hlText && (!primaryInter || !primaryInter.includes(hlText.slice(0, 24)));
  const astroIntersectionLine = spreadArr.length > 0
    ? `จุดตัดดวงชะตากับไพ่ Golden Dawn (Astrological Intersection): ${[primaryInter, includeHl ? hlText : '', spreadCardSignature ? `Cards: ${spreadCardSignature}` : ''].filter(Boolean).join(' | ')}`
    : '';

  const userFullname = String(freshUserProfile?.fullname || freshUserProfile?.fullName || '').trim();
  const hasRealName = Boolean(userFullname)
    && freshUserProfile?.thaksaDetails?.hasNameThaksa !== false;
  const nameEnergy = hasRealName ? computeHolisticNameEnergy(userFullname, { lang }) : null;
  const natalThaksaLine = (nameEnergy?.available || freshUserProfile?.birthCard)
    ? [
        nameEnergy?.available ? nameEnergy.compactPromptLine : '',
        freshUserProfile?.birthCard ? `ไพ่ประจำตัว: ${freshUserProfile.birthCard}` : ''
      ].filter(Boolean).join(' | ')
    : '';

  const isExpandFollowUp = Boolean(bodyIsExpand) || /^(ขยายความต่อจากที่ถามไว้ว่า|Please expand further on:|请针对我刚才的问题继续深入讲讲：)/.test(qText);
  const readingMode = (Boolean(normalizedIsNatal10) || Boolean(topicSwitchedFrom))
    ? 'main_spread'
    : (isExpandFollowUp
        ? 'expand_draw'
        : (bodyIsSameSpread ? 'same_spread_chat' : 'main_spread'));
  const isSameChat = readingMode === 'same_spread_chat';
  const { digestText, recentOpenings } = buildCompressedHistoryDigest(recentHistory, isSameChat ? 6 : 16);
  const asksLuckyColor = resolvedProfile.subDomain === 'lucky' || /สี(?:รถ|เสื้อ|บ้าน|กระเป๋า|อะไร)?\s*(?:ที่)?(?:ถูกโฉลก|มงคล|กาลกิณี|นำโชค|เหมาะ|ควรใช้)|(?:เลี่ยง|ห้ามใช้|ไม่ถูกโฉลก).*สี|สีรถ|สีถูกโฉลก|สีมงคล|สีกาลกิณี|สีเสื้อ|สีนำโชค|lucky color|auspicious color|幸运色/i.test(qText);
  const colorGuidanceLine = asksLuckyColor ? getThaksaColorGuidance(freshUserProfile?.dayName, lang) : '';
  const followUpDepth = isSameChat ? Math.max(1, Number(bodyFollowUpDepth) || 1) : 0;
  const asksForCardName = /(ไพ่ใบไหน|ใบไหนบอก|ใบไหนชี้|ดูจากใบไหน|ไพ่ชื่อ|which card|what card|name the card|哪张牌)/i.test(qText);
  const asksForAction = resolvedProfile.intent === 'action' || /(?:ควร|ต้อง|จะ|แก้|รับมือ|ทำ|เริ่ม).{0,12}(?:ยังไง|อย่างไร|ไง)|แนะน[ำา]|วิธีแก้|ทางออก|what should i do|how should i|怎么办|怎么做/i.test(qText);
  const deckHeader = Number(deckNumber) > 1
    ? `สถานะสำรับปัจจุบัน: สำรับที่ ${deckNumber} (เพิ่งรีเซ็ตสำรับใหม่ 78 ใบ — อ่านจากไพ่ใหม่บนโต๊ะควบคู่พื้นดวงเดิมเท่านั้น ห้ามเอาไพ่ที่ลงกองทิ้งจากสำรับก่อนมาปน)${deckCarryoverSummary ? `\nบันทึกสั้นๆ จากสำรับก่อนหน้า: ${deckCarryoverSummary}` : ''}`
    : '';
  const hasKnownAge = typeof extNatal.age === 'number';
  const extNatalLine = hasKnownAge
    ? (lang === 'en'
        ? `Verified Age & Natal Signs: Completed Age ${extNatal.age} years old${effectiveAgeYung ? ` (NEVER address user as age ${effectiveAgeYung}; Thaksa counting yr = ${effectiveAgeYung})` : ''} (${extNatal.lifeStageText}) | Western Tropical Zodiac: ${extNatal.zodiacText} | Chinese Zodiac: ${extNatal.animalText}`
        : lang === 'zh'
          ? `真实年龄与命格: 周岁 ${extNatal.age} 岁${effectiveAgeYung ? `（严禁用虚岁 ${effectiveAgeYung} 岁称呼当前年龄；行年虚岁=${effectiveAgeYung}）` : ''}（${extNatal.lifeStageText}） | 西占回归黄道: ${extNatal.zodiacText} | 生肖: ${extNatal.animalText}`
          : `อายุจริงและจักรราศี: อายุเต็ม ${extNatal.age} ปีบริบูรณ์${effectiveAgeYung ? ` (ห้ามใช้อายุย่าง ${effectiveAgeYung} ปีเรียกเป็นวัยปัจจุบันเด็ดขาด; อายุย่าง ${effectiveAgeYung} ใช้เดินวงล้อทักษาเท่านั้น)` : ''} (${extNatal.lifeStageText}) | ราศีสากลตะวันตก (Tropical): ${extNatal.zodiacText} | ปีนักษัตร: ${extNatal.animalText}`)
    : (extNatal.zodiacText
        ? (lang === 'en'
            ? `Natal Signs: Western Tropical Zodiac: ${extNatal.zodiacText} | Chinese Zodiac: ${extNatal.animalText}`
            : lang === 'zh'
              ? `命格星座: 西占回归黄道: ${extNatal.zodiacText} | 生肖: ${extNatal.animalText}`
              : `จักรราศีสากลตะวันตก (Tropical): ${extNatal.zodiacText} | ปีนักษัตร: ${extNatal.animalText}`)
        : '');
  const factsLine = Array.isArray(userFacts) && userFacts.length > 0
    ? `บริบทชีวิตจริงที่ผู้ถามเคยเล่าไว้ (ใช้ประกอบคำแนะนำให้ตรงตัวตน): ${userFacts.join(' | ')}`
    : '';
  const answerContractLine = buildQuestionAnswerContract(
    resolvedProfile,
    Boolean(normalizedIsNatal10),
    spreadArr.length,
    Boolean(customPos3 || (!effectiveIsNatal10 && !effectiveIsFuture10 && spreadArr.length === 3)),
    positions3,
    effectiveIsFuture10,
    isNonTimelineFuture10,
    isDeepMacroFuture10
  );
  const switchLine = topicSwitchedFrom
    ? `คำสั่งสำคัญเมื่อเปลี่ยนประเด็น: ไพ่ 3 ใบเดิมบนโต๊ะถูกเปิดไว้สำหรับหัวข้อ "${topicSwitchedFrom}" จึงดึงไพ่พื้นดวง 10 ใบมาใช้อ่านให้แทนในรอบนี้ — ให้บอกผู้ถามสั้นๆ อย่างเป็นมิตรว่ากำลังอ่านจากไพ่พื้นดวงหลัก และแนะนำให้กดจั่วไพ่เพิ่ม 1-3 ใบหากอยากเจาะลึกเรื่องใหม่นี้โดยตรง`
    : '';
  const cleanSpreadPatterns = typeof spreadPatterns === 'string' ? spreadPatterns.trim() : '';
  const cleanPastMemory = typeof pastSessionMemory === 'string' ? pastSessionMemory.trim() : '';
  const hasReversed = spreadArr.some((c) => Boolean(c?.reversed));

  const cleanSpreadPresetTitle = typeof spreadPresetTitle === 'string' ? spreadPresetTitle.trim() : '';
  const compactNatalLine = formatCompactNatalBaseline(natalCards, resolvedProfile, qText, Boolean(normalizedIsNatal10), resolvedNatalCelticPositions);

  const cleanEarlierDigest = typeof earlierContextDigest === 'string' ? earlierContextDigest.trim() : '';
  const rawHistList = Array.isArray(recentHistory) ? recentHistory : [];
  const normQ = qText.trim();
  const isUserHistoryEntry = (h) => {
    const r = String(h?.role || h?.sender || '').toLowerCase();
    return r === 'user' || r === 'querent' || r === 'human' || (!r && !['สติ', 'Sati', '思谛'].includes(h?.speaker));
  };
  const filteredHist = rawHistList.filter((h) => {
    if (!h || typeof h !== 'object' || h.isDrawAction || h.isExpandAction || h.isSystem) return false;
    return String(h.role || h.sender || '').toLowerCase() !== 'system';
  });
  const lastHistEntry = filteredHist[filteredHist.length - 1];
  const lastIsCurrentUserQ = Boolean(
    lastHistEntry
    && isUserHistoryEntry(lastHistEntry)
    && String(lastHistEntry.text ?? lastHistEntry.content ?? '').trim() === normQ
  );
  const priorHistoryForPsych = (lastIsCurrentUserQ ? filteredHist.slice(0, -1) : filteredHist).map((h) => ({
    ...h,
    role: isUserHistoryEntry(h) ? 'user' : 'sati'
  }));
  const hasPriorUserTurns = priorHistoryForPsych.some((h) => h.role === 'user');
  const isFirstTurn = readingMode === 'main_spread'
    && !hasPriorUserTurns
    && !cleanEarlierDigest
    && Number(deckNumber || 1) <= 1;

  const enrichedUserProfile = freshUserProfile;
  const thai7N9B = computeThai7Number9Base(enrichedUserProfile, profileWithRawQ, {
    lang,
    annualThaksa: resolvedAnnualThaksa,
    cards: spreadArr
  });
  const siderealTransits = computeSiderealPlanetaryTransits(enrichedUserProfile, refNowDate, { lang });
  const birthLagna = computeThaiSiderealLagna(enrichedUserProfile, { lang });
  const quintessence = computeTarotQuintessence(spreadArr, {
    lang,
    questionProfile: profileWithRawQ
  });
  const mindfulPlan = buildMindfulCommunicationPlan(
    qText,
    spreadArr,
    enrichedUserProfile,
    {
      ...(computedInter || {}),
      annualThaksa: resolvedAnnualThaksa,
      domainThaksa: thaksaFocus,
      elementalDignity: posDignity,
      causalDynamics,
      thai7N9B,
      quintessence
    },
    {
      lang,
      history: priorHistoryForPsych,
      questionProfile: profileWithRawQ,
      readingMode,
      isNatal10: isCeltic10,
      isFuture10: effectiveIsFuture10,
      isFirstTurn
    }
  );
  const rawMindfulBlock = formatMindfulPromptBlock(mindfulPlan, lang);
  const mindfulPromptBlock = isSameChat && !asksForAction && rawMindfulBlock
    ? rawMindfulBlock
        .replace(/\s*(?:ปิดด้วยก้าวที่เลือกเองได้:|Close with choice:|收尾给自主小步：)[^\n]*/i, '')
        .trim()
    : rawMindfulBlock;

  const openingStyles = [
    'เข้าคำตอบตรงประเด็นด้วยภาษาพูดธรรมดาเหมือนเพื่อนคุยกัน (ไม่ต้องเกริ่นอารมณ์ ไม่ต้องทักทาย "สวัสดี" และไม่ขึ้นต้นซ้ำซาก)',
    'เปิดด้วยคำตอบที่คนถามอยากรู้ที่สุดก่อน แล้วค่อยเล่าสาเหตุจากหน้าไพ่แบบเล่าให้เพื่อนฟังเข้าใจง่ายๆ',
    'เริ่มจากมุมมองที่ตรงใจและชัดเจนที่สุดของหน้าไพ่ชุดนี้ แล้วชวนคิดต่ออย่างเป็นธรรมชาติโดยไม่ต้องใช้ประโยคปิดสำเร็จรูป',
    'ชี้ทิศทางหรือคำตอบให้ชัดตั้งแต่ต้นด้วยน้ำเสียงจริงใจเป็นกันเอง ปรับจังหวะการปิดจบให้เข้ากับเรื่องจริง (ไม่ต้องลงท้ายด้วย ก้าวแรกวันนี้คือ เหมือนกันทุกครั้ง)'
  ];
  const openingDirective = normalizedIsNatal10
    ? 'เป็นรอบเปิดไพ่พื้นดวง 10 ใบแรก ทักทายอย่างอบอุ่นเป็นกันเองสัก 1 ประโยค แล้วค่อยเชื่อมเข้าพื้นดวงและหน้าไพ่ด้วยภาษาคนคุยกัน'
    : (mindfulPlan?.isSelfRoast
        ? 'เปิดประโยคแรกด้วยการทักจี้จุดจริงแบบเพื่อนสนิท 1 ประโยคคมกริบสไตล์พูดตรงไม่อ้อมค้อม อิงหน้าไพ่กับธาตุเกิด (ไม่อวยกลวง ไม่หยาบ) แล้วเล่าต่อด้วยภาษาพูดธรรมชาติ'
        : (effectiveIsFuture10 && isDeepMacroFuture10
            ? 'เป็นรอบเจาะลึกภาพใหญ่ 10 ใบ (Macro Deep-Dive) — เปิดด้วยการสรุปแก่นแท้ของเรื่องนี้ให้คมชัดก่อน แล้วค่อยคลี่ขยายทั้งปมซ่อนเร้น ปัจจัยคนรอบข้าง จุดเปลี่ยน และบทสรุประยะยาวแบบละเอียดทุกมิติ (ไม่ต้องทักทาย "สวัสดี" และไม่ต้องท่องไล่ชื่อไพ่ 1-10)'
            : (effectiveIsFuture10 && !isNonTimelineFuture10
            ? 'เป็นรอบเจาะลึกภาพใหญ่และพยากรณ์ระยะยาว 10 ใบ (อนาคต 1-2 ปีขึ้นไป) — เปิดด้วยการสรุปแกนภาพใหญ่และจุดหมายระยะไกลอย่างชัดเจน แล้วขยายรายละเอียดจุดเปลี่ยนสำคัญทุกช่วงอย่างลึกซึ้ง (ไม่ต้องทักทาย "สวัสดี" และไม่ต้องไล่ชื่อไพ่ทั้ง 10 ใบ)'
            : (effectiveIsFuture10 && isNonTimelineFuture10
                ? 'เป็นรอบเจาะลึกนิสัย/ตัวตนจากไพ่ 10 ใบ — เปิดด้วยการทักตรงนิสัยหลักและจุดที่เจ้าตัวเป็นจริงๆ ทันทีด้วยภาษาคนคุยกัน ห้ามบังคับเล่าไทม์ไลน์ 6-12 เดือนหรือ 1-2 ปีข้างหน้า'
                : (readingMode === 'same_spread_chat'
                    ? 'ตอบคำถามเจาะจงตรงประเด็นทันทีแบบคุยแชทสดกับเพื่อน (ไม่ต้องทักทาย และไม่ต้องสรุปหน้าไพ่ซ้ำ)'
                    : (resolvedProfile.isAgeTiming
                        ? 'ตอบช่วงอายุหรือกรอบเวลาที่เหมาะสมที่สุดตั้งแต่ต้น (ชั่งจากความเร็วไพ่ร่วมกับหน้าต่างอายุเฉพาะหมวดใน <divination_synthesis>) ด้วยภาษาพูดที่คนทั่วไปฟังเข้าใจทันที'
                        : openingStyles[((Array.isArray(recentHistory) ? recentHistory.length : 0) + Number(deckNumber || 1)) % openingStyles.length]))))));
  const profileLine = !normalizedIsNatal10
    ? `วิเคราะห์คำถาม: topic=${resolvedProfile.topic}, subDomain=${resolvedProfile.subDomain}, intent=${resolvedProfile.intent}, isBroadOpen=${Boolean(resolvedProfile.isBroadOpen)}${resolvedProfile.isAgeTiming ? ', isAgeTiming=true' : ''}${mindfulPlan?.isSelfRoast ? ', isSelfRoast=true' : ''}`
    : '';

  const calibEntries = Array.isArray(calibrationFeedback) ? calibrationFeedback.filter((c) => c && typeof c === 'object') : [];
  const latestCalib = calibEntries[calibEntries.length - 1] || null;
  const hasCalibrationReset = latestCalib?.verdict === 'inaccurate';
  const calibrationLine = calibEntries.length > 0
    ? `${hasCalibrationReset ? 'คำสั่งปรับฐานความแม่นยำด่วน (Calibration Reset): ทิ้งสมมติฐานเดิมที่ผู้ถามทักว่าไม่ตรง แล้วตั้งมุมอ่านใหม่จากข้อเท็จจริงล่าสุดของผู้ถามร่วมกับหน้าไพ่ทันที | ' : ''}ผลปรับจูนความแม่นยำจากผู้ถาม (Calibration Loop Feedback): ${calibEntries.map((c) => {
        const note = String(c.note || '').trim();
        const qRef = String(c.question || '').trim();
        const cardsRef = String(c.cardsSummary || '').trim();
        return c.verdict === 'inaccurate'
          ? `[ยังไม่ตรง/ต้องปรับสมมติฐานใหม่: ${note || 'ผู้ถามแจ้งว่ายังไม่ตรง'}${qRef ? ` (คำถาม: ${qRef})` : ''}]`
          : `[ทายตรงจุดแล้ว/ยึดเป็นแกนต่อยอด: ${note || qRef || 'ผู้ถามยืนยันว่าตรงประเด็น'}${cardsRef ? ` (ไพ่: ${cardsRef})` : ''}]`;
      }).join(' | ')}`
    : '';

  const modeDirective = readingMode === 'same_spread_chat'
    ? `โหมดตอบ (readingMode=same_spread_chat, รอบเจาะลึกบนไพ่เดิมที่ ${followUpDepth}): สังเคราะห์จากไพ่ทุกใบบนโต๊ะ (${spreadArr.length} ใบ) และทักษาด้านล่างอยู่เบื้องหลังเพื่อความแม่นยำ แต่ตอบสั้นคมแบบคุยแชทสดเพียง 1 ย่อหน้า (1-3 ประโยคเท่านั้น) ตรงเข้าคำตอบของ "${qText}" ทันที ห้ามไล่อธิบายความหมายหน้าไพ่ซ้ำ${asksForCardName ? ' (ผู้ถามถามหาชื่อไพ่ ให้ระบุเฉพาะชื่อไพ่ที่ชี้จุดนี้สั้นๆ ได้)' : ' และไม่ต้องเอ่ยชื่อไพ่ในคำตอบ'} ${asksForAction ? 'สรุปวิธีรับมือสั้นๆ 1 ประโยคให้ตรงคำถาม' : 'ไม่ต้องแถมคำแนะนำยาวต่อท้ายเพราะผู้ถามไม่ได้ถามวิธีแก้'} ${followUpDepth >= 3 ? 'และหากคำถามนี้เจาะลึกเกินขอบเขตไพ่เดิมแล้ว ให้ตบท้ายเบาๆ 1 ประโยคว่ากดจั่วเพิ่ม 1-3 ใบได้' : 'รอบนี้ยังไม่ต้องชวนจั่วไพ่เพิ่มเว้นแต่คำถามแตกออกนอกขอบเขตไพ่เดิมชัดเจน'}`
    : (readingMode === 'expand_draw'
        ? `โหมดตอบ (readingMode=expand_draw) — โหมดจั่วไพ่ขยายคำถามเดิม: ผู้ถามตั้งใจจั่วไพ่ใหม่เพิ่มเพื่อขยายความคำถามก่อนหน้า — ตอบสั้นกระชับเพียง 1-2 ย่อหน้าสั้นๆ เจาะเฉพาะมุมใหม่ที่ไพ่ชุดนี้เปิดเพิ่มทันที ไม่ต้องทวนคำอธิบายยาวเหมือนรอบแรก และห้ามทักว่าถามเรื่องเดิมซ้ำ`
        : '');

  const questionFocusBlock = [
    '<question_focus>',
    `Target Language: ${targetLangDesc}`,
    currentDateLine,
    deckHeader,
    `โหมดการตอบ (Response Mode): ${readingMode}`,
    `คำถามล่าสุดที่ต้องตอบให้ตรงประเด็น: "${qText}"`,
    profileLine,
    answerContractLine,
    modeDirective,
    switchLine,
    calibrationLine,
    factsLine,
    '</question_focus>'
  ].filter(Boolean).join('\n');

  const drawnCardsBlock = [
    '<drawn_cards>',
    !normalizedIsNatal10 && spreadArr.length === 3 && (cleanSpreadPresetTitle || customPos3)
      ? `กรอบผัง 3 ใบที่ผู้ถามเลือก (${cleanSpreadPresetTitle || positions3.join(' · ')}): ตีความแต่ละใบให้ตรงตามบทบาท [${positions3.join(' -> ')}] อย่างชัดเจน`
      : '',
    `ไพ่ที่เปิดอยู่บนโต๊ะตอนนี้ (${spreadArr.length} ใบ):\n${formattedSpread || 'ยังไม่มีไพ่เปิดเพิ่มเติม'}`,
    '</drawn_cards>'
  ].filter(Boolean).join('\n');

  const domainThaksaLine = thaksaFocus?.compactPromptBlock || '';
  const rawElemStr = String(freshUserProfile?.element || '').trim();
  const elemTrait = rawElemStr.replace(/^ธาตุ[^\s(]+\s*/, '').trim();
  const baseElemText = freshUserProfile?.elemShort
    ? (lang === 'en'
        ? `Birth Element: ${freshUserProfile.elemShort}`
        : lang === 'zh'
          ? `出生日元素: ${freshUserProfile.elemShort}`
          : `ธาตุประจำวันเกิด: ธาตุ${freshUserProfile.elemShort}${elemTrait ? ` ${elemTrait}` : ''}`)
    : rawElemStr;
  const natalBaseParts = [
    freshUserProfile?.dayName || '',
    baseElemText,
    freshUserProfile?.lifePath
      ? (lang === 'en' ? `Life Path ${freshUserProfile.lifePath}` : lang === 'zh' ? `生命灵数 ${freshUserProfile.lifePath}` : `เลขชีวิต ${freshUserProfile.lifePath}`)
      : ''
  ].filter(Boolean);
  const natalBaseLine = natalBaseParts.length
    ? (lang === 'en'
        ? `Thai Thaksa Birth Base: ${natalBaseParts.join(', ')}`
        : lang === 'zh'
          ? `泰式八宫出生底盘: ${natalBaseParts.join(', ')}`
          : `พื้นดวงเกิดตามวันทักษาไทย: ${natalBaseParts.join(', ')}`)
    : '';
  const thai7N9BLine = thai7N9B?.available && thai7N9B?.compactPromptLine ? thai7N9B.compactPromptLine : '';
  const birthLagnaLine = !isSameChat && birthLagna?.available && birthLagna?.compactPromptLine
    ? birthLagna.compactPromptLine
    : '';
  const siderealTransitLine = !isSameChat && siderealTransits?.available && siderealTransits?.compactPromptLine
    ? siderealTransits.compactPromptLine
    : '';
  const quintessenceLine = quintessence?.compactPromptLine || '';

  const sameChatAgePin = hasKnownAge
    ? `อายุเต็ม ${extNatal.age} ปี${effectiveAgeYung ? ` (ห้ามใช้อายุย่าง ${effectiveAgeYung} เป็นวัยปัจจุบัน)` : ''}`
    : '';

  const isDeepSameChatFollowUp = isSameChat && ['why', 'other_person', 'decision'].includes(resolvedProfile.intent);
  const masterConvergenceLine = !isSameChat
    ? (() => {
        const pillars = [];
        const cardLead = spreadArr.slice(0, 3).map((c) => c?.th || c?.name || '').filter(Boolean).join(' / ');
        if (cardLead || quintessence?.majorName) {
          pillars.push(`เสา1(ไพ่หลัก+แก่นรวม): ${[cardLead, quintessence?.shortOfflineClause || ''].filter(Boolean).join(' | ')}`);
        }
        if (birthLagna?.available || siderealTransits?.shortOfflineClause) {
          pillars.push(`เสา2(ลัคนา+ดาวจรใหญ่): ${[birthLagna?.available ? birthLagna.summaryLabel : '', siderealTransits?.shortOfflineClause || ''].filter(Boolean).join(' | ')}`);
        }
        if (thaksaFocus?.shortOfflineClause || thai7N9B?.available) {
          const p3Parts = [
            thaksaFocus?.shortOfflineClause || '',
            thai7N9B?.available && thai7N9B?.shortOfflineClause ? thai7N9B.shortOfflineClause : ''
          ].filter(Boolean);
          if (p3Parts.length) pillars.push(`เสา3(ทักษา+เลข7ตัว9ฐาน): ${p3Parts.join(' | ')}`);
        }
        if (nameEnergy?.available || natalBaseLine) {
          pillars.push(`เสา4(พลังชื่อรวม+พื้นดวง): ${[nameEnergy?.available ? nameEnergy.shortOfflineClause : '', freshUserProfile?.dayName || '', extNatal?.zodiacText || ''].filter(Boolean).join(' · ')}`);
        }
        return pillars.length
          ? `แกนสังเคราะห์ 4 เสา (Master Convergence — ต้องร้อยเชื่อมจุดตัดทั้ง 4 เสาเข้ากับคำถามจริง ไม่เอ่ยอักษรเดี่ยวในชื่อ): ${pillars.join(' || ')}`
          : '';
      })()
    : '';
  const synthesisBlock = isSameChat
    ? [
        '<divination_synthesis>',
        `ผู้ถาม: ชื่อเล่น "${nick}" (ให้เรียกด้วยชื่อเล่น "${nick}" เสมอ ใช้เรียกขานคุยแชทเท่านั้น ห้ามนำชื่อเล่นไปคิดอักษรทักษาหรือกาลกิณีเด็ดขาด)`,
        sameChatAgePin,
        colorGuidanceLine,
        timingLine,
        upcomingThaksaLine,
        isDeepSameChatFollowUp ? causalLine : '',
        isDeepSameChatFollowUp ? quintessenceLine : '',
        (asksLuckyColor || resolvedProfile.intent === 'timing' || resolvedProfile.isAgeTiming || hasCalibrationReset) ? domainThaksaLine : '',
        mindfulPromptBlock,
        '</divination_synthesis>'
      ].filter(Boolean).join('\n')
    : [
        '<divination_synthesis>',
        dignityLine,
        causalLine,
        timingLine,
        upcomingThaksaLine,
        cleanSpreadPatterns ? `ภาพรวมโครงสร้างไพ่ทั้งชุด (Spread Patterns): ${cleanSpreadPatterns}` : '',
        `ผู้ถาม: ชื่อเล่น "${nick}" (ให้เรียกด้วยชื่อเล่น "${nick}" เสมอ ใช้เรียกขานคุยแชทเท่านั้น ห้ามนำชื่อเล่นไปคิดอักษรทักษาหรือกาลกิณีเด็ดขาด)`,
        natalBaseLine,
        birthLagnaLine,
        extNatalLine,
        natalThaksaLine,
        colorGuidanceLine,
        // Keep domainThaksaLine before astroIntersectionLine so isolated `|` segments for ศรีจร / กาลกิณีจร always resolve cleanly first
        domainThaksaLine,
        astroIntersectionLine,
        thai7N9BLine,
        siderealTransitLine,
        quintessenceLine,
        masterConvergenceLine,
        mindfulPromptBlock,
        '</divination_synthesis>'
      ].filter(Boolean).join('\n');

  const backgroundItems = isSameChat
    ? [
        digestText ? `สรุปบทสนทนาล่าสุดในสำรับนี้ (ใช้ต่อเนื่องเฉพาะคำถามเดิม ห้ามลากหัวข้อเก่าข้ามประเด็น):\n${digestText}` : '',
        recentOpenings.length ? `ประโยคเปิดที่ใช้ไปแล้วในตาก่อนหน้า (ห้ามขึ้นต้นซ้ำเด็ดขาด): ${recentOpenings.join(' | ')}` : '',
        `คำสั่งสไตล์การเปิดประโยคตานี้: ${openingDirective}`
      ].filter(Boolean)
    : [
        compactNatalLine,
        cleanPastMemory ? `ความต่อเนื่องจากรอบก่อนหน้า (Cross-Session Memory): ${cleanPastMemory}` : '',
        cleanEarlierDigest ? `สรุปบริบทช่วงต้นของการสนทนา (Earlier Context Digest): ${cleanEarlierDigest}` : '',
        digestText ? `สรุปบทสนทนาล่าสุดในสำรับนี้ (ใช้เป็นพื้นหลังเท่านั้น หากคำถามล่าสุดเปลี่ยนเรื่องใหม่ ห้ามนำประเด็นเก่ามาปนเด็ดขาด):\n${digestText}` : '',
        recentOpenings.length ? `ประโยคเปิดที่ใช้ไปแล้วในตาก่อนหน้า (ห้ามขึ้นต้นซ้ำเด็ดขาด ให้เปลี่ยนมุมเปิดใหม่): ${recentOpenings.join(' | ')}` : '',
        `คำสั่งสไตล์การเปิดประโยคตานี้: ${openingDirective}`
      ].filter(Boolean);

  const backgroundBlock = backgroundItems.length > 0
    ? ['<background_context>', ...backgroundItems, '</background_context>'].join('\n')
    : '';

  const answerNowInstruction = mindfulPlan?.crisisFlag
    ? `สำคัญด้านความปลอดภัยของใจ: ผู้ถามมีสัญญาณความทุกข์รุนแรงหรือภาวะวิกฤต — ประคองอย่างอ่อนโยนไม่ตัดสิน ชวนหยุดกดดันตัวเองและติดต่อคนไว้ใจ แพทย์ หรือสายด่วน 1323 (หรือสายด่วนฉุกเฉินในภาษาเป้าหมาย) ทันทีโดยไม่ทำนายชี้ขาดเรื่องสุขภาพ/ชีวิต สำหรับ${nick} ไร้ Markdown ไร้อีโมจิ`
    : (isSameChat
        ? `โหมดแชทถามต่อ (same_spread_chat): ตอบคำถามเจาะจง "${qText}" ให้ตรงจุดทันทีสำหรับ${nick} โดยใช้ไพ่ทุกใบบนโต๊ะ (${spreadArr.length} ใบ) เป็นฐานคิดเบื้องหลัง แต่เขียนสั้นคมแบบคุยกับเพื่อนเพียง 1 ย่อหน้า (1-3 ประโยคเท่านั้น) ห้ามไล่อธิบายหน้าไพ่ซ้ำ${asksForCardName ? '' : ' และไม่ต้องเอ่ยชื่อไพ่'}${asksForAction ? '' : ' และไม่ต้องแถมขั้นตอนคำแนะนำยาว'}${mindfulPlan?.isSelfRoast ? ' (จี้จุดตรงๆ 1 ประโยคคมๆ แบบเพื่อนสนิทตามหน้าไพ่)' : ''} ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
        : (readingMode === 'expand_draw'
            ? `โหมดขยายไพ่ (expand_draw): ตอบคำถาม "${qText}" สำหรับ${nick} ให้ตรงและจบครบบริบูรณ์ใน 1-2 ย่อหน้าสั้นๆ เจาะตรงจุดใหม่ที่ไพ่ที่เพิ่งจั่ว (${spreadArr.length} ใบ) เปิดเพิ่มทันที${mindfulPlan?.isSelfRoast ? ' เปิดประโยคแรกด้วยสไตล์เพื่อนสนิททักตรงจี้ใจดำ 1 ประโยคคมๆ อิงหน้าไพ่ แล้วค่อยชี้เหตุผลและทางแก้' : ''} ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
            : Boolean(normalizedIsNatal10)
                ? `โหมดพื้นดวง 10 ใบ (Natal Chart 10 Cards): สังเคราะห์ภาพรวมพื้นดวง 10 ใบ จุดแข็ง/จุดบอด งาน เงิน ความรัก และทิศทางหลักสำหรับ${nick} เป็นเรื่องเดียวกันภายใน 3-4 ย่อหน้าสั้น (~550-850 ตัวอักษร ย่อหน้าละ 2-3 ประโยค ทักทายอบอุ่นสั้นๆ ได้ 1 ประโยค ห้ามไล่เรียง 1-10 และยึดอายุเต็มจาก <divination_synthesis> เท่านั้น) ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
                : effectiveIsFuture10 && isNonTimelineFuture10
                    ? `โหมดเจาะลึกลักษณะนิสัย 10 ใบ: ตอบคำถาม "${qText}" สำหรับ${nick} ด้วยภาษาพูดเพื่อนสนิทที่เข้าใจง่าย เจาะลึกครบทั้งนิสัยแกนหลัก รากฐานในใจ จุดแข็ง จุดบอด และมุมมองคนรอบข้างจากไพ่เด่นร่วมกับธาตุวันเกิด (~650-1,050 ตัวอักษร)${mindfulPlan?.isSelfRoast ? ' (เปิดคมๆ จี้จุดจริง 1 ประโยคแบบเพื่อนรู้ทัน ไม่อวย)' : ''} ห้ามบังคับใส่ไทม์ไลน์ 6-12 เดือนหรือ 1-2 ปีข้างหน้า ห้ามไล่เรียง 1-10 และไม่ต้องย้ำอายุหรือปิดท้ายแบบสูตรสำเร็จ ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
                    : effectiveIsFuture10 && isDeepMacroFuture10
                    ? `โหมดเจาะลึกภาพใหญ่ 10 ใบ (Macro Deep-Dive — แยกจากพื้นดวงกำเนิด): ตอบคำถาม "${qText}" สำหรับ${nick} ให้ลึก กว้าง และละเอียดกว่าไพ่ 1-3 ใบอย่างชัดเจน โดยสังเคราะห์แก่นสถานการณ์ + แรงต้านหรือปมลึกที่ซ่อนอยู่ + ปัจจัยคนรอบข้างและสภาพแวดล้อม + ท่าทีที่เจ้าตัวต้องปรับ + ทิศทางปลายทางระยะยาวจากไพ่แกนหลัก 4-6 ใบร่วมกับ <divination_synthesis> เป็น 4-5 ย่อหน้าลื่นไหล (~750-1,250 ตัวอักษร ห้ามไล่เรียงชื่อไพ่ 1-10) ด้วยภาษาพูดเข้าใจง่าย ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
                    : effectiveIsFuture10
                    ? `โหมดเจาะลึกภาพใหญ่และพยากรณ์ระยะยาว 10 ใบ (อนาคต 1-2 ปีขึ้นไป — แยกจากพื้นดวงกำเนิด): ตอบคำถาม "${qText}" สำหรับ${nick} โดยขยายมุมมองให้กว้าง ลึก และไกลที่สุด ตั้งแต่แก่นสถานการณ์ตอนนี้ -> จุดก่อตัว 3-6 เดือน -> จุดเปลี่ยนสำคัญ 6-12 เดือน -> ภาพรวมปลายทาง 1-2 ปีขึ้นไป พร้อมผ่าปัจจัยคนรอบข้าง จุดเสี่ยงที่ซ่อนอยู่ และกลยุทธ์ที่ต้องปรับ คัดไพ่แกนหลัก 4-6 ใบมาเชื่อมกับจังหวะทักษาและดาวจรใหญ่ใน <divination_synthesis> เป็น 4-5 ย่อหน้าลื่นไหล (~750-1,250 ตัวอักษร ห้ามไล่เรียง 1-10) ด้วยภาษาพูดเข้าใจง่าย ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ`
                    : `${mindfulPlan?.isSelfRoast ? 'โหมดเพื่อนซี้พูดตรง: ประโยคแรกทักจี้จุดบอดจริงของเจ้าตัวใน 1 ประโยคคมๆ อิงหน้าไพ่กับธาตุเกิด (ไม่อวยกลวง ไม่หยาบ) จากนั้น ' : ''}ตอบคำถาม "${qText}" ให้ตรงประเด็นสำหรับ${nick} ด้วยภาษาพูดไทยธรรมดาที่เพื่อนคุยกันจริงๆ (กระชับและคมลึก 3 ย่อหน้า ~450-850 ตัวอักษร: ย่อหน้า 1 ฟันธงตรงคำถาม -> ย่อหน้า 2 ร้อยจุดตัดไพ่กับลัคนา/ดาวจร/เลข 7 ตัว/ภาพรวมพลังชื่อจริงโดยห้ามเอ่ยตัวอักษรเดี่ยวในชื่อ -> ย่อหน้า 3 เงื่อนไขพลิกเกมและจังหวะเวลา; ไม่ต้องย้ำอายุถ้าไม่เกี่ยวกับคำถาม และห้ามปิดท้ายซ้ำแพตเทิร์นเดิมทุกครั้ง ตามภาษาเป้าหมาย ไร้ Markdown ไร้อีโมจิ)`));

  const answerNowBlock = [
    '<answer_now>',
    answerNowInstruction,
    '</answer_now>'
  ].join('\n');

  const userContext = [
    questionFocusBlock,
    drawnCardsBlock,
    synthesisBlock,
    backgroundBlock,
    answerNowBlock
  ].filter(Boolean).join('\n\n');

  return {
    lang,
    readingMode,
    systemInstruction: SATI_SYSTEM_PROMPT,
    userContext,
    formattedSpread,
    hasReversed
  };
}

export async function handleSatiReadRequest(body, options = {}) {
  const apiKey = getGeminiApiKey();

  if (!apiKey) {
    return {
      fallback: true,
      reason: 'NO_SERVER_API_KEY'
    };
  }

  const { lang, systemInstruction, userContext } = buildSatiPromptBundle(body);
  const candidateModels = getCandidateGeminiModels(body);
  let usedModel = candidateModels[0] || PRIMARY_GEMINI_MODEL;
  const primaryRouting = resolveThinkingConfigForRequest(body, usedModel);
  const hasCustomClientFactory = typeof options?.createAiClient === 'function';
  const sharedMockAi = hasCustomClientFactory ? createGeminiClient(apiKey, options, resolveClientTimeoutMs(primaryRouting)) : null;
  const requestDeadline = Date.now() + MAX_TOTAL_READ_MS;
  let rawOutput = '';
  let usedThinkingLevel = primaryRouting.thinkingLevel;
  let lastErr = null;

  for (const model of candidateModels) {
    const remainingMs = requestDeadline - Date.now();
    if (remainingMs < 4000) break;
    const routing = resolveThinkingConfigForRequest(body, model);
    const config = buildModelGenerateConfig(model, systemInstruction, routing);
    const ai = hasCustomClientFactory
      ? sharedMockAi
      : createGeminiClient(apiKey, options, Math.min(resolveClientTimeoutMs(routing), remainingMs));
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userContext,
        config
      });
      const text = (response?.text || '').trim();
      if (text) {
        rawOutput = text;
        usedModel = model;
        usedThinkingLevel = routing.thinkingLevel;
        break;
      }
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || err || '');
      if (COOLDOWN_ERROR_RE.test(msg)) {
        markModelQuotaCooldown(model, msg);
      }
    }
  }

  const reply = sanitizeSatiText(rawOutput, lang);
  if (!reply) {
    return { fallback: true, reason: lastErr?.message || 'EMPTY_MODEL_OUTPUT' };
  }
  return { reply, fallback: false, model: usedModel, thinkingLevel: usedThinkingLevel };
}

export function isMonetizationEnabled(options = {}) {
  if (options && typeof options.monetizationEnabled === 'boolean') {
    return options.monetizationEnabled;
  }
  return String(process.env.MONETIZATION_ENABLED || '').trim().toLowerCase() === 'true';
}

export function isGmailAddress(email) {
  return /^[^\s@]+@(gmail\.com|googlemail\.com)$/i.test(String(email || '').trim());
}

export function resolveGoogleAuthConfig(options = {}) {
  const googleClientId = String(options?.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? '').trim();
  const authSecret = String(options?.authSecret ?? process.env.SATI_AUTH_SECRET ?? '').trim()
    || crypto.createHash('sha256').update(`sati-local-auth:${googleClientId || 'dev'}`).digest('hex');
  return { googleClientId, authSecret, googleEnabled: Boolean(googleClientId) };
}

export function createSatiAuthToken(payload, secret) {
  const safePayload = {
    email: String(payload?.email || '').trim().toLowerCase(),
    name: String(payload?.name || '').trim().slice(0, 80),
    provider: String(payload?.provider || 'google'),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60
  };
  const bodyB64 = Buffer.from(JSON.stringify(safePayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', String(secret || 'sati-dev')).update(bodyB64).digest('base64url');
  return `${bodyB64}.${sig}`;
}

export function verifySatiAuthToken(token, secret) {
  const raw = String(token || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [bodyB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', String(secret || 'sati-dev')).update(bodyB64).digest('base64url');
  try {
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Number.isFinite(Number(parsed.exp)) || Number(parsed.exp) <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(credential, expectedClientId, options = {}) {
  const token = String(credential || '').trim();
  if (!token) {
    return { ok: false, error: 'MISSING_CREDENTIAL' };
  }
  if (typeof options?.verifyGoogleToken === 'function') {
    const custom = await options.verifyGoogleToken(token, expectedClientId);
    if (!custom || !custom.ok || !custom.email) {
      return { ok: false, error: custom?.error || 'INVALID_GOOGLE_TOKEN' };
    }
    return {
      ok: true,
      email: String(custom.email).trim().toLowerCase(),
      name: String(custom.name || '').trim().slice(0, 80),
      picture: String(custom.picture || '').trim().slice(0, 300)
    };
  }
  if (!expectedClientId) {
    return { ok: false, error: 'GOOGLE_AUTH_NOT_CONFIGURED' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`, {
      signal: ctrl.signal
    });
    if (!res.ok) return { ok: false, error: 'INVALID_GOOGLE_TOKEN' };
    const info = await res.json();
    const audOk = String(info?.aud || '').trim() === expectedClientId;
    const iss = String(info?.iss || '').trim();
    const issOk = iss === 'https://accounts.google.com' || iss === 'accounts.google.com';
    const verifiedOk = info?.email_verified === true || String(info?.email_verified || '').toLowerCase() === 'true';
    const expSec = Number(info?.exp || 0);
    const expOk = Number.isFinite(expSec) && expSec > Math.floor(Date.now() / 1000);
    const email = String(info?.email || '').trim().toLowerCase();
    if (!audOk || !issOk || !verifiedOk || !expOk || !email || !email.includes('@')) {
      return { ok: false, error: 'INVALID_GOOGLE_CLAIMS' };
    }
    return {
      ok: true,
      email,
      name: String(info?.name || email.split('@')[0] || '').trim().slice(0, 80),
      picture: String(info?.picture || '').trim().slice(0, 300)
    };
  } catch {
    return { ok: false, error: 'GOOGLE_VERIFY_FAILED' };
  } finally {
    clearTimeout(timer);
  }
}

const AUTH_RATE_WINDOW_MS = 5 * 60_000;
const AUTH_RATE_MAX_REQUESTS = 15;
const authRateMap = new Map();

export function checkAuthRateLimit(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  const prev = authRateMap.get(key) || [];
  const fresh = prev.filter((t) => now - t < AUTH_RATE_WINDOW_MS);
  if (fresh.length >= AUTH_RATE_MAX_REQUESTS) {
    authRateMap.set(key, fresh);
    return { allowed: false, remaining: 0 };
  }
  fresh.push(now);
  authRateMap.set(key, fresh);
  return { allowed: true, remaining: AUTH_RATE_MAX_REQUESTS - fresh.length };
}

export function resetAuthRateLimitForTest() {
  authRateMap.clear();
}

export function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password ?? ''), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password, storedHash) {
  const raw = String(storedHash || '');
  const parts = raw.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const derived = crypto.scryptSync(String(password ?? ''), salt, expected.length);
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function resolveBearerAuthorization(req, targetEmail, authSecret) {
  const authHeader = String(req?.headers?.authorization || req?.headers?.Authorization || '').trim();
  if (!authHeader.startsWith('Bearer ')) return 'none';
  const token = authHeader.slice(7).trim();
  if (!token) return 'none';
  const claims = verifySatiAuthToken(token, authSecret);
  if (!claims || !claims.email) return 'none';
  return String(claims.email).trim().toLowerCase() === String(targetEmail || '').trim().toLowerCase()
    ? 'match'
    : 'mismatch';
}

export function isAuthorizedByBearerToken(req, targetEmail, authSecret) {
  return resolveBearerAuthorization(req, targetEmail, authSecret) === 'match';
}

export function resolveSupabaseConfig(options = {}) {
  if (options && options.usersDbFile && !options.supabaseUrl) {
    return { enabled: false, url: '', key: '', fetchImpl: fetch };
  }
  const url = String(options?.supabaseUrl ?? process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = String(options?.supabaseServiceRoleKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? '').trim();
  const fetchImpl = typeof options?.supabaseFetch === 'function' ? options.supabaseFetch : fetch;
  return { enabled: Boolean(url && key), url, key, fetchImpl };
}

async function supabaseRestRequest(cfg, pathAndQuery, { method = 'GET', body = undefined, prefer = '' } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const headers = {
      apikey: cfg.key,
      Accept: 'application/json'
    };
    if (!String(cfg.key || '').startsWith('sb_')) {
      headers.Authorization = `Bearer ${cfg.key}`;
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const res = await cfg.fetchImpl(`${cfg.url}${pathAndQuery}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: ctrl.signal
    });
    if (!res.ok) {
      throw new Error(`SUPABASE_HTTP_${res.status}`);
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
}

export function createSatiExpressApp(options = {}) {
  const app = express();
  const supabaseCfg = resolveSupabaseConfig(options);
  const usersDbFile = options.usersDbFile || DB_FILE;
  const feedbackDbFile = options.feedbackDbFile || FEEDBACK_FILE;
  const analyticsDbFile = options.analyticsDbFile || ANALYTICS_FILE;
  let usersDbCache = null;
  let feedbackDbCache = null;
  let analyticsDbCache = null;
  let usersWriteQueue = Promise.resolve();
  let feedbackWriteQueue = Promise.resolve();
  let analyticsWriteQueue = Promise.resolve();

  const getUsersDb = () => {
    if (!usersDbCache) {
      const loaded = readJsonFileSafe(usersDbFile, {});
      usersDbCache = loaded && typeof loaded === 'object' && !Array.isArray(loaded) ? loaded : {};
    }
    return usersDbCache;
  };
  const persistUsersDb = (snapshot) => {
    usersDbCache = snapshot;
    usersWriteQueue = usersWriteQueue
      .catch(() => {})
      .then(() => atomicWriteJsonFile(usersDbFile, snapshot).catch((err) => {
        console.warn('[SATI] Non-fatal persistence warning:', err?.message || err);
      }));
    return usersWriteQueue;
  };

  const getFeedbackDb = () => {
    if (!feedbackDbCache) {
      const loaded = readJsonFileSafe(feedbackDbFile, []);
      feedbackDbCache = Array.isArray(loaded) ? loaded : [];
    }
    return feedbackDbCache;
  };
  const persistFeedbackDb = (snapshot) => {
    feedbackDbCache = snapshot;
    feedbackWriteQueue = feedbackWriteQueue
      .catch(() => {})
      .then(() => atomicWriteJsonFile(feedbackDbFile, snapshot).catch((err) => {
        console.warn('[SATI] Non-fatal persistence warning:', err?.message || err);
      }));
    return feedbackWriteQueue;
  };

  const getAnalyticsDb = () => {
    if (!analyticsDbCache) {
      const loaded = readJsonFileSafe(analyticsDbFile, null);
      analyticsDbCache = normalizeAnalyticsDb(loaded);
    }
    return analyticsDbCache;
  };
  const persistAnalyticsDb = (snapshot) => {
    analyticsDbCache = snapshot;
    analyticsWriteQueue = analyticsWriteQueue
      .catch(() => {})
      .then(() => atomicWriteJsonFile(analyticsDbFile, snapshot).catch((err) => {
        console.warn('[SATI] Non-fatal persistence warning:', err?.message || err);
      }));
    return analyticsWriteQueue;
  };

  const getAccountEntry = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    if (!supabaseCfg.enabled) {
      return getUsersDb()[cleanEmail] || null;
    }
    const rows = await supabaseRestRequest(
      supabaseCfg,
      `/rest/v1/sati_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=payload&limit=1`
    );
    return Array.isArray(rows) && rows[0]?.payload && typeof rows[0].payload === 'object'
      ? rows[0].payload
      : null;
  };

  const saveAccountEntry = async (email, entry) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !entry || typeof entry !== 'object') return;
    if (!supabaseCfg.enabled) {
      const db = pruneUsersDbMap({
        ...getUsersDb(),
        [cleanEmail]: entry
      });
      await persistUsersDb(db);
      return;
    }
    await supabaseRestRequest(
      supabaseCfg,
      '/rest/v1/sati_accounts?on_conflict=email',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          email: cleanEmail,
          payload: entry,
          updated_at: entry.updatedAt || new Date().toISOString()
        }
      }
    );
  };

  const getFeedbackEntries = async () => {
    if (!supabaseCfg.enabled) return getFeedbackDb();
    try {
      const rows = await supabaseRestRequest(
        supabaseCfg,
        '/rest/v1/sati_feedback?select=id,nickname,rating,tags,comment,lang,created_at&order=created_at.desc&limit=200'
      );
      if (!Array.isArray(rows)) return [];
      return rows.map((row) => ({
        id: row.id,
        nickname: row.nickname,
        rating: row.rating,
        tags: Array.isArray(row.tags) ? row.tags : [],
        comment: row.comment || '',
        lang: row.lang || 'th',
        createdAt: row.created_at || ''
      }));
    } catch (err) {
      console.warn('[SATI] Supabase feedback read fallback:', err?.message || err);
      return getFeedbackDb();
    }
  };

  const appendFeedbackEntry = async (entry) => {
    if (!supabaseCfg.enabled) {
      const nextList = [entry, ...getFeedbackDb()].slice(0, MAX_FEEDBACK_ENTRIES);
      await persistFeedbackDb(nextList);
      return nextList.length;
    }
    try {
      await supabaseRestRequest(
        supabaseCfg,
        '/rest/v1/sati_feedback',
        {
          method: 'POST',
          prefer: 'return=minimal',
          body: {
            id: entry.id,
            nickname: entry.nickname,
            rating: entry.rating,
            tags: entry.tags,
            comment: entry.comment,
            lang: entry.lang,
            created_at: entry.createdAt
          }
        }
      );
      const list = await getFeedbackEntries();
      return list.length;
    } catch (err) {
      console.warn('[SATI] Supabase feedback write fallback:', err?.message || err);
      const nextList = [entry, ...getFeedbackDb()].slice(0, MAX_FEEDBACK_ENTRIES);
      await persistFeedbackDb(nextList);
      return nextList.length;
    }
  };

  const getAnalyticsRecord = async () => {
    if (!supabaseCfg.enabled) return getAnalyticsDb();
    try {
      const rows = await supabaseRestRequest(
        supabaseCfg,
        '/rest/v1/sati_analytics?bucket=eq.global&select=payload&limit=1'
      );
      return normalizeAnalyticsDb(Array.isArray(rows) ? rows[0]?.payload : null);
    } catch (err) {
      console.warn('[SATI] Supabase analytics read fallback:', err?.message || err);
      return getAnalyticsDb();
    }
  };

  const saveAnalyticsRecord = async (nextDb) => {
    if (!supabaseCfg.enabled) {
      await persistAnalyticsDb(nextDb);
      return;
    }
    try {
      await supabaseRestRequest(
        supabaseCfg,
        '/rest/v1/sati_analytics?on_conflict=bucket',
        {
          method: 'POST',
          prefer: 'resolution=merge-duplicates,return=minimal',
          body: {
            bucket: 'global',
            payload: nextDb,
            updated_at: nextDb.updatedAt || new Date().toISOString()
          }
        }
      );
    } catch (err) {
      console.warn('[SATI] Supabase analytics write fallback:', err?.message || err);
      await persistAnalyticsDb(nextDb);
    }
  };

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(compression({
    filter: (req, res) => {
      if (req.path === '/api/sati/read/stream' || req.path.endsWith('/stream')) {
        return false;
      }
      return compression.filter(req, res);
    }
  }));

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/sati/health', (_req, res) => {
    const hasKey = Boolean(getGeminiApiKey());
    const emailCfg = resolveFeedbackEmailConfig();
    const authCfg = resolveGoogleAuthConfig(options);
    res.json({
      ok: true,
      engine: 'SATI-3D-Engine',
      model: PRIMARY_GEMINI_MODEL,
      fastModel: FAST_GEMINI_MODEL,
      modelOrder: GEMINI_MODEL_ORDER,
      fastModelOrder: FAST_GEMINI_MODEL_ORDER,
      apiConfigured: hasKey,
      feedbackEmailConfigured: Boolean(emailCfg.apiKey && emailCfg.to),
      monetizationEnabled: isMonetizationEnabled(options),
      googleAuthConfigured: authCfg.googleEnabled,
      persistentDbConfigured: supabaseCfg.enabled,
      authSecretConfigured: Boolean(String(options?.authSecret ?? process.env.SATI_AUTH_SECRET ?? '').trim())
    });
  });

  app.get('/api/sati/billing/config', (_req, res) => {
    const previewAllowed = typeof options.allowBillingPreview === 'boolean'
      ? options.allowBillingPreview
      : !IS_VERCEL;
    res.json({
      ok: true,
      enabled: isMonetizationEnabled(options),
      previewAllowed,
      baseCreditPriceTHB: BASE_CREDIT_PRICE_THB,
      monthlyFreeResetFloor: MONTHLY_FREE_RESET_FLOOR,
      starterFreeCredits: STARTER_FREE_CREDITS,
      volumeTiers: CREDIT_VOLUME_TIERS,
      creditCosts: CREDIT_COSTS,
      creditPacks: CREDIT_PACKS,
      subscriptionPlans: SUBSCRIPTION_PLANS
    });
  });

  app.post('/api/sati/billing/preview-action', async (req, res) => {
    const previewAllowed = typeof options.allowBillingPreview === 'boolean'
      ? options.allowBillingPreview
      : !IS_VERCEL;
    if (!previewAllowed) {
      return res.status(403).json({ error: 'PREVIEW_DISABLED' });
    }
    const { email, action, packId, planId, credits } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    if (!cleanEmail) {
      return res.status(400).json({ error: 'MISSING_EMAIL' });
    }
    let existing = null;
    try {
      existing = await getAccountEntry(cleanEmail);
    } catch (err) {
      console.warn('[SATI] Account lookup failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const bearerState = resolveBearerAuthorization(req, cleanEmail, resolveGoogleAuthConfig(options).authSecret);
    if (bearerState === 'mismatch') {
      return res.status(403).json({ error: 'STATE_FORBIDDEN' });
    }
    const reqHash = hashSyncToken(req.headers?.['x-sati-sync-token']);
    if (bearerState !== 'match' && existing && existing._syncTokenHash && !syncTokenHashesMatch(existing._syncTokenHash, reqHash)) {
      return res.status(403).json({ error: 'STATE_FORBIDDEN' });
    }
    const currentBilling = normalizeBillingAccount(existing?.billing);
    let nextBilling;
    try {
      if (action === 'topup_custom') {
        nextBilling = applyCustomTopUp(currentBilling, Number(credits));
      } else if (action === 'topup') {
        nextBilling = applyTopUpPack(currentBilling, String(packId || '').trim());
      } else if (action === 'subscribe') {
        nextBilling = applySubscriptionPlan(currentBilling, String(planId || '').trim());
      } else if (action === 'reset') {
        nextBilling = getDefaultBillingAccount();
      } else {
        return res.status(400).json({ error: 'INVALID_ACTION' });
      }
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'INVALID_BILLING_ITEM' });
    }

    const nextTokenHash = existing?._syncTokenHash || reqHash || '';
    const savedEntry = {
      ...(existing || {}),
      billing: nextBilling,
      ...(nextTokenHash ? { _syncTokenHash: nextTokenHash } : {}),
      updatedAt: new Date().toISOString()
    };
    try {
      await saveAccountEntry(cleanEmail, savedEntry);
    } catch (err) {
      console.warn('[SATI] Account save failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    return res.json({ ok: true, billing: nextBilling });
  });

  app.get('/api/sati/auth/config', (_req, res) => {
    const authCfg = resolveGoogleAuthConfig(options);
    const previewAllowed = typeof options.allowAuthPreview === 'boolean'
      ? options.allowAuthPreview
      : !IS_VERCEL;
    res.json({
      ok: true,
      authRequired: true,
      googleEnabled: authCfg.googleEnabled,
      googleClientId: authCfg.googleClientId,
      previewAllowed
    });
  });

  app.post('/api/sati/auth/register', async (req, res) => {
    const rl = checkAuthRateLimit(resolveClientIp(req));
    if (!rl.allowed) {
      return res.status(429).json({ error: 'RATE_LIMITED', rateLimited: true });
    }
    const authCfg = resolveGoogleAuthConfig(options);
    const {
      email,
      password,
      confirmPassword,
      referralCode,
      termsAccepted,
      ageConfirmed,
      marketingConsent
    } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'INVALID_EMAIL' });
    }
    const pw = String(password ?? '');
    if (pw.length < 8 || pw.length > 128) {
      return res.status(400).json({ error: 'WEAK_PASSWORD' });
    }
    if (confirmPassword !== pw) {
      return res.status(400).json({ error: 'PASSWORD_MISMATCH' });
    }
    if (termsAccepted !== true || ageConfirmed !== true) {
      return res.status(400).json({ error: 'CONSENT_REQUIRED' });
    }
    const cleanRef = String(referralCode || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    let existing = null;
    try {
      existing = await getAccountEntry(cleanEmail);
    } catch (err) {
      console.warn('[SATI] Register lookup failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    if (existing?._auth?.passwordHash) {
      return res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS' });
    }
    const nowIso = new Date().toISOString();
    const displayName = existing?.user?.nickname || existing?.user?.fullname || cleanEmail.split('@')[0];
    const nextAuth = {
      ...(existing?._auth || {}),
      provider: 'password',
      passwordHash: hashPasswordScrypt(pw),
      referralCode: cleanRef,
      marketingConsent: Boolean(marketingConsent),
      ageConfirmed: true,
      termsAcceptedAt: nowIso,
      createdAt: existing?._auth?.createdAt || nowIso
    };
    const nextEntry = {
      ...(existing || {}),
      _auth: nextAuth,
      updatedAt: nowIso
    };
    try {
      await saveAccountEntry(cleanEmail, nextEntry);
    } catch (err) {
      console.warn('[SATI] Register save failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const user = { email: cleanEmail, name: displayName, picture: '', provider: 'password', referralCode: cleanRef };
    const authToken = createSatiAuthToken(user, authCfg.authSecret);
    return res.json({ ok: true, user, authToken });
  });

  app.post('/api/sati/auth/login', async (req, res) => {
    const rl = checkAuthRateLimit(resolveClientIp(req));
    if (!rl.allowed) {
      return res.status(429).json({ error: 'RATE_LIMITED', rateLimited: true });
    }
    const authCfg = resolveGoogleAuthConfig(options);
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    const pw = String(password ?? '');
    if (!cleanEmail || !pw) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }
    let existing = null;
    try {
      existing = await getAccountEntry(cleanEmail);
    } catch (err) {
      console.warn('[SATI] Login lookup failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const storedHash = existing?._auth?.passwordHash || '';
    if (!storedHash || !verifyPasswordScrypt(pw, storedHash)) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }
    const displayName = existing?.user?.nickname || existing?.user?.fullname || cleanEmail.split('@')[0];
    const user = { email: cleanEmail, name: displayName, picture: '', provider: 'password' };
    const authToken = createSatiAuthToken(user, authCfg.authSecret);
    return res.json({ ok: true, user, authToken });
  });

  app.post('/api/sati/auth/google', async (req, res) => {
    const authCfg = resolveGoogleAuthConfig(options);
    const { credential, previewMode, email, name } = req.body || {};
    if (previewMode === true) {
      const previewAllowed = typeof options.allowAuthPreview === 'boolean'
        ? options.allowAuthPreview
        : !IS_VERCEL;
      if (!previewAllowed) {
        return res.status(403).json({ error: 'PREVIEW_DISABLED' });
      }
      const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'INVALID_EMAIL' });
      }
      if (!isGmailAddress(cleanEmail)) {
        return res.status(400).json({ error: 'GMAIL_ONLY_REQUIRED' });
      }
      const cleanName = String(name || cleanEmail.split('@')[0] || '').trim().slice(0, 80);
      const user = { email: cleanEmail, name: cleanName, picture: '', provider: 'google_preview' };
      const nowIso = new Date().toISOString();
      try {
        const existing = await getAccountEntry(cleanEmail);
        await saveAccountEntry(cleanEmail, {
          ...(existing || {}),
          _auth: {
            ...(existing?._auth || {}),
            googleLinked: true,
            googleLinkedAt: existing?._auth?.googleLinkedAt || nowIso,
            provider: existing?._auth?.passwordHash ? existing._auth.provider : 'google_preview'
          },
          updatedAt: nowIso
        });
      } catch (err) {
        console.warn('[SATI] Google preview save failed:', err?.message || err);
        return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      }
      const authToken = createSatiAuthToken(user, authCfg.authSecret);
      return res.json({ ok: true, user, authToken });
    }

    if (!authCfg.googleEnabled) {
      return res.status(503).json({ error: 'GOOGLE_AUTH_NOT_CONFIGURED' });
    }
    const verified = await verifyGoogleIdToken(credential, authCfg.googleClientId, options);
    if (!verified.ok) {
      return res.status(401).json({ error: verified.error || 'INVALID_GOOGLE_TOKEN' });
    }
    if (!isGmailAddress(verified.email)) {
      return res.status(400).json({ error: 'GMAIL_ONLY_REQUIRED' });
    }
    const user = {
      email: verified.email,
      name: verified.name || verified.email.split('@')[0],
      picture: verified.picture || '',
      provider: 'google'
    };
    const nowIso = new Date().toISOString();
    try {
      const existing = await getAccountEntry(verified.email);
      await saveAccountEntry(verified.email, {
        ...(existing || {}),
        _auth: {
          ...(existing?._auth || {}),
          googleLinked: true,
          googleLinkedAt: existing?._auth?.googleLinkedAt || nowIso,
          provider: existing?._auth?.passwordHash ? existing._auth.provider : 'google'
        },
        updatedAt: nowIso
      });
    } catch (err) {
      console.warn('[SATI] Google auth save failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const authToken = createSatiAuthToken(user, authCfg.authSecret);
    return res.json({ ok: true, user, authToken });
  });

  app.get('/api/sati/state', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkStateRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        rateLimited: true
      });
    }
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Missing email parameter' });
    let existing = null;
    try {
      existing = await getAccountEntry(email);
    } catch (err) {
      console.warn('[SATI] State lookup failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const bearerState = resolveBearerAuthorization(req, email, resolveGoogleAuthConfig(options).authSecret);
    if (bearerState === 'mismatch') {
      return res.status(403).json({ error: 'STATE_FORBIDDEN' });
    }
    if (bearerState !== 'match' && existing && existing._syncTokenHash) {
      const reqHash = hashSyncToken(req.headers?.['x-sati-sync-token']);
      if (!syncTokenHashesMatch(existing._syncTokenHash, reqHash)) {
        return res.status(403).json({ error: 'STATE_FORBIDDEN' });
      }
    }
    const stripped = existing ? stripInternalStateFields(existing) : null;
    const hasData = Boolean(stripped && Object.keys(stripped).some((k) => k !== 'updatedAt'));
    return res.json({ record: hasData ? stripped : null, ephemeralStorage: IS_VERCEL && !supabaseCfg.enabled });
  });

  app.post('/api/sati/state', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkStateRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        rateLimited: true
      });
    }
    const { email, record } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    if (!cleanEmail || !record || typeof record !== 'object' || Array.isArray(record)) {
      return res.status(400).json({ error: 'Missing email or state record' });
    }
    const cleanRecord = sanitizeStateRecordForStorage(record);
    if (Buffer.byteLength(JSON.stringify(cleanRecord), 'utf8') > MAX_STATE_RECORD_BYTES) {
      return res.status(413).json({ error: 'STATE_TOO_LARGE' });
    }
    let existing = null;
    try {
      existing = await getAccountEntry(cleanEmail);
    } catch (err) {
      console.warn('[SATI] State save lookup failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    const bearerState = resolveBearerAuthorization(req, cleanEmail, resolveGoogleAuthConfig(options).authSecret);
    if (bearerState === 'mismatch') {
      return res.status(403).json({ error: 'STATE_FORBIDDEN' });
    }
    const reqHash = hashSyncToken(req.headers?.['x-sati-sync-token']);
    if (bearerState !== 'match' && existing && existing._syncTokenHash && !syncTokenHashesMatch(existing._syncTokenHash, reqHash)) {
      return res.status(403).json({ error: 'STATE_FORBIDDEN' });
    }
    const nextTokenHash = existing?._syncTokenHash || reqHash || '';
    const savedEntry = {
      ...cleanRecord,
      ...(existing?._auth ? { _auth: existing._auth } : {}),
      ...(nextTokenHash ? { _syncTokenHash: nextTokenHash } : {}),
      updatedAt: new Date().toISOString()
    };
    try {
      await saveAccountEntry(cleanEmail, savedEntry);
    } catch (err) {
      console.warn('[SATI] State save failed:', err?.message || err);
      return res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
    }
    return res.json({ ok: true });
  });

  app.post('/api/sati/read', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkReadRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        fallback: true,
        rateLimited: true,
        reason: 'RATE_LIMITED'
      });
    }
    try {
      let readBody = req.body;
      if (isMonetizationEnabled(options) && readBody && typeof readBody === 'object') {
        const cleanEmail = String(readBody.userProfile?.email || '').trim().toLowerCase();
        let dbRec = null;
        if (cleanEmail) {
          try {
            dbRec = await getAccountEntry(cleanEmail);
          } catch (err) {
            console.warn('[SATI] Read tier lookup failed:', err?.message || err);
          }
        }
        readBody = { ...readBody, readingTier: resolveReadingTier(dbRec?.billing, { enabled: true }) };
      }
      const result = await handleSatiReadRequest(readBody, options);
      return res.json(result);
    } catch (err) {
      return res.json({
        fallback: true,
        reason: err.message || 'API_ERROR'
      });
    }
  });

  app.post('/api/sati/read/stream', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkReadRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        fallback: true,
        rateLimited: true,
        reason: 'RATE_LIMITED',
        error: 'RATE_LIMITED'
      });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.json({
        fallback: true,
        reason: 'NO_SERVER_API_KEY'
      });
    }

    let promptBundle;
    let streamBody = req.body;
    if (isMonetizationEnabled(options) && streamBody && typeof streamBody === 'object') {
      const cleanEmail = String(streamBody.userProfile?.email || '').trim().toLowerCase();
      let dbRec = null;
      if (cleanEmail) {
        try {
          dbRec = await getAccountEntry(cleanEmail);
        } catch (err) {
          console.warn('[SATI] Stream tier lookup failed:', err?.message || err);
        }
      }
      streamBody = { ...streamBody, readingTier: resolveReadingTier(dbRec?.billing, { enabled: true }) };
    }
    try {
      promptBundle = buildSatiPromptBundle(streamBody);
    } catch (err) {
      return res.json({
        fallback: true,
        reason: err?.message || 'PROMPT_BUILD_ERROR'
      });
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const abortController = new AbortController();
    let clientClosed = false;
    const handleDisconnect = () => {
      if (res.writableEnded || res.writableFinished) return;
      clientClosed = true;
      if (!abortController.signal.aborted) {
        abortController.abort();
      }
    };
    const handleReqClose = () => {
      if (!req.complete) handleDisconnect();
    };
    res.on('close', handleDisconnect);
    req.on('aborted', handleDisconnect);
    req.on('close', handleReqClose);

    const { lang, systemInstruction, userContext } = promptBundle;
    const candidateModels = getCandidateGeminiModels(streamBody);
    const streamPrimaryRouting = resolveThinkingConfigForRequest(streamBody, candidateModels[0] || PRIMARY_GEMINI_MODEL);
    const hasCustomClientFactory = typeof options?.createAiClient === 'function';
    const sharedMockAi = hasCustomClientFactory ? createGeminiClient(apiKey, options, resolveClientTimeoutMs(streamPrimaryRouting)) : null;
    const requestDeadline = Date.now() + MAX_TOTAL_READ_MS;

    let streamedToClient = false;
    let completed = false;
    let lastErr = null;
    const keepaliveTimer = setInterval(() => {
      if (clientClosed || abortController.signal.aborted || res.writableEnded) return;
      try {
        res.write(': ping\n\n');
        if (typeof res.flush === 'function') res.flush();
      } catch {
        // Ignore transient write errors on closed sockets
      }
    }, 8000);
    if (typeof keepaliveTimer.unref === 'function') {
      keepaliveTimer.unref();
    }

    try {
      for (const model of candidateModels) {
        if (clientClosed || abortController.signal.aborted || res.writableEnded) break;
        const remainingMs = requestDeadline - Date.now();
        if (remainingMs < 4000) break;

        const routing = resolveThinkingConfigForRequest(req.body, model);
        const ai = hasCustomClientFactory
          ? sharedMockAi
          : createGeminiClient(apiKey, options, Math.min(resolveClientTimeoutMs(routing), remainingMs));
        const config = {
          ...buildModelGenerateConfig(model, systemInstruction, routing),
          abortSignal: abortController.signal
        };
        let modelRawOutput = '';
        let metaSentForModel = false;

        try {
          if (streamedToClient) {
            const recoveryResponse = await ai.models.generateContent({
              model,
              contents: userContext,
              config
            });
            const recoveredReply = sanitizeSatiText((recoveryResponse?.text || '').trim(), lang);
            if (recoveredReply) {
              writeSseEvent(res, 'meta', { model, thinkingLevel: routing.thinkingLevel });
              writeSseEvent(res, 'done', {
                ok: true,
                model,
                thinkingLevel: routing.thinkingLevel,
                reply: recoveredReply,
                fallback: false
              });
              completed = true;
              break;
            }
            lastErr = new Error('EMPTY_MODEL_OUTPUT');
            continue;
          }

          const stream = await ai.models.generateContentStream({
            model,
            contents: userContext,
            config
          });

          let pendingStreamBuf = '';

          for await (const chunk of stream) {
            if (clientClosed || abortController.signal.aborted || res.writableEnded) break;
            const rawChunkText = typeof chunk?.text === 'string' ? chunk.text : '';
            if (!rawChunkText) continue;

            modelRawOutput += rawChunkText;
            const flushed = flushSafeStreamBuffer(pendingStreamBuf + rawChunkText, false);
            pendingStreamBuf = flushed.rest;
            if (!flushed.emit) continue;

            if (!metaSentForModel) {
              writeSseEvent(res, 'meta', { model, thinkingLevel: routing.thinkingLevel });
              metaSentForModel = true;
            }
            writeSseEvent(res, 'chunk', { text: flushed.emit });
            streamedToClient = true;
          }

          if (pendingStreamBuf && !clientClosed && !abortController.signal.aborted && !res.writableEnded) {
            const safeTail = flushSafeStreamBuffer(pendingStreamBuf, true).emit;
            if (safeTail) {
              if (!metaSentForModel) {
                writeSseEvent(res, 'meta', { model, thinkingLevel: routing.thinkingLevel });
                metaSentForModel = true;
              }
              writeSseEvent(res, 'chunk', { text: safeTail });
              streamedToClient = true;
            }
          }

          if (clientClosed || abortController.signal.aborted || res.writableEnded) {
            break;
          }

          const sanitizedReply = sanitizeSatiText(modelRawOutput, lang);
          if (sanitizedReply) {
            if (!metaSentForModel) {
              writeSseEvent(res, 'meta', { model, thinkingLevel: routing.thinkingLevel });
            }
            writeSseEvent(res, 'done', {
              ok: true,
              model,
              thinkingLevel: routing.thinkingLevel,
              reply: sanitizedReply,
              fallback: false
            });
            completed = true;
            break;
          }

          lastErr = new Error('EMPTY_MODEL_OUTPUT');
        } catch (err) {
          if (clientClosed || abortController.signal.aborted) {
            break;
          }
          lastErr = err;
          const msg = String(err?.message || err || '');
          if (COOLDOWN_ERROR_RE.test(msg)) {
            markModelQuotaCooldown(model, msg);
          }
        }
      }

      if (!completed && !clientClosed && !abortController.signal.aborted && !res.writableEnded) {
        writeSseEvent(res, 'fallback', {
          ok: false,
          fallback: true,
          reason: lastErr?.message || 'EMPTY_MODEL_OUTPUT'
        });
      }
    } finally {
      clearInterval(keepaliveTimer);
      res.off('close', handleDisconnect);
      req.off('aborted', handleDisconnect);
      req.off('close', handleReqClose);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.get('/api/sati/feedback', async (req, res) => {
    const items = await getFeedbackEntries();
    const count = items.length;
    const avgRating = count > 0
      ? Number((items.reduce((sum, item) => sum + (Number(item.rating) || 5), 0) / count).toFixed(1))
      : 0;
    const { adminKey } = resolveFeedbackEmailConfig();
    const providedKey = String(req.query?.key || req.headers?.['x-admin-key'] || '').trim();
    if (adminKey && providedKey === adminKey) {
      return res.json({ ok: true, count, avgRating, items });
    }
    return res.json({ ok: true, count, avgRating, private: true });
  });

  app.post('/api/sati/feedback', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkFeedbackRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        rateLimited: true
      });
    }
    const { nickname, rating, tags, comment, lang } = req.body || {};
    const cleanComment = String(comment || '').trim().slice(0, 1000);
    const cleanTags = Array.isArray(tags) ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6) : [];
    const hasRating = rating !== undefined && rating !== null && !Number.isNaN(Number(rating));
    if (!cleanComment && cleanTags.length === 0 && !hasRating) {
      return res.status(400).json({ error: 'Missing feedback rating, tags, or comment' });
    }
    const numRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const entry = {
      id: `fb_${Date.now()}`,
      nickname: String(nickname || 'ผู้ทดสอบ').trim().slice(0, 60) || 'ผู้ทดสอบ',
      rating: numRating,
      tags: cleanTags,
      comment: cleanComment,
      lang: String(lang || 'th').slice(0, 8),
      createdAt: new Date().toISOString()
    };
    const count = await appendFeedbackEntry(entry);
    const emailResult = await sendFeedbackNotificationEmail(entry);
    return res.json({
      ok: true,
      entry,
      count,
      emailSent: Boolean(emailResult.sent),
      ...(emailResult.sent ? {} : { emailReason: emailResult.reason })
    });
  });

  app.post('/api/sati/event', async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rl = checkEventRateLimit(clientIp);
    if (!rl.allowed) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        rateLimited: true
      });
    }

    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const eventName = typeof body.event === 'string' ? body.event.trim() : '';
    if (!ALLOWED_GROWTH_EVENT_SET.has(eventName)) {
      return res.status(400).json({ error: 'INVALID_EVENT' });
    }

    const cleanRef = sanitizeAnalyticsTag(body.ref);
    const cleanUtmSource = sanitizeAnalyticsTag(body.utmSource);
    // Validate optional UTM campaign metadata so untrusted values are never retained
    sanitizeAnalyticsTag(body.utmMedium);
    sanitizeAnalyticsTag(body.utmCampaign);
    const cleanLang = sanitizeAnalyticsTag(body.lang);
    const cleanMode = sanitizeAnalyticsTag(body.mode);

    const db = await getAnalyticsRecord();
    const nowIso = new Date().toISOString();
    const dayKey = nowIso.slice(0, 10);
    const dayBucket = {
      ...(db.byDay[dayKey] || {}),
      [eventName]: (Number(db.byDay[dayKey]?.[eventName]) || 0) + 1
    };

    const nextDb = {
      totals: {
        ...db.totals,
        [eventName]: (Number(db.totals[eventName]) || 0) + 1
      },
      byDay: pruneAnalyticsByDay({
        ...db.byDay,
        [dayKey]: dayBucket
      }),
      refs: incrementTagBucket(db.refs, cleanRef),
      utmSources: incrementTagBucket(db.utmSources, cleanUtmSource),
      langs: incrementTagBucket(db.langs, cleanLang),
      modes: incrementTagBucket(db.modes, cleanMode),
      updatedAt: nowIso
    };

    await saveAnalyticsRecord(nextDb);
    return res.status(200).json({ ok: true });
  });

  app.get('/api/sati/metrics', async (_req, res) => {
    const [analyticsDb, feedbackItems] = await Promise.all([
      getAnalyticsRecord(),
      getFeedbackEntries()
    ]);
    return res.json(buildAnalyticsMetricsSummary(analyticsDb, feedbackItems));
  });

  const shouldServeStatic = options.serveStatic !== undefined ? Boolean(options.serveStatic) : !IS_VERCEL;
  if (shouldServeStatic && fs.existsSync(DIST_DIR)) {
    const indexHtmlPath = path.join(DIST_DIR, 'index.html');
    app.use(express.static(DIST_DIR, {
      setHeaders: (res, filePath) => {
        const norm = filePath.replace(/\\/g, '/');
        if (norm.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (norm.includes('/models/') || norm.includes('/images/') || norm.endsWith('/icon.svg')) {
          res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        } else if (norm.endsWith('.html') || norm.endsWith('.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      if (fs.existsSync(indexHtmlPath)) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexHtmlPath);
      }
      return next();
    });
  }

  return app;
}

// Allow running standalone via `node backend/geminiProxyServer.js`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const PORT = process.env.PORT || 8080;
  const app = createSatiExpressApp();
  app.listen(PORT, () => {
    console.log(`SATI Production Server running on port ${PORT} (static=${fs.existsSync(DIST_DIR)})`);
  });
}
