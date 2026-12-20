/**
 * SATI Monetization & Billing Feature-Flag Engine (Pure Zero-DOM ES Module)
 * Shared by client (`src/main.js`) and backend (`backend/geminiProxyServer.js`).
 * Default during beta trial: MONETIZATION_ENABLED = false (100% free access).
 */

export const DEFAULT_MONETIZATION_ENABLED = false;
export const STARTER_FREE_CREDITS = 10;
export const MONTHLY_FREE_RESET_FLOOR = 1;
export const BASE_CREDIT_PRICE_THB = 9;
export const MIN_CUSTOM_TOPUP_CREDITS = 1;
export const MAX_CUSTOM_TOPUP_CREDITS = 500;

export const CREDIT_VOLUME_TIERS = Object.freeze([
  Object.freeze({ minCredits: 1, maxCredits: 9, unitPriceTHB: 9, discountPercent: 0 }),
  Object.freeze({ minCredits: 10, maxCredits: 29, unitPriceTHB: 8, discountPercent: 11 }),
  Object.freeze({ minCredits: 30, maxCredits: 59, unitPriceTHB: 7, discountPercent: 22 }),
  Object.freeze({ minCredits: 60, maxCredits: null, unitPriceTHB: 6, discountPercent: 33 })
]);

export const CREDIT_COSTS = Object.freeze({
  instant1: 0,
  natal10Initial: 0,
  spread1: 1,
  spread3: 3,
  spread10: 10,
  expand1: 1,
  expand3: 3,
  followUp: 1
});

export const CREDIT_PACKS = Object.freeze([
  Object.freeze({ id: 'pack_mini', priceTHB: 80, credits: 10, unitPriceTHB: 8, discountPercent: 11, badge: '' }),
  Object.freeze({ id: 'pack_value', priceTHB: 210, credits: 30, unitPriceTHB: 7, discountPercent: 22, badge: 'popular' }),
  Object.freeze({ id: 'pack_deep', priceTHB: 360, credits: 60, unitPriceTHB: 6, discountPercent: 33, badge: 'best_value' })
]);

export const SUBSCRIPTION_PLANS = Object.freeze([
  Object.freeze({ id: 'sub_monthly', priceTHB: 299, monthlyEquivalentTHB: 299, durationDays: 30, savePercent: 0, badge: '' }),
  Object.freeze({ id: 'sub_quarterly', priceTHB: 799, monthlyEquivalentTHB: 266, durationDays: 90, savePercent: 11, badge: 'recommended' }),
  Object.freeze({ id: 'sub_semiannual', priceTHB: 1399, monthlyEquivalentTHB: 233, durationDays: 180, savePercent: 22, badge: 'save_22' }),
  Object.freeze({ id: 'sub_yearly', priceTHB: 2499, monthlyEquivalentTHB: 208, durationDays: 365, savePercent: 30, badge: 'best_value' })
]);

const DAY_MS = 24 * 60 * 60 * 1000;
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MAX_HISTORY_ENTRIES = 30;
const MONTH_KEY_RE = /^\d{4}-\d{2}$/;

export function getDefaultBillingAccount() {
  return {
    credits: STARTER_FREE_CREDITS,
    subscriptionPlan: null,
    subscriptionExpiresAt: null,
    lastMonthlyResetMonth: null,
    history: []
  };
}

export function normalizeBillingAccount(raw) {
  const base = getDefaultBillingAccount();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const credits = Number.isFinite(Number(raw.credits))
    ? Math.max(0, Math.floor(Number(raw.credits)))
    : STARTER_FREE_CREDITS;
  const validPlanIds = new Set(SUBSCRIPTION_PLANS.map((p) => p.id));
  const subscriptionPlan = typeof raw.subscriptionPlan === 'string' && validPlanIds.has(raw.subscriptionPlan)
    ? raw.subscriptionPlan
    : null;
  const expiresRaw = raw.subscriptionExpiresAt;
  const expiresMs = typeof expiresRaw === 'number'
    ? expiresRaw
    : (typeof expiresRaw === 'string' ? Date.parse(expiresRaw) : NaN);
  const subscriptionExpiresAt = subscriptionPlan && Number.isFinite(expiresMs)
    ? new Date(expiresMs).toISOString()
    : null;
  const rawMonth = typeof raw.lastMonthlyResetMonth === 'string' ? raw.lastMonthlyResetMonth.trim() : '';
  const lastMonthlyResetMonth = MONTH_KEY_RE.test(rawMonth) ? rawMonth : null;
  const history = Array.isArray(raw.history)
    ? raw.history.slice(0, MAX_HISTORY_ENTRIES).filter((h) => h && typeof h === 'object')
    : [];

  return {
    credits,
    subscriptionPlan: subscriptionExpiresAt ? subscriptionPlan : null,
    subscriptionExpiresAt,
    lastMonthlyResetMonth,
    history
  };
}

