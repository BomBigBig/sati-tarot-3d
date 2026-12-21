/**
 * Persistent Account & Deck State Storage (LocalStorage + Backend JSON Sync)
 * ผูกข้อมูลสำรับไพ่ 78 ใบ (remainingDeck), ไพ่พื้นดวง 10 ใบแรก (natalCards),
 * เหรียญ (coins), ตั๋วเหมาสำรับ (hasDeckPass) และประวัติการสนทนาเข้ากับบัญชี Gmail
 */
const STORAGE_PREFIX = 'sati_account_v1_';
const GRAPHICS_QUALITY_KEY = 'sati_graphics_quality';
const DEVICE_SYNC_TOKEN_KEY = 'sati_device_sync_token_v1';
const VALID_SYNC_TOKEN_RE = /^[a-zA-Z0-9_-]{16,128}$/;
const pendingSavesByEmail = new Map();
const localWriteStampByEmail = new Map();

function queueRemoteAccountSave(cleanEmail, record) {
  const nextStamp = (localWriteStampByEmail.get(cleanEmail) || 0) + 1;
  localWriteStampByEmail.set(cleanEmail, nextStamp);
  const body = JSON.stringify({ email: cleanEmail, record });
  const prev = pendingSavesByEmail.get(cleanEmail) || Promise.resolve();
  const nextPromise = prev
    .catch(() => {})
    .then(async () => {
      try {
        await fetch('/api/sati/state', {
          method: 'POST',
          headers: getStateSyncHeaders({ 'Content-Type': 'application/json' }),
          body,
          keepalive: body.length < 60000
        });
      } catch {
        // ignore offline error
      }
    });
  pendingSavesByEmail.set(cleanEmail, nextPromise);
  nextPromise.finally(() => {
    if (pendingSavesByEmail.get(cleanEmail) === nextPromise) {
      pendingSavesByEmail.delete(cleanEmail);
    }
  });
  return nextPromise;
}

export const SATI_STORAGE_EPOCH = '2026-12-20-launch-v1';
export const STORAGE_EPOCH_KEY = 'sati_storage_epoch';

export function ensureStorageEpochReset(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function' || typeof storage.removeItem !== 'function') {
    return false;
  }
  try {
    if (storage.getItem(STORAGE_EPOCH_KEY) === SATI_STORAGE_EPOCH) {
      return false;
    }
    const keys = [];
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (typeof k === 'string') keys.push(k);
      }
    } else {
      for (const k of Object.keys(storage)) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      if (k.startsWith('sati_') && k !== 'sati_lang' && k !== STORAGE_EPOCH_KEY) {
        storage.removeItem(k);
      }
    }
    storage.setItem(STORAGE_EPOCH_KEY, SATI_STORAGE_EPOCH);
    return true;
  } catch {
    return false;
  }
}