export function getCurrentBangkokMonthKey(now = Date.now()) {
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  const safeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const shifted = new Date(safeMs + BANGKOK_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function calculateCustomCreditPrice(rawCredits) {
  const parsed = Number.isFinite(Number(rawCredits))
    ? Math.floor(Number(rawCredits))
    : MIN_CUSTOM_TOPUP_CREDITS;
  const credits = Math.min(MAX_CUSTOM_TOPUP_CREDITS, Math.max(MIN_CUSTOM_TOPUP_CREDITS, parsed));
  let tierIdx = 0;
  for (let i = 0; i < CREDIT_VOLUME_TIERS.length; i += 1) {
    const tier = CREDIT_VOLUME_TIERS[i];
    if (credits >= tier.minCredits && (tier.maxCredits === null || credits <= tier.maxCredits)) {
      tierIdx = i;
      break;
    }
  }
  const activeTier = CREDIT_VOLUME_TIERS[tierIdx];
  const nextRaw = tierIdx + 1 < CREDIT_VOLUME_TIERS.length ? CREDIT_VOLUME_TIERS[tierIdx + 1] : null;
  const baseTotalTHB = credits * BASE_CREDIT_PRICE_THB;
  const totalTHB = credits * activeTier.unitPriceTHB;
  const savingsTHB = baseTotalTHB - totalTHB;
  return {
    credits,
    unitPriceTHB: activeTier.unitPriceTHB,
    totalTHB,
    baseTotalTHB,
    savingsTHB,
    discountPercent: activeTier.discountPercent,
    nextTier: nextRaw
      ? {
          minCredits: nextRaw.minCredits,
          unitPriceTHB: nextRaw.unitPriceTHB,
          creditsNeeded: Math.max(0, nextRaw.minCredits - credits)
        }
      : null
  };
}

export function isSubscriptionActive(billing, now = Date.now()) {
  const acct = normalizeBillingAccount(billing);
  if (!acct.subscriptionPlan || !acct.subscriptionExpiresAt) return false;
  const expMs = Date.parse(acct.subscriptionExpiresAt);
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(expMs) || !Number.isFinite(nowMs)) return false;
  return expMs > nowMs;
}

export function resolveReadingTier(billing, options = {}) {
  const enabled = Boolean(options?.enabled ?? DEFAULT_MONETIZATION_ENABLED);
  if (!enabled) return 'highest';
  const now = options?.now ?? Date.now();
  return isSubscriptionActive(billing, now) ? 'highest' : 'standard';
}

export function getSpreadCreditCost(spreadKey) {
  const key = String(spreadKey || '').trim();
  if (Object.prototype.hasOwnProperty.call(CREDIT_COSTS, key)) {
    return CREDIT_COSTS[key];
  }
  return 0;
}

export function canAffordSpread(billing, spreadKey, options = {}) {
  const enabled = Boolean(options?.enabled ?? DEFAULT_MONETIZATION_ENABLED);
  if (!enabled) {
    return { allowed: true, cost: 0, reason: 'BETA_FREE', unlimited: true };
  }
  const now = options?.now ?? Date.now();
  const cost = getSpreadCreditCost(spreadKey);
  if (cost <= 0) {
    return { allowed: true, cost: 0, reason: 'FREE_ACTION', unlimited: isSubscriptionActive(billing, now) };
  }
  if (isSubscriptionActive(billing, now)) {
    return { allowed: true, cost: 0, reason: 'SUBSCRIPTION_ACTIVE', unlimited: true };
  }
  const acct = normalizeBillingAccount(billing);
  if (acct.credits >= cost) {
    return { allowed: true, cost, reason: 'CREDITS_AVAILABLE', unlimited: false, remainingAfter: acct.credits - cost };
  }
  return {
    allowed: false,
    cost,
    reason: 'INSUFFICIENT_CREDITS',
    unlimited: false,
    currentCredits: acct.credits,
    shortfall: cost - acct.credits
  };
}

export function deductCreditsForSpread(billing, spreadKey, options = {}) {
  const enabled = Boolean(options?.enabled ?? DEFAULT_MONETIZATION_ENABLED);
  const acct = normalizeBillingAccount(billing);
  if (!enabled) return acct;
  const now = options?.now ?? Date.now();
  const check = canAffordSpread(acct, spreadKey, { enabled: true, now });
  if (!check.allowed || check.cost <= 0 || check.unlimited) return acct;

  const nextCredits = Math.max(0, acct.credits - check.cost);
  const ts = new Date(typeof now === 'number' ? now : Date.parse(now)).toISOString();
  return {
    ...acct,
    credits: nextCredits,
    history: [
      { type: 'spend', spreadKey: String(spreadKey), deltaCredits: -check.cost, balanceAfter: nextCredits, at: ts },
      ...acct.history
    ].slice(0, MAX_HISTORY_ENTRIES)
  };
}

export function applyCustomTopUp(billing, rawCredits, now = Date.now()) {
  const num = Number(rawCredits);
  if (!Number.isInteger(num) || num < MIN_CUSTOM_TOPUP_CREDITS || num > MAX_CUSTOM_TOPUP_CREDITS) {
    throw new Error(`INVALID_CREDIT_AMOUNT:${rawCredits}`);
  }
  const quote = calculateCustomCreditPrice(num);
  const acct = normalizeBillingAccount(billing);
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  const ts = new Date(nowMs).toISOString();
  const nextCredits = acct.credits + quote.credits;
  return {
    ...acct,
    credits: nextCredits,
    history: [
      {
        type: 'topup',
        packId: `custom_${quote.credits}`,
        deltaCredits: quote.credits,
        priceTHB: quote.totalTHB,
        unitPriceTHB: quote.unitPriceTHB,
        discountPercent: quote.discountPercent,
        balanceAfter: nextCredits,
        at: ts
      },
      ...acct.history
    ].slice(0, MAX_HISTORY_ENTRIES)
  };
}

export function applyTopUpPack(billing, packId, now = Date.now()) {
  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) {
    throw new Error(`UNKNOWN_CREDIT_PACK:${packId}`);
  }
  const acct = normalizeBillingAccount(billing);
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  const ts = new Date(nowMs).toISOString();
  const nextCredits = acct.credits + pack.credits;
  return {
    ...acct,
    credits: nextCredits,
    history: [
      {
        type: 'topup',
        packId: pack.id,
        deltaCredits: pack.credits,
        priceTHB: pack.priceTHB,
        unitPriceTHB: pack.unitPriceTHB,
        discountPercent: pack.discountPercent,
        balanceAfter: nextCredits,
        at: ts
      },
      ...acct.history
    ].slice(0, MAX_HISTORY_ENTRIES)
  };
}