export function getOrCreateDeviceSyncToken() {
  try {
    const existing = globalThis.localStorage?.getItem(DEVICE_SYNC_TOKEN_KEY);
    if (existing && VALID_SYNC_TOKEN_RE.test(existing)) {
      return existing;
    }
  } catch {
    // ignore storage read error
  }

  let generated = '';
  try {
    if (globalThis.crypto?.getRandomValues) {
      const bytes = new Uint8Array(18);
      globalThis.crypto.getRandomValues(bytes);
      generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    generated = '';
  }
  if (!generated) {
    generated = `sati_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 10)}`;
  }

  try {
    globalThis.localStorage?.setItem(DEVICE_SYNC_TOKEN_KEY, generated);
  } catch {
    // ignore storage write error
  }
  return generated;
}

export function getStateSyncHeaders(extra = {}) {
  const token = getOrCreateDeviceSyncToken();
  const headers = token ? { ...extra, 'x-sati-sync-token': token } : { ...extra };
  try {
    const rawAuth = globalThis.localStorage?.getItem('sati_auth_account_v1');
    if (rawAuth) {
      const parsed = JSON.parse(rawAuth);
      const authToken = String(parsed?.authToken || '').trim();
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
    }
  } catch {
    // ignore storage read error
  }
  return headers;
}

export function normalizeGraphicsQuality(mode) {
  return mode === 'high' || mode === 'low' ? mode : 'auto';
}

export function readSavedGraphicsQuality() {
  try {
    const raw = globalThis.localStorage?.getItem(GRAPHICS_QUALITY_KEY);
    return normalizeGraphicsQuality(raw);
  } catch {
    return 'auto';
  }
}

export function persistGraphicsQuality(mode) {
  const clean = normalizeGraphicsQuality(mode);
  try {
    globalThis.localStorage?.setItem(GRAPHICS_QUALITY_KEY, clean);
  } catch {
    // ignore storage restriction
  }
  return clean;
}

export function normalizeSessionMode(mode) {
  return mode === 'quick3' ? 'quick3' : 'natal10';
}

export function buildStoragePayload(state) {
  return {
    user: state.user,
    deckNumber: state.deckNumber,
    deckResetAtIndex: typeof state.deckResetAtIndex === 'number' ? state.deckResetAtIndex : 0,
    deckCarryoverSummary: state.deckCarryoverSummary || '',
    sessionActive: Boolean(state.sessionActive),
    sessionMode: normalizeSessionMode(state.sessionMode),
    activeSessionId: String(state.activeSessionId || ''),
    remainingDeck: state.remainingDeck,
    discardPile: state.discardPile || [],
    natalCards: state.natalCards,
    savedNatalCards: state.savedNatalCards || [],
    natalCompleted: state.natalCompleted,
    activeSpread: state.activeSpread,
    activeSpreadTopic: state.activeSpreadTopic || '',
    activeSpreadPreset: state.activeSpreadPreset || 'past_present_future',
    activeSpreadMode: String(state.activeSpreadMode || ''),
    userContextFacts: Array.isArray(state.userContextFacts) ? state.userContextFacts : [],
    calibrationFeedback: Array.isArray(state.calibrationFeedback) ? state.calibrationFeedback : [],
    earlierContextDigest: state.earlierContextDigest || '',
    chatHistory: state.chatHistory,
    sessionArchives: state.sessionArchives || [],
    lastTopic: state.lastTopic,
    allowReversedCards: state.allowReversedCards !== false,
    graphicsQuality: normalizeGraphicsQuality(state.graphicsQuality),
    ...(state.billing && typeof state.billing === 'object' ? { billing: state.billing } : {}),
    ...(state.authAccount && typeof state.authAccount === 'object'
      ? {
          authAccount: {
            email: String(state.authAccount.email || '').trim().toLowerCase(),
            name: String(state.authAccount.name || '').trim(),
            picture: String(state.authAccount.picture || '').trim(),
            provider: String(state.authAccount.provider || '').trim()
          }
        }
      : {})
  };
}

export function shouldResumeSavedSession(rec) {
  if (!rec || !rec.sessionActive) return false;
  if (rec.sessionMode === 'quick3') return false;
  if (!rec.natalCompleted) return false;
  return true;
}

export function archiveQuick3SessionIfNeeded(rec) {
  if (!rec) return { record: rec, archived: false };
  const isQuick3OrIncomplete = rec.sessionActive && (rec.sessionMode === 'quick3' || !rec.natalCompleted);
  if (!isQuick3OrIncomplete) return { record: rec, archived: false };

  const prevArchives = Array.isArray(rec.sessionArchives) ? [...rec.sessionArchives] : [];
  const hasChat = Array.isArray(rec.chatHistory) && rec.chatHistory.length > 0;
  let archived = false;

  if (hasChat) {
    const archiveId = String(rec.activeSessionId || '').trim() || `sess_q3_${Date.now().toString(36)}`;
    if (!prevArchives.some((a) => a && a.id === archiveId)) {
      const usedCount =
        (Array.isArray(rec.discardPile) ? rec.discardPile.length : 0) +
        (Array.isArray(rec.activeSpread) ? rec.activeSpread.length : 0);
      prevArchives.unshift({
        id: archiveId,
        mode: 'quick3',
        endedAt: rec.updatedAt || new Date().toISOString(),
        user: { ...(rec.user || {}) },
        natalCards: [],
        chatHistory: [...rec.chatHistory],
        usedCount
      });
      archived = true;
    }
  }

  return {
    archived,
    record: {
      ...rec,
      sessionActive: false,
      sessionMode: 'natal10',
      activeSessionId: '',
      natalCompleted: false,
      natalCards: [],
      activeSpread: [],
      activeSpreadTopic: '',
      activeSpreadMode: '',
      discardPile: [],
      chatHistory: [],
      userContextFacts: [],
      earlierContextDigest: '',
      deckResetAtIndex: 0,
      deckCarryoverSummary: '',
      savedNatalCards: Array.isArray(rec.savedNatalCards) ? [...rec.savedNatalCards] : [],
      sessionArchives: prevArchives
    }
  };
}

export function detectInAppBrowser(userAgent = '') {
  const ua = String(userAgent || '');
  if (!ua) return '';
  if (/Line\//i.test(ua)) return 'line';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return 'facebook';
  return '';
}

function hasUsableRecord(rec) {
  const hasCompleteNatal = Boolean(
    rec?.user
    && String(rec.user.nickname || '').trim()
    && Number.isFinite(Number(rec.user.day)) && Number(rec.user.day) >= 1
    && Number.isFinite(Number(rec.user.month)) && Number(rec.user.month) >= 1
    && Number.isFinite(Number(rec.user.year)) && Number(rec.user.year) >= 1
  );
  const hasBilling = Boolean(
    rec?.billing
    && (Number(rec.billing.credits) > 0 || rec.billing.subscriptionExpiresAt)
  );
  return Boolean(
    rec &&
      (rec.sessionActive ||
        rec.natalCompleted ||
        hasCompleteNatal ||
        hasBilling ||
        (Array.isArray(rec.savedNatalCards) && rec.savedNatalCards.length === 10) ||
        (Array.isArray(rec.sessionArchives) && rec.sessionArchives.length > 0))
  );
}

export function readCachedAccountState(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_PREFIX + cleanEmail);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (hasUsableRecord(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function loadAccountState(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  // Ensure any optimistic save for this exact email completes before reading remote state
  const pendingSave = pendingSavesByEmail.get(cleanEmail);
  if (pendingSave) {
    try {
      await pendingSave;
    } catch {
      // ignore offline save error
    }
  }

  const stampBefore = localWriteStampByEmail.get(cleanEmail) || 0;

  // 1. Try Backend DB first (source of truth for cross-device account isolation)
  try {
    const res = await fetch(`/api/sati/state?email=${encodeURIComponent(cleanEmail)}`, {
      headers: getStateSyncHeaders()
    });
    if ((localWriteStampByEmail.get(cleanEmail) || 0) !== stampBefore) {
      return readCachedAccountState(cleanEmail);
    }
    if (res.ok) {
      const data = await res.json();
      if ((localWriteStampByEmail.get(cleanEmail) || 0) !== stampBefore) {
        return readCachedAccountState(cleanEmail);
      }
      if (hasUsableRecord(data?.record)) {
        try {
          localStorage.setItem(STORAGE_PREFIX + cleanEmail, JSON.stringify(data.record));
        } catch {
          // ignore quota error
        }
        return data.record;
      }
      if (data && data.record === null && !data.ephemeralStorage) {
        try {
          localStorage.removeItem(STORAGE_PREFIX + cleanEmail);
        } catch {
          // ignore
        }
        return null;
      }
    }
  } catch {
    // Fallback to localStorage only when offline / unreachable
  }

  // 2. Offline fallback scoped strictly to this exact email
  return readCachedAccountState(cleanEmail);
}

export async function saveAccountState(state) {
  const cleanEmail = String(state.user?.email || '').trim().toLowerCase();
  if (!cleanEmail) return;

  const record = buildStoragePayload(state);
  try {
    localStorage.setItem(STORAGE_PREFIX + cleanEmail, JSON.stringify(record));
  } catch {
    // ignore quota error
  }

  return queueRemoteAccountSave(cleanEmail, record);
}

export async function clearAccountState(email, preserveMeta = null) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return;
  const clearedRecord = preserveMeta
    ? {
        ...preserveMeta,
        sessionActive: false,
        natalCompleted: false,
        natalCards: [],
        activeSpread: [],
        activeSpreadTopic: '',
        activeSpreadMode: '',
        userContextFacts: [],
        calibrationFeedback: [],
        earlierContextDigest: '',
        discardPile: [],
        chatHistory: [],
        deckResetAtIndex: 0,
        deckCarryoverSummary: ''
      }
    : { natalCompleted: false, sessionActive: false };

  if (!preserveMeta) {
    localStorage.removeItem(STORAGE_PREFIX + cleanEmail);
  } else {
    try {
      localStorage.setItem(STORAGE_PREFIX + cleanEmail, JSON.stringify(clearedRecord));
    } catch {
      // ignore quota error
    }
  }
  return queueRemoteAccountSave(cleanEmail, clearedRecord);
}

export function getArchiveDateKey(isoStr) {
  if (!isoStr) return 'unknown';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return 'unknown';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function groupArchivesByDate(archives = []) {
  const list = Array.isArray(archives) ? archives : [];
  const groups = [];
  const byKey = new Map();
  for (const sess of list) {
    if (!sess || typeof sess !== 'object') continue;
    const dateKey = getArchiveDateKey(sess.endedAt);
    let grp = byKey.get(dateKey);
    if (!grp) {
      grp = { dateKey, sessions: [] };
      byKey.set(dateKey, grp);
      groups.push(grp);
    }
    grp.sessions.push(sess);
  }
  return groups;
}

export function deleteArchivesByDateKey(archives = [], targetDateKey) {
  const list = Array.isArray(archives) ? archives : [];
  const cleanKey = String(targetDateKey || '').trim();
  if (!cleanKey) return [...list];
  return list.filter((sess) => getArchiveDateKey(sess?.endedAt) !== cleanKey);
}

export function deleteArchiveById(archives = [], archiveId) {
  const list = Array.isArray(archives) ? archives : [];
  const targetId = String(archiveId || '').trim();
  if (!targetId) return [...list];
  return list.filter((sess) => String(sess?.id || '').trim() !== targetId);
}

export function deleteAllArchives() {
  return [];
}

export async function saveRawAccountRecord(email, record) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !record || typeof record !== 'object') return;
  try {
    globalThis.localStorage?.setItem(STORAGE_PREFIX + cleanEmail, JSON.stringify(record));
  } catch {
    // ignore storage quota error
  }
  return queueRemoteAccountSave(cleanEmail, record);
}