export function applyMonthlyFreeReset(billing, now = Date.now()) {
  const acct = normalizeBillingAccount(billing);
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  const safeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const monthKey = getCurrentBangkokMonthKey(safeMs);
  if (isSubscriptionActive(acct, safeMs) || acct.credits >= MONTHLY_FREE_RESET_FLOOR || acct.lastMonthlyResetMonth === monthKey) {
    return { billing: acct, granted: 0 };
  }
  const granted = MONTHLY_FREE_RESET_FLOOR - acct.credits;
  const ts = new Date(safeMs).toISOString();
  return {
    granted,
    billing: {
      ...acct,
      credits: MONTHLY_FREE_RESET_FLOOR,
      lastMonthlyResetMonth: monthKey,
      history: [
        {
          type: 'monthly_reset',
          deltaCredits: granted,
          balanceAfter: MONTHLY_FREE_RESET_FLOOR,
          monthKey,
          at: ts
        },
        ...acct.history
      ].slice(0, MAX_HISTORY_ENTRIES)
    }
  };
}

export function applySubscriptionPlan(billing, planId, now = Date.now()) {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new Error(`UNKNOWN_SUBSCRIPTION_PLAN:${planId}`);
  }
  const acct = normalizeBillingAccount(billing);
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  const currentExpMs = acct.subscriptionExpiresAt ? Date.parse(acct.subscriptionExpiresAt) : 0;
  const baseMs = Number.isFinite(currentExpMs) && currentExpMs > nowMs ? currentExpMs : nowMs;
  const nextExpiresAt = new Date(baseMs + plan.durationDays * DAY_MS).toISOString();
  const ts = new Date(nowMs).toISOString();
  return {
    ...acct,
    subscriptionPlan: plan.id,
    subscriptionExpiresAt: nextExpiresAt,
    history: [
      { type: 'subscribe', planId: plan.id, priceTHB: plan.priceTHB, expiresAt: nextExpiresAt, at: ts },
      ...acct.history
    ].slice(0, MAX_HISTORY_ENTRIES)
  };
}
