/**
 * SATI (สำรับแห่งสติ) — Main Application Controller
 * เชื่อมโยงระบบเสียง Web Audio, ข้อมูลไพ่ 78 ใบ, สมองทักษา + Gemini Proxy,
 * เอนจิน 3D Low-Poly (.glb) และระบบบันทึกสถานะผูกกับ Gmail
 */
import './styles/tailwind.css';
import {
  buildFullDeck78,
  hydrateDeckCards,
  shuffleArray,
  getCardFrontDataURL,
  applyReversedOrientation
} from './data/tarot78.js';
import {
  normalizeLang,
  getLocalizedCardData,
  getLocalizedCelticPositions,
  getLocalizedFuture10Positions,
  getLocalizedCardLabelInline,
  getLocalizedCardShortName,
  formatCardOrientationBadge,
  getReversedEnergyNuance,
  normalizeSpread3Preset,
  getSpread3PresetInfo,
  inferDynamicSpread3Lens,
  listSpread3Presets
} from './data/tarot78I18n.js';
import { getTextPack, t } from './i18n/translations.js';
import {
  computeNatalProfile,
  requestSatiReading,
  buildReadingBreakdown,
  buildDeckCarryoverSummary,
  detectTopicAndIntent,
  extractUserContextFacts,
  buildNatalDrawerInsight
} from './engine/satiBrain.js';
import {
  loadAccountState,
  saveAccountState as persistAccountState,
  buildStoragePayload,
  detectInAppBrowser,
  readSavedGraphicsQuality,
  persistGraphicsQuality,
  normalizeGraphicsQuality,
  normalizeSessionMode,
  shouldResumeSavedSession,
  archiveQuick3SessionIfNeeded,
  getArchiveDateKey,
  groupArchivesByDate,
  deleteArchivesByDateKey,
  deleteArchiveById,
  deleteAllArchives,
  saveRawAccountRecord,
  getStateSyncHeaders
} from './engine/storage.js';
import { generateReadingShareCardDataURL, formatShareTimestamp } from './engine/shareCardCanvas.js';
import { createSati3DEngine, CAM_POS } from './scene/satiScene3D.js';
import { createRitualVeilController } from './scene/ritualVeilCanvas.js';

function readSavedLang() {
  try {
    return normalizeLang(window.localStorage?.getItem('sati_lang') || 'th');
  } catch {
    return 'th';
  }
}

function persistLang(lang) {
  try {
    window.localStorage?.setItem('sati_lang', lang);
  } catch {
    // ignore storage restriction
  }
}

function readSavedAllowReversed() {
  try {
    const raw = window.localStorage?.getItem('sati_allow_reversed');
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage restriction
  }
  return true;
}

function persistAllowReversed(enabled) {
  try {
    window.localStorage?.setItem('sati_allow_reversed', enabled ? '1' : '0');
  } catch {
    // ignore storage restriction
  }
}

function serializeSpreadCardMeta(c) {
  return { uid: c.uid, name: c.name, th: c.th, ...(c.reversed ? { reversed: true } : {}) };
}

const DAILY_STREAK_STORAGE_KEY = 'sati_daily_streak_v1';
const VISITED_BEFORE_STORAGE_KEY = 'sati_visited_before_v1';
const ALLOWED_GROWTH_EVENTS = new Set([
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
  'upsell_full_ledger',
  'calib_accurate',
  'calib_inaccurate',
  'support_open',
  'support_qr_save',
  'support_pledge',
  'feedback_submit',
  'privacy_open',
  'returning_visit'
]);

function sanitizeAttrTag(val) {
  return String(val || '').trim().replace(/[^a-zA-Z0-9_.:/-]/g, '').slice(0, 48);
}

function parseGrowthAttribution() {
  try {
    const search = typeof window !== 'undefined' && window.location?.search ? window.location.search : '';
    const params = new URLSearchParams(search);
    return {
      ref: sanitizeAttrTag(params.get('ref')),
      card: sanitizeAttrTag(params.get('card')),
      utmSource: sanitizeAttrTag(params.get('utm_source')),
      utmMedium: sanitizeAttrTag(params.get('utm_medium')),
      utmCampaign: sanitizeAttrTag(params.get('utm_campaign'))
    };
  } catch {
    return { ref: '', card: '', utmSource: '', utmMedium: '', utmCampaign: '' };
  }
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readDailyReadingStreak() {
  try {
    const raw = window.localStorage?.getItem(DAILY_STREAK_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    const count = Number(parsed?.count);
    const lastDate = typeof parsed?.lastDate === 'string' ? parsed.lastDate : '';
    if (!Number.isFinite(count) || count <= 0 || !lastDate) return 0;
    const now = new Date();
    const today = getLocalDateKey(now);
    const yesterday = getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    if (lastDate === today || lastDate === yesterday) {
      return Math.floor(count);
    }
    return 0;
  } catch {
    return 0;
  }
}

async function saveAccountState(targetState = state) {
  if (targetState?.isGuestInstantTry) return;
  return persistAccountState(targetState);
}

function trackGrowthEvent(event, extra = {}) {
  const cleanEvent = String(event || '').trim();
  if (!ALLOWED_GROWTH_EVENTS.has(cleanEvent)) return;
  const attr = state.growthAttribution || {};
  const payload = {
    event: cleanEvent,
    ref: attr.ref || '',
    utmSource: attr.utmSource || '',
    utmMedium: attr.utmMedium || '',
    utmCampaign: attr.utmCampaign || '',
    lang: state.lang || 'th',
    mode: state.isGuestInstantTry ? 'instant1' : (state.sessionMode || 'natal10'),
    ...extra
  };
  try {
    if (typeof fetch !== 'function') return;
    fetch('/api/sati/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {
    // non-blocking telemetry
  }
}

function recordDailyReadingStreak() {
  const now = new Date();
  const today = getLocalDateKey(now);
  const yesterday = getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  let prev = null;
  try {
    const raw = window.localStorage?.getItem(DAILY_STREAK_STORAGE_KEY);
    if (raw) prev = JSON.parse(raw);
  } catch {
    prev = null;
  }
  const prevCount = Number.isFinite(Number(prev?.count)) && Number(prev.count) > 0 ? Math.floor(Number(prev.count)) : 0;
  const lastDate = typeof prev?.lastDate === 'string' ? prev.lastDate : '';

  let count = 1;
  let hitStreak = false;
  if (lastDate === today) {
    count = prevCount || 1;
  } else if (lastDate === yesterday) {
    count = (prevCount || 0) + 1;
    hitStreak = true;
  } else {
    count = 1;
  }

  state.dailyStreakCount = count;
  try {
    window.localStorage?.setItem(DAILY_STREAK_STORAGE_KEY, JSON.stringify({ count, lastDate: today }));
  } catch {
    // ignore storage restriction
  }
  if (hitStreak) {
    trackGrowthEvent('daily_streak_hit', { streakDays: count });
  }
  return count;
}

function buildLocalInviteUrl(cardUid = '', ref = 'share', utmSource = '') {
  const cleanRef = sanitizeAttrTag(ref) || 'share';
  const cleanCard = sanitizeAttrTag(cardUid);
  const cleanUtm = sanitizeAttrTag(utmSource);
  return `https://sati-tarot-3d.onrender.com/?ref=${encodeURIComponent(cleanRef)}${cleanCard ? `&card=${encodeURIComponent(cleanCard)}` : ''}${cleanUtm ? `&utm_source=${encodeURIComponent(cleanUtm)}` : ''}`;
}

function resolveTopCardUidForShare(ctx = lastShareContext) {
  return (
    ctx?.breakdown?.primaryCards?.[0]?.card?.uid ||
    ctx?.breakdown?.primaryCards?.[0]?.uid ||
    ctx?.entry?.meta?.cards?.[0]?.uid ||
    state.activeSpread?.[0]?.uid ||
    ''
  );
}

function resolveTopCardTitleForShare(ctx = lastShareContext, lang = state.lang) {
  const card =
    ctx?.breakdown?.primaryCards?.[0]?.card ||
    ctx?.breakdown?.primaryCards?.[0] ||
    ctx?.entry?.meta?.cards?.[0] ||
    state.activeSpread?.[0] ||
    null;
  if (!card) return '';
  return getLocalizedCardShortName(card, lang) || getLocalizedCardData(card, lang)?.title || card.th || card.name || '';
}

function syncInviteRefBanner(lang = state.lang) {
  const banner = document.getElementById('invite-ref-banner');
  if (!banner) return;
  const { ref, card } = state.growthAttribution || {};
  if (!ref && !card) {
    banner.classList.add('hidden');
    banner.textContent = '';
    return;
  }
  let cardTitle = '';
  if (card) {
    const matched = buildFullDeck78().find((c) => c.uid === card);
    if (matched) {
      cardTitle = getLocalizedCardData(matched, lang).title || matched.th || matched.name || '';
    }
  }
  banner.textContent = t(lang, 'inviteRefBannerFmt', cardTitle);
  banner.classList.remove('hidden');
}

// =========================================================================
// 1. AUDIO SYNTHESIZER (Web Audio API)
// =========================================================================
const SoundFX = {
  ctx: null,
  muted: (() => {
    try {
      return typeof window !== 'undefined' && window.localStorage?.getItem('sati_sound_muted') === '1';
    } catch {
      return false;
    }
  })(),
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  playTone(freq, dur, type = 'sine', vol = 0.08) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  playShuffle() {
    if (this.muted || !this.ctx) return;
    for (let i = 0; i < 6; i++) {
      setTimeout(() => this.playTone(160 + i * 25, 0.05, 'triangle', 0.05), i * 65);
    }
  },
  playPick() {
    this.playTone(320, 0.08, 'triangle', 0.07);
    setTimeout(() => this.playTone(480, 0.12, 'sine', 0.05), 40);
  },
  playFlip() {
    this.playTone(523.25, 0.18, 'sine', 0.06);
    setTimeout(() => this.playTone(659.25, 0.25, 'sine', 0.04), 60);
  },
  playSeal() {
    this.playTone(220, 0.22, 'triangle', 0.09);
    setTimeout(() => this.playTone(330, 0.3, 'sine', 0.07), 80);
  },
  playCrystal() {
    this.playTone(587.33, 0.34, 'sine', 0.06);
    setTimeout(() => this.playTone(880, 0.38, 'sine', 0.05), 70);
    setTimeout(() => this.playTone(1174.66, 0.45, 'triangle', 0.035), 140);
  },
  playRitualBowl(durationSec = 5.0) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = Math.max(1.2, Number(durationSec) || 5.0);
      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.085, now + Math.min(0.95, dur * 0.22));
      master.gain.setValueAtTime(0.075, now + dur * 0.62);
      master.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      master.connect(this.ctx.destination);

      // Warm harmonic Tibetan singing-bowl partials (432 Hz calm tuning)
      const partials = [
        { freq: 216, gain: 0.50 },
        { freq: 217.2, gain: 0.24 },
        { freq: 324, gain: 0.22 },
        { freq: 432, gain: 0.16 },
        { freq: 648, gain: 0.07 }
      ];
      partials.forEach((p) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        g.gain.setValueAtTime(p.gain, now);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + dur + 0.08);
      });
    } catch {
      // ignore Web Audio autoplay edge cases
    }
  },
  playRitualReveal() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [
        { freq: 432, delay: 0, dur: 1.35, vol: 0.042 },
        { freq: 528, delay: 0.12, dur: 1.45, vol: 0.036 },
        { freq: 648, delay: 0.24, dur: 1.55, vol: 0.024 }
      ];
      notes.forEach((n) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        g.gain.setValueAtTime(0.0001, now + n.delay);
        g.gain.linearRampToValueAtTime(n.vol, now + n.delay + 0.16);
        g.gain.exponentialRampToValueAtTime(0.0008, now + n.delay + n.dur);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.05);
      });
    } catch {
      // ignore Web Audio edge cases
    }
  }
};

function triggerHaptic(pattern = 12) {
  if (SoundFX.muted) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported or blocked vibration
    }
  }
}

async function copyTextToClipboard(text) {
  const val = String(text || '');
  if (!val) return false;
  try {
    if (window.navigator?.clipboard?.writeText) {
      await window.navigator.clipboard.writeText(val);
      return true;
    }
  } catch {
    // fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = val;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

// =========================================================================
// 2. APPLICATION STATE
// =========================================================================
const state = {
  lang: readSavedLang(),
  allowReversedCards: readSavedAllowReversed(),
  graphicsQuality: readSavedGraphicsQuality(),
  entryStartMode: '3',
  activeSpreadPreset: 'past_present_future',
  screen: 'login',
  modelsLoaded: false,
  user: {
    email: '',
    fullname: '',
    nickname: '',
    day: null,
    month: null,
    year: null,
    birthTime: '',
    dayName: '',
    element: '',
    thaksaStrength: '',
    lifePath: 9,
    birthCard: '',
    birthCardCore: ''
  },
  dialogueTall: false,
  cameraMode: '1P',
  cameraUnlocked: false,
  deckNumber: 1,
  deckResetAtIndex: 0,
  deckCarryoverSummary: '',
  lastReadingOffline: false,
  lastReadingModel: '',
  sessionActive: false,
  sessionMode: 'natal10',
  activeSessionId: '',
  remainingDeck: [],
  discardPile: [],
  natalCards: [],
  savedNatalCards: [],
  natalCompleted: false,
  activeSpread: [],
  activeSpreadTopic: '',
  activeSpreadMode: '',
  pendingDrawTopic: '',
  pendingDrawIsExpand: false,
  sameSpreadFollowUpCount: 0,
  userContextFacts: [],
  calibrationFeedback: [],
  earlierContextDigest: '',
  pickTargetCount: 10,
  isPicking: false,
  isAnimatingShuffle: false,
  isPlayerShuffling: false,
  isThinking: false,
  isSpeaking: false,
  satiExpression: 'neutral',
  _speakTimer: null,
  chatHistory: [],
  sessionArchives: [],
  lastTopic: 'general',
  selectedPresetCategory: 'love',
  randomPromptMenuOpen: false,
  hasRolledPrompt: false,
  lastRolledIdxByCat: {},
  currentMoodKey: 'moodIdle',
  currentPickMode: 'initial',
  currentGalleryFilter: 'ALL',
  lastLiveShareEntry: null,
  lastLiveShareQuestion: '',
  pendingDrawQuestion: '',
  lastShareDataUrl: '',
  shareCardFormat: 'standard',
  dialogueCollapsed: false,
  dockCollapsed: false,
  uiHidden: false,
  handGrab: null,
  isHoveringCrystal: false,
  isGuestInstantTry: false,
  growthAttribution: parseGrowthAttribution(),
  dailyStreakCount: readDailyReadingStreak()
};

function resetSessionRuntimeState({ clearPendingDraw = true } = {}) {
  state.hasRolledPrompt = false;
  state.randomPromptMenuOpen = false;
  state.activeSpread = [];
  state.activeSpreadTopic = '';
  state.activeSpreadMode = '';
  state.sameSpreadFollowUpCount = 0;
  state.userContextFacts = [];
  state.calibrationFeedback = [];
  state.earlierContextDigest = '';
  state.lastTopic = 'general';
  state.lastReadingOffline = false;
  state.lastReadingModel = '';
  state.lastLiveShareEntry = null;
  state.lastLiveShareQuestion = '';
  if (clearPendingDraw) {
    state.pendingDrawTopic = '';
    state.pendingDrawIsExpand = false;
    state.pendingDrawQuestion = '';
  }
}

let engine3D = null;
let ritualVeil = null;
let isRitualRunning = false;
let pregamePauseTimer = 0;

function syncMuteUI() {
  const muted = Boolean(SoundFX.muted);
  try {
    window.localStorage?.setItem('sati_sound_muted', muted ? '1' : '0');
  } catch {
    // ignore storage restriction
  }
  document.getElementById('icon-sound-on')?.classList.toggle('hidden', muted);
  document.getElementById('icon-sound-off')?.classList.toggle('hidden', !muted);
  document.getElementById('pregame-icon-sound-on')?.classList.toggle('hidden', muted);
  document.getElementById('pregame-icon-sound-off')?.classList.toggle('hidden', !muted);
  const preBtn = document.getElementById('btn-pregame-mute');
  if (preBtn) preBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  const soundStatus = document.getElementById('settings-sound-status');
  if (soundStatus) {
    soundStatus.textContent = t(state.lang, muted ? 'settingsSoundOff' : 'settingsSoundOn');
  }
}

function revealGameChrome() {
  ['top-hud', 'sati-speech-wrap', 'game-footer'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden', 'sati-hud-fade-in');
    void el.offsetWidth;
    el.classList.add('sati-hud-fade-in');
  });
}

async function enterSanctuaryWithRitual({ quickResume = false, prepareTable, afterReveal } = {}) {
  if (isRitualRunning) return;
  isRitualRunning = true;
  if (pregamePauseTimer) {
    clearTimeout(pregamePauseTimer);
    pregamePauseTimer = 0;
  }

  let fadeCleanupTimer = 0;
  const fadingIds = ['pregame-lang-bar', 'screen-login', 'screen-ledger'];
  const visibleFading = fadingIds
    .map((id) => document.getElementById(id))
    .filter((el) => el && !el.classList.contains('hidden'));

  try {
    visibleFading.forEach((el) => el.classList.add('sati-screen-fade-out'));
    fadeCleanupTimer = setTimeout(() => {
      visibleFading.forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('sati-screen-fade-out');
      });
    }, 340);

    document.getElementById('top-hud')?.classList.add('hidden');
    document.getElementById('sati-speech-wrap')?.classList.add('hidden');
    document.getElementById('game-footer')?.classList.add('hidden');

    state.screen = 'ritual';
    state.cameraMode = '1P';
    engine3D?.snapCamera?.(CAM_POS.ritualStart, CAM_POS.ritualStartLook);

    if (typeof prepareTable === 'function') {
      prepareTable();
    }

    if (quickResume) {
      engine3D?.setRenderPaused?.(false);
      SoundFX.playRitualReveal();
    } else {
      SoundFX.playRitualBowl(5.0);
    }

    if (ritualVeil && typeof ritualVeil.startRitual === 'function') {
      await ritualVeil.startRitual({
        quickResume,
        onWarmup3D: () => {
          engine3D?.setRenderPaused?.(false);
        },
        onRevealStart: () => {
          engine3D?.setRenderPaused?.(false);
          if (!quickResume) SoundFX.playRitualReveal();
          engine3D?.setCameraTarget?.(CAM_POS.view1P, CAM_POS.view1PLook, quickResume ? 3.2 : 2.05);
        }
      });
    } else {
      engine3D?.setRenderPaused?.(false);
      engine3D?.setCameraTarget?.(CAM_POS.view1P, CAM_POS.view1PLook, 3.8);
    }

    state.screen = 'game';
    engine3D?.setRenderPaused?.(false);
    engine3D?.setCameraTarget?.(CAM_POS.view1P, CAM_POS.view1PLook, 3.8);
    revealGameChrome();

    if (typeof afterReveal === 'function') {
      afterReveal();
    }
  } finally {
    if (fadeCleanupTimer) clearTimeout(fadeCleanupTimer);
    visibleFading.forEach((el) => {
      el.classList.add('hidden');
      el.classList.remove('sati-screen-fade-out');
    });
    engine3D?.setRenderPaused?.(false);
    isRitualRunning = false;
  }
}
let pendingSavedRecord = null;
let lastShareContext = null;

// =========================================================================
// 3. UI & DIALOG HELPERS
// =========================================================================
function openModal(id) {
  const dlg = document.getElementById(id);
  if (dlg && !dlg.open) dlg.showModal();
}

function closeModal(id) {
  const dlg = document.getElementById(id);
  if (dlg && dlg.open) dlg.close();
}

function setupDialogLightDismissFallback() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }
}

function showToast(msg) {
  const el = document.getElementById('toast-box');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function appendHistory(roleOrSpeaker, text, explicitRole, extra = {}) {
  const isSati = explicitRole === 'sati' || roleOrSpeaker === 'sati' || ['สติ', 'Sati', '思谛'].includes(roleOrSpeaker);
  const speaker = isSati ? t(state.lang, 'satiSpeaker') : roleOrSpeaker;
  const entry = { speaker, role: isSati ? 'sati' : 'user', text, createdAt: new Date().toISOString(), ...extra };
  state.chatHistory.push(entry);
  return entry;
}

function isSatiEntry(entry) {
  return entry?.role === 'sati' || ['สติ', 'Sati', '思谛'].includes(entry?.speaker);
}

function updateStepCoachBar() {
  const el = document.getElementById('sati-step-guide');
  if (!el) return;
  if (state.isPicking) {
    if (state.currentPickMode === 'instant1') {
      el.textContent = t(state.lang, 'instantTryPickPrompt');
    } else if (state.currentPickMode === 'quick3' || state.pickTargetCount === 3) {
      el.textContent = t(state.lang, state.natalCompleted ? 'stepCoachFollowUp' : 'stepCoachPick3');
    } else {
      el.textContent = t(state.lang, state.natalCompleted ? 'stepCoachFollowUp' : 'stepCoachPick10');
    }
  } else if (state.natalCompleted && state.activeSpread.length === 0) {
    el.textContent = t(state.lang, 'stepCoachChatSavedNatal');
  } else {
    el.textContent = t(state.lang, 'stepCoachChat');
  }
}

function syncLiveCalibrationUI() {
  const lastEntry = state.lastLiveShareEntry;
  const statusEl = document.getElementById('live-calib-status');
  const reasonWrap = document.getElementById('calib-reason-wrap');
  const btnAcc = document.getElementById('btn-calib-accurate');
  const btnInacc = document.getElementById('btn-calib-inaccurate');
  const cal = lastEntry?.meta?.calibration || null;
  if (reasonWrap && !state._calibInputOpen) {
    reasonWrap.classList.add('hidden');
  }
  if (statusEl) {
    if (cal) {
      statusEl.textContent = cal.verdict === 'inaccurate'
        ? t(state.lang, 'calibSavedInaccurate')
        : t(state.lang, 'calibSavedAccurate');
      statusEl.classList.remove('hidden');
      statusEl.classList.toggle('text-[#fda4af]', cal.verdict === 'inaccurate');
      statusEl.classList.toggle('text-[#6ee7b7]', cal.verdict !== 'inaccurate');
    } else {
      statusEl.textContent = '';
      statusEl.classList.add('hidden');
    }
  }
  if (btnAcc) btnAcc.classList.toggle('border-[#6ee7b7]', cal?.verdict === 'accurate');
  if (btnInacc) btnInacc.classList.toggle('border-[#fda4af]', cal?.verdict === 'inaccurate');
  const nudgeEl = document.getElementById('post-accurate-nudge');
  if (nudgeEl) {
    const showNudge = Boolean(state._showAccurateNudge && cal?.verdict === 'accurate' && !state.isThinking && !state.isPicking);
    nudgeEl.classList.toggle('hidden', !showNudge);
  }
}

function recordCalibrationFeedback(verdict, noteText = '', targetEntry = state.lastLiveShareEntry) {
  const cleanVerdict = verdict === 'inaccurate' ? 'inaccurate' : 'accurate';
  const cleanNote = String(noteText || '').replace(/\s+/g, ' ').trim();
  const questionRef = targetEntry?.meta?.question || state.lastLiveShareQuestion || getLastAskedUserQuestion() || '';
  const cardsList = Array.isArray(targetEntry?.meta?.cards) && targetEntry.meta.cards.length > 0
    ? targetEntry.meta.cards
    : state.activeSpread;
  const cardsSummary = (cardsList || []).slice(0, 3).map((c) => c?.name || c?.uid || '').filter(Boolean).join(', ');
  const calibRecord = {
    id: `cal_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    verdict: cleanVerdict,
    note: cleanNote || (cleanVerdict === 'accurate' ? questionRef : ''),
    question: questionRef,
    topic: state.activeSpreadTopic || state.lastTopic || 'general',
    cardsSummary
  };

  const prevList = Array.isArray(state.calibrationFeedback) ? state.calibrationFeedback : [];
  state.calibrationFeedback = [...prevList, calibRecord].slice(-20);
  if (targetEntry) {
    targetEntry.meta = { ...(targetEntry.meta || {}), calibration: calibRecord };
  }
  state.userContextFacts = extractUserContextFacts(state.chatHistory, state.userContextFacts, state.calibrationFeedback);
  state._calibInputOpen = false;
  state._showAccurateNudge = cleanVerdict === 'accurate';
  trackGrowthEvent(cleanVerdict === 'inaccurate' ? 'calib_inaccurate' : 'calib_accurate', { topic: calibRecord.topic });
  document.getElementById('calib-reason-wrap')?.classList.add('hidden');
  const inputEl = document.getElementById('calib-reason-input');
  if (inputEl) inputEl.value = '';
  syncLiveCalibrationUI();
  saveAccountState(state);
  showToast(t(state.lang, cleanVerdict === 'inaccurate' ? 'calibSavedInaccurate' : 'calibSavedAccurate'));
}

function updateLiveDialogueActions() {
  const wrap = document.getElementById('dialogue-footer-actions');
  if (!wrap) return;
  const unlockBtn = document.getElementById('btn-instant-unlock-natal');
  const showUnlockNatal = Boolean(
    state.isGuestInstantTry &&
    !state.isPicking &&
    !state.isThinking &&
    state.chatHistory.some((h) => h.role === 'sati')
  );
  if (unlockBtn) {
    unlockBtn.classList.toggle('hidden', !showUnlockNatal);
  }
  const lastEntry = state.lastLiveShareEntry;
  if (!lastEntry || state.isThinking || state.isPicking) {
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  syncLiveCalibrationUI();
}

function setDialogueCollapsed(collapsed) {
  state.dialogueCollapsed = collapsed;
  document.getElementById('dialogue-content').classList.toggle('hidden', collapsed);
  document.getElementById('dialogue-preview').classList.toggle('hidden', !collapsed);
  document.getElementById('btn-toggle-dialogue').textContent = t(
    state.lang,
    collapsed ? 'btnExpandBox' : 'btnCollapseBox'
  );
}

function setDialogueTall(tall) {
  state.dialogueTall = Boolean(tall);
  const box = document.getElementById('dialogue-content');
  const btn = document.getElementById('btn-expand-dialogue');
  if (box) {
    box.classList.toggle('max-h-[58dvh]', state.dialogueTall);
    box.classList.toggle('max-h-40', !state.dialogueTall);
    box.classList.toggle('sm:max-h-60', !state.dialogueTall);
  }
  if (btn) {
    btn.setAttribute('aria-pressed', state.dialogueTall ? 'true' : 'false');
    btn.classList.toggle('btn-gold', state.dialogueTall);
    btn.classList.toggle('btn-slate', !state.dialogueTall);
    btn.textContent = t(state.lang, state.dialogueTall ? 'btnDialogueCompact' : 'btnDialogueTall');
  }
  if (state.dialogueTall && state.dialogueCollapsed) {
    setDialogueCollapsed(false);
  }
}

function inferSatiExpressionFromReading(cards, replyText = '', moodKey = '') {
  if (moodKey === 'moodGreeting' || moodKey === 'moodDeckReady') return 'happy';
  if (moodKey === 'moodShuffle' || String(moodKey).startsWith('moodLoading')) return 'neutral';

  let score = 0;
  if (Array.isArray(cards) && cards.length > 0) {
    cards.forEach((c) => {
      const n = String(c?.name || c?.th || '');
      const rev = Boolean(c?.reversed || c?.isReversed);
      if (/(The Tower|Death|The Devil|Ten of Swords|Nine of Swords|Three of Swords|Five of Pentacles|Five of Cups|Eight of Swords|Seven of Swords|Five of Swords|The Hanged Man)/.test(n)) {
        score -= rev ? 0.8 : 1.1;
      } else if (/(The Sun|The Star|The World|The Magician|The Empress|The Chariot|Wheel of Fortune|Ace of|Three of Pentacles|Six of Wands|Nine of Pentacles|Nine of Cups|Ten of Cups|Ten of Pentacles|King of|Queen of)/.test(n)) {
        score += rev ? 0.35 : 1.0;
      } else if (rev) {
        score -= 0.35;
      }
    });
  }

  const txt = String(replyText || '').toLowerCase();
  const warnMatches = txt.match(/ระวัง|เตือน|ติดขัด|ชะลอ|เหนื่อย|เสียเปรียบ|กดดัน|ยังไม่ควร|ความเสี่ยง|caution|warning|blocked/g);
  const goodMatches = txt.match(/ข่าวดี|ราบรื่น|เปิดทาง|ก้าวหน้า|สำเร็จ|มั่นคง|จังหวะดี|คลี่คลาย|สดใส|favorable|breakthrough|steady/g);
  if (warnMatches) score -= Math.min(1.0, warnMatches.length * 0.25);
  if (goodMatches) score += Math.min(1.0, goodMatches.length * 0.25);

  if (score >= 0.6) return 'happy';
  if (score <= -0.6) return 'concerned';
  return 'neutral';
}

function setSatiDialogue(text, moodKey = 'moodChat', recordHistory = true, isLoading = false, historyMeta = null) {
  state.currentMoodKey = moodKey;
  state.satiExpression = isLoading
    ? 'neutral'
    : inferSatiExpressionFromReading(historyMeta?.cards || state.activeSpread, text, moodKey);
  document.getElementById('sati-mood-tag').textContent = t(state.lang, moodKey) || moodKey;
  const offlineBadge = document.getElementById('sati-offline-badge');
  if (offlineBadge) {
    const showOffline = !isLoading && Boolean(state.lastReadingOffline) && Boolean(historyMeta) && !historyMeta?.isGreeting;
    offlineBadge.classList.toggle('hidden', !showOffline);
  }
  const box = document.getElementById('dialogue-content');
  box.textContent = text;
  document.getElementById('dialogue-preview').textContent = text.replace(/\s+/g, ' ').trim();
  box.scrollTop = isLoading && box.scrollHeight > box.clientHeight ? box.scrollHeight : 0;
  if (recordHistory) {
    const entry = appendHistory('sati', text, 'sati', historyMeta ? { meta: historyMeta } : {});
    if (historyMeta && Array.isArray(historyMeta.cards) && historyMeta.cards.length > 0) {
      state.lastLiveShareEntry = entry;
      state.lastLiveShareQuestion = historyMeta.question || '';
      state._showAccurateNudge = false;
    } else if (!historyMeta || historyMeta.isGreeting) {
      state.lastLiveShareEntry = null;
      state.lastLiveShareQuestion = '';
      state._showAccurateNudge = false;
    }
  } else if (isLoading) {
    state.lastLiveShareEntry = null;
    state._showAccurateNudge = false;
  }
  updateLiveDialogueActions();
  clearTimeout(state._speakTimer);
  if (!isLoading) {
    state.isSpeaking = true;
    const durMs = Math.min(7200, Math.max(2800, text.length * 32));
    state._speakTimer = setTimeout(() => {
      state.isSpeaking = false;
    }, durMs);
  } else {
    state.isSpeaking = false;
  }
}

function syncDonateQrPreviewState() {
  const img = document.getElementById('donate-qr-img');
  const frame = document.getElementById('donate-qr-frame');
  const placeholder = document.getElementById('donate-qr-placeholder');
  const dlBtn = document.getElementById('btn-download-donate-qr');
  if (!img) return;
  const loaded = img.complete && img.naturalWidth > 0;
  frame?.classList.toggle('hidden', !loaded);
  dlBtn?.classList.toggle('hidden', !loaded);
  placeholder?.classList.toggle('hidden', loaded);
}

function openSupportModal(source = 'hud') {
  SoundFX.playPick();
  syncDonateQrPreviewState();
  trackGrowthEvent('support_open', { source });
  openModal('modal-support');
}

function openPrivacyModal(source = 'login') {
  SoundFX.playPick();
  trackGrowthEvent('privacy_open', { source });
  openModal('modal-privacy');
}

function renderPresetCategoryTabs() {
  const bar = document.getElementById('preset-category-bar');
  if (!bar) return;
  bar.querySelectorAll('.preset-cat-btn').forEach((btn) => {
    const active = btn.dataset.cat === state.selectedPresetCategory;
    btn.classList.toggle('btn-gold', active);
    btn.classList.toggle('btn-slate', !active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function getLastAskedUserQuestion() {
  const found = [...state.chatHistory]
    .reverse()
    .find((h) => !isSatiEntry(h) && !h.isDrawAction && !h.isExpandAction && String(h.text || '').trim().length > 0);
  return found ? String(found.text).trim() : '';
}

function autoResizeChatInput(el = document.getElementById('chat-input')) {
  if (!el) return;
  el.style.height = 'auto';
  if (el.scrollHeight > 0) {
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }
}

function inferSpread3PresetForQuestion(rawQ = '', fallbackPreset = 'past_present_future') {
  return inferDynamicSpread3Lens(rawQ, fallbackPreset);
}

function syncQualityModeUI() {
  const mode = normalizeGraphicsQuality(state.graphicsQuality);
  state.graphicsQuality = mode;
  document.querySelectorAll('.quality-btn').forEach((btn) => {
    const active = btn.dataset.quality === mode;
    btn.classList.toggle('btn-gold', active);
    btn.classList.toggle('btn-slate', !active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function updateDrawQuestionGateUI() {
  const lang = state.lang;
  const typedQ = document.getElementById('chat-input')?.value.trim() || '';
  const busy = Boolean(state.isPicking || state.isThinking || state.isAnimatingShuffle || state.isPlayerShuffling);
  const canDrawWithQ = typedQ.length > 0 && !busy;

  const btn1 = document.getElementById('btn-draw-1');
  if (btn1) {
    btn1.disabled = !canDrawWithQ;
    btn1.classList.toggle('border-[#f3d266]', canDrawWithQ);
  }
  const btn3 = document.getElementById('btn-draw-3');
  if (btn3) {
    btn3.disabled = !canDrawWithQ;
    btn3.classList.toggle('border-[#f3d266]', canDrawWithQ);
  }
  const btn10 = document.getElementById('btn-draw-10-opt');
  if (btn10) {
    const canDraw10 = !busy;
    btn10.disabled = !canDraw10;
    btn10.classList.toggle('border-[#f3d266]', canDraw10);
  }

  const hintEl = document.getElementById('draw-gate-hint');
  if (hintEl) {
    hintEl.textContent = t(lang, typedQ.length > 0 ? 'drawGateReadyHint' : 'drawGateLockedHint');
    hintEl.classList.toggle('text-[#6ee7b7]', typedQ.length > 0);
    hintEl.classList.toggle('text-[#f3d266]', typedQ.length === 0);
  }

  const lastQ = getLastAskedUserQuestion();
  const expandBar = document.getElementById('expand-prev-bar');
  const expandText = document.getElementById('expand-prev-text');
  if (expandBar && expandText) {
    const showExpand = Boolean(lastQ) && !busy && (state.natalCompleted || state.activeSpread.length > 0);
    expandBar.classList.toggle('hidden', !showExpand);
    if (showExpand) {
      expandText.textContent = t(lang, 'expandPrevLabelFmt', lastQ);
    }
  }
}

const CATEGORY_KEY_MAP = {
  love: 'presetCatLove',
  work: 'presetCatWork',
  money: 'presetCatMoney',
  general: 'presetCatGeneral'
};

function getCategoryLabel(cat, lang = state.lang) {
  return t(lang, CATEGORY_KEY_MAP[cat] || 'presetCatGeneral');
}

function syncRandomPromptUI() {
  renderPresetCategoryTabs();
  const wrap = document.getElementById('random-prompt-wrap');
  const drawer = document.getElementById('preset-category-drawer');
  const toggleBtn = document.getElementById('btn-random-prompt-toggle');
  const toggleLabel = document.getElementById('random-prompt-toggle-label');
  const rerollBtn = document.getElementById('btn-reroll-prompt');
  if (!wrap) return;

  const busy = Boolean(state.isPicking || state.isThinking);
  wrap.classList.toggle('hidden', busy);
  if (busy) {
    drawer?.classList.add('hidden');
    toggleBtn?.setAttribute('aria-expanded', 'false');
    return;
  }

  drawer?.classList.toggle('hidden', !state.randomPromptMenuOpen);
  toggleBtn?.setAttribute('aria-expanded', state.randomPromptMenuOpen ? 'true' : 'false');
  toggleBtn?.classList.toggle('border-[#f3d266]', Boolean(state.randomPromptMenuOpen || state.hasRolledPrompt));

  if (toggleLabel) {
    toggleLabel.textContent = state.hasRolledPrompt
      ? t(state.lang, 'btnRandomPromptActiveFmt', getCategoryLabel(state.selectedPresetCategory, state.lang))
      : t(state.lang, 'btnRandomPromptMenu');
  }
  if (rerollBtn) {
    rerollBtn.textContent = t(state.lang, 'btnRerollPrompt');
    rerollBtn.classList.toggle('hidden', !state.hasRolledPrompt);
  }
}

function rollRandomQuestionForCategory(cat = state.selectedPresetCategory || 'love') {
  if (state.isPicking || state.isThinking) return;
  const cleanCat = CATEGORY_KEY_MAP[cat] ? cat : 'love';
  const map = t(state.lang, 'smartPromptsByTopic') || {};
  const list = Array.isArray(map[cleanCat]) && map[cleanCat].length > 0 ? map[cleanCat] : (map.general || []);
  if (list.length === 0) return;

  const prevIdx = state.lastRolledIdxByCat?.[cleanCat];
  let idx = Math.floor(Math.random() * list.length);
  if (list.length > 1 && idx === prevIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  if (!state.lastRolledIdxByCat) state.lastRolledIdxByCat = {};
  state.lastRolledIdxByCat[cleanCat] = idx;
  state.selectedPresetCategory = cleanCat;
  state.hasRolledPrompt = true;
  state.randomPromptMenuOpen = false;

  SoundFX.playPick();
  const input = document.getElementById('chat-input');
  if (input) {
    input.value = list[idx].question;
    autoResizeChatInput(input);
    input.focus();
  }
  updateDrawQuestionGateUI();
  syncRandomPromptUI();
}

function renderSmartPromptChips() {
  syncRandomPromptUI();
}

function updateHUD() {
  const lang = state.lang;
  const remCount = state.remainingDeck.length;
  // Req 2: Discard count reflects ONLY replaced/discarded cards sitting in the discard pile
  const usedCount = state.discardPile.length;

  document.getElementById('hud-deck-count').textContent = `${remCount} / 78`;
  const discardEl = document.getElementById('hud-discard-count');
  if (discardEl) discardEl.textContent = t(lang, 'hudDiscardLabel', usedCount);

  const chatSubmitBtn = document.getElementById('btn-chat-submit');
  if (chatSubmitBtn) {
    chatSubmitBtn.textContent = t(lang, 'btnChatSubmit');
  }

  const camBtn = document.getElementById('btn-camera-toggle');
  camBtn.disabled = !state.cameraUnlocked;
  document.getElementById('hud-cam-label').textContent = t(
    lang,
    state.cameraMode === '1P' ? 'cam1P' : 'cam2P'
  );

  document.getElementById('btn-natal-drawer').classList.toggle('hidden', !state.natalCompleted);
  const streakEl = document.getElementById('daily-streak-badge');
  if (streakEl) {
    const streakCount = Number(state.dailyStreakCount) || 0;
    streakEl.classList.toggle('hidden', streakCount <= 0);
    streakEl.textContent = streakCount > 0 ? t(lang, 'dailyStreakFmt', streakCount) : '';
  }
  const show10Opt = true;
  document.getElementById('btn-draw-10-opt').classList.toggle('hidden', !show10Opt);
  const drawRow = document.getElementById('draw-actions-row');
  if (drawRow) {
    drawRow.classList.toggle('grid-cols-3', show10Opt);
    drawRow.classList.toggle('grid-cols-2', !show10Opt);
  }

  // Req 12: Deck Reset button shown and enabled ONLY when 0-9 unused cards remain
  const canResetDeck = remCount <= 9 && !state.isPlayerShuffling && !state.isAnimatingShuffle;
  const reshuffleBtn = document.getElementById('btn-reshuffle');
  if (reshuffleBtn) {
    reshuffleBtn.classList.toggle('hidden', remCount > 9);
    reshuffleBtn.disabled = !canResetDeck;
    reshuffleBtn.textContent = t(lang, 'btnResetDeck9', remCount);
    reshuffleBtn.classList.toggle('btn-gold', canResetDeck);
    reshuffleBtn.classList.toggle('btn-slate', !canResetDeck);
  }

  // Req 11: Self-shuffle remaining unopened cards (dock rim button shown during chat phase)
  const canSelfShuffle = remCount > 1 && !state.isPlayerShuffling && !state.isAnimatingShuffle;
  const pickSelfBtn = document.getElementById('btn-self-shuffle');
  if (pickSelfBtn) pickSelfBtn.disabled = !canSelfShuffle;
  const chatSelfBtn = document.getElementById('btn-self-shuffle-chat');
  if (chatSelfBtn) {
    const hideChatSelf = state.isPicking || (state.sessionMode === 'natal10' && !state.natalCompleted) || remCount <= 1;
    chatSelfBtn.classList.toggle('hidden', hideChatSelf);
    chatSelfBtn.disabled = !canSelfShuffle;
  }

  const soundStatus = document.getElementById('settings-sound-status');
  if (soundStatus) {
    soundStatus.textContent = t(lang, SoundFX.muted ? 'settingsSoundOff' : 'settingsSoundOn');
  }

  engine3D?.syncDiscardPile3D?.(state.discardPile);
  updateStepCoachBar();
  updateLiveDialogueActions();
  updateDrawQuestionGateUI();
}

function updateActiveStrip() {
  // Req 8: Remove bottom #1/#2 card strip — users inspect face-up cards directly on the 3D table
  const strip = document.getElementById('active-cards-strip');
  if (strip) {
    strip.classList.add('hidden');
    strip.innerHTML = '';
  }
}

function startLoadingStageCycle(moodKey = 'moodLoadingThink') {
  const stages = t(state.lang, 'loadingStages');
  if (!Array.isArray(stages) || stages.length === 0 || typeof setInterval !== 'function') {
    return () => {};
  }
  let stageIdx = 0;
  let cleared = false;
  const timerId = setInterval(() => {
    if (cleared || !state.isThinking) {
      clearInterval(timerId);
      return;
    }
    const line = stages[stageIdx % stages.length];
    stageIdx += 1;
    if (line) {
      setSatiDialogue(line, moodKey, false, true);
    }
  }, 4500);
  return () => {
    cleared = true;
    clearInterval(timerId);
  };
}

function createSatiStreamHandler(moodKey) {
  let pendingText = '';
  let rafId = null;
  let stopped = false;
  const stopStageCycle = startLoadingStageCycle(moodKey);
  const flush = () => {
    rafId = null;
    if (stopped || !pendingText) return;
    const box = document.getElementById('dialogue-content');
    if (box) {
      box.textContent = pendingText;
      if (box.scrollHeight > box.clientHeight) {
        box.scrollTop = box.scrollHeight;
      }
    }
    const preview = document.getElementById('dialogue-preview');
    if (preview) {
      preview.textContent = pendingText.replace(/\s+/g, ' ').trim();
    }
  };
  const scheduleRaf = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
    ? window.requestAnimationFrame.bind(window)
    : (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null);
  const cancelRaf = typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function'
    ? window.cancelAnimationFrame.bind(window)
    : (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : null);

  return {
    onChunk(accumulatedText) {
      if (stopped || !accumulatedText) return;
      stopStageCycle();
      state.isSpeaking = true;
      pendingText = accumulatedText;
      if (rafId === null) {
        if (scheduleRaf) {
          rafId = scheduleRaf(flush);
        } else {
          flush();
        }
      }
    },
    stop() {
      stopped = true;
      stopStageCycle();
      if (rafId !== null && cancelRaf) {
        cancelRaf(rafId);
        rafId = null;
      }
    }
  };
}

function getSpreadSlotTitle(slotIdx, totalSlots, lang) {
  if (totalSlots === 10) {
    const pos = (state.currentPickMode === 'future10' || state.activeSpreadMode === 'future10')
      ? getLocalizedFuture10Positions(lang)
      : getLocalizedCelticPositions(lang);
    return pos[slotIdx] || '';
  }
  if (totalSlots === 3) {
    const positions = getSpread3PresetInfo(state.activeSpreadPreset, lang).positions;
    return positions[slotIdx] || '';
  }
  if (totalSlots === 1) {
    return t(lang, 'spreadPos1');
  }
  return '';
}

function renderSpreadPresetSelector(containerId, currentPresetId, lang, onSelect) {
  const host = document.getElementById(containerId);
  if (!host) return;
  const activeId = normalizeSpread3Preset(currentPresetId);
  host.innerHTML = '';
  listSpread3Presets(lang).forEach((preset) => {
    const selected = preset.id === activeId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.presetId = preset.id;
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    btn.className = `${selected ? 'btn-gold' : 'btn-slate'} chamfer-sm p-2 text-left cursor-pointer border ${selected ? 'border-[#f3d266]' : 'border-[#d4af37]/30'} transition`;
    const titleEl = document.createElement('div');
    titleEl.className = `text-[11.5px] font-bold leading-snug ${selected ? 'text-[#0b0d19]' : 'text-[#f3d266]'}`;
    titleEl.textContent = preset.title;
    const descEl = document.createElement('div');
    descEl.className = `text-[10px] leading-snug mt-0.5 ${selected ? 'text-[#0b0d19]/85' : 'text-[#c5c7d4]'}`;
    descEl.textContent = preset.desc;
    btn.append(titleEl, descEl);
    btn.addEventListener('click', () => onSelect(preset.id));
    host.appendChild(btn);
  });
}

function syncEntryModeUI() {
  const isQuick3 = state.entryStartMode === '3';
  const btn3 = document.getElementById('btn-entry-mode-3');
  const btn10 = document.getElementById('btn-entry-mode-10');
  const box3 = document.getElementById('ledger-spread3-box');
  if (btn3) {
    btn3.setAttribute('aria-pressed', isQuick3 ? 'true' : 'false');
    btn3.classList.toggle('btn-gold', isQuick3);
    btn3.classList.toggle('btn-slate', !isQuick3);
    btn3.classList.toggle('border-[#f3d266]', isQuick3);
    btn3.classList.toggle('border-[#d4af37]/35', !isQuick3);
    const sub3 = btn3.querySelector('[data-i18n="ledgerMode3Sub"]');
    const tit3 = btn3.querySelector('[data-i18n="ledgerMode3Title"]');
    if (tit3) { tit3.classList.toggle('text-[#0b0d19]', isQuick3); tit3.classList.toggle('text-[#f3d266]', !isQuick3); }
    if (sub3) { sub3.classList.toggle('text-[#0b0d19]/85', isQuick3); sub3.classList.toggle('text-[#c5c7d4]', !isQuick3); }
  }
  if (btn10) {
    btn10.setAttribute('aria-pressed', !isQuick3 ? 'true' : 'false');
    btn10.classList.toggle('btn-gold', !isQuick3);
    btn10.classList.toggle('btn-slate', isQuick3);
    btn10.classList.toggle('border-[#f3d266]', !isQuick3);
    btn10.classList.toggle('border-[#d4af37]/35', isQuick3);
    const sub10 = btn10.querySelector('[data-i18n="ledgerMode10Sub"]');
    const tit10 = btn10.querySelector('[data-i18n="ledgerMode10Title"]');
    if (tit10) { tit10.classList.toggle('text-[#0b0d19]', !isQuick3); tit10.classList.toggle('text-[#f3d266]', isQuick3); }
    if (sub10) { sub10.classList.toggle('text-[#0b0d19]/85', !isQuick3); sub10.classList.toggle('text-[#c5c7d4]', isQuick3); }
  }
  if (box3) box3.classList.toggle('hidden', !isQuick3);
  renderSpreadPresetSelector('ledger-spread3-options', state.activeSpreadPreset, state.lang, (id) => {
    SoundFX.playPick();
    state.activeSpreadPreset = normalizeSpread3Preset(id);
    syncEntryModeUI();
  });
}

const spreadLabelNodes = [];

function renderSpread3DLabels(items = []) {
  const host = document.getElementById('spread-3d-labels');
  if (!host) return;
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0 || state.screen !== 'game') {
    for (let i = 0; i < spreadLabelNodes.length; i++) {
      spreadLabelNodes[i].classList.add('hidden');
    }
    return;
  }

  const adjustedXPct = list.map((item) => Number(item?.xPct ?? 50));
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 520;
  if (isNarrow) {
    const visibleIndices = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i]?.visible) visibleIndices.push(i);
    }
    if (visibleIndices.length === 3) {
      visibleIndices.sort((a, b) => adjustedXPct[a] - adjustedXPct[b]);
      const minGap = 31;
      const leftIdx = visibleIndices[0];
      const midIdx = visibleIndices[1];
      const rightIdx = visibleIndices[2];
      const mean = (adjustedXPct[leftIdx] + adjustedXPct[midIdx] + adjustedXPct[rightIdx]) / 3;
      const center = Math.max(47, Math.min(53, mean));
      if (
        adjustedXPct[midIdx] - adjustedXPct[leftIdx] < minGap ||
        adjustedXPct[rightIdx] - adjustedXPct[midIdx] < minGap
      ) {
        adjustedXPct[leftIdx] = Math.max(16, Math.min(84, center - minGap));
        adjustedXPct[midIdx] = Math.max(16, Math.min(84, center));
        adjustedXPct[rightIdx] = Math.max(16, Math.min(84, center + minGap));
      }
    }
  }

  const lang = state.lang;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    let el = spreadLabelNodes[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'hidden -translate-x-1/2 pointer-events-none absolute px-2.5 py-0.5 bg-[#331a2b]/88 border border-[#e8c680]/55 backdrop-blur-sm text-[10px] sm:text-[11px] leading-tight text-[#fbf4e9] rounded-full shadow-lg whitespace-nowrap flex items-center gap-1';
      host.appendChild(el);
      spreadLabelNodes[i] = el;
    }
    if (!item?.visible) {
      el.classList.add('hidden');
      continue;
    }
    const posTitle = getSpreadSlotTitle(item.slotIdx, item.totalSlots, lang);
    const revMark = item.reversed ? (lang === 'en' ? ' [Rev]' : lang === 'zh' ? ' [逆位]' : ' [กลับหัว]') : '';
    el.textContent = posTitle ? `#${item.slotIdx + 1} · ${posTitle}${revMark}` : `#${item.slotIdx + 1}${revMark}`;
    el.style.left = `${adjustedXPct[i].toFixed(2)}%`;
    el.style.top = `${item.yPct}%`;
    el.classList.toggle('border-[#fb7185]/70', Boolean(item.reversed));
    el.classList.toggle('text-[#fecdd3]', Boolean(item.reversed));
    el.classList.remove('hidden');
  }
  for (let i = list.length; i < spreadLabelNodes.length; i++) {
    spreadLabelNodes[i].classList.add('hidden');
  }
}

function syncReversedToggleUI() {
  const statusEl = document.getElementById('settings-reversed-status');
  const btnEl = document.getElementById('btn-toggle-reversed');
  const enabled = state.allowReversedCards !== false;
  if (statusEl) {
    statusEl.textContent = t(state.lang, enabled ? 'settingsReversedOn' : 'settingsReversedOff');
  }
  if (btnEl) {
    btnEl.textContent = t(state.lang, enabled ? 'btnToggleReversedOn' : 'btnToggleReversedOff');
    btnEl.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btnEl.classList.toggle('btn-gold', enabled);
    btnEl.classList.toggle('btn-slate', !enabled);
  }
}

function initInAppBrowserBanner() {
  const banner = document.getElementById('inapp-browser-banner');
  if (!banner) return;
  const app = detectInAppBrowser(window.navigator?.userAgent || '');
  let dismissed = false;
  try {
    dismissed = window.localStorage?.getItem('sati_inapp_banner_dismissed') === '1';
  } catch {
    dismissed = false;
  }
  banner.classList.toggle('hidden', !app || dismissed);

  document.getElementById('btn-copy-app-link')?.addEventListener('click', async () => {
    const copied = await copyTextToClipboard(window.location.href);
    if (copied) showToast(t(state.lang, 'inAppBannerCopied'));
  });

  document.getElementById('btn-dismiss-inapp-banner')?.addEventListener('click', () => {
    banner.classList.add('hidden');
    try {
      window.localStorage?.setItem('sati_inapp_banner_dismissed', '1');
    } catch {
      // ignore storage restriction
    }
  });
}

function openCardModal(card, posLabel) {
  const lang = state.lang;
  const localized = getLocalizedCardData(card, lang);
  const badge = formatCardOrientationBadge(card, lang);
  const reversedNuance = card?.reversed ? getReversedEnergyNuance(card, lang) : '';
  document.getElementById('modal-card-pos').textContent = badge ? `${posLabel} · ${badge}` : posLabel;
  document.getElementById('modal-card-name').textContent = badge ? `${localized.title} ${badge}` : localized.title;
  document.getElementById('modal-card-th').textContent = localized.subtitle !== localized.title ? localized.subtitle : localized.suitLabel;
  const baseNote = t(lang, 'cardModalMeaning', localized);
  document.getElementById('modal-card-note').textContent = reversedNuance ? `${baseNote}\n\n${badge}: ${reversedNuance}` : baseNote;

  const dataUrl = getCardFrontDataURL(card);
  const artBox = document.getElementById('modal-card-art');
  artBox.innerHTML = '';
  const img = document.createElement('img');
  img.src = dataUrl;
  img.alt = localized.title;
  img.className = card?.reversed ? 'w-full h-full object-contain rotate-180' : 'w-full h-full object-contain';
  artBox.appendChild(img);

  openModal('modal-card');
}

function updatePickInstruction() {
  const label = state.currentPickMode === 'instant1'
    ? t(state.lang, 'instantTryPickPrompt')
    : state.currentPickMode === 'quick3'
      ? t(state.lang, 'pickQuick3Prompt')
      : state.currentPickMode === 'future10'
        ? t(state.lang, 'pickFuture10Prompt')
        : state.currentPickMode === 'followup'
          ? t(state.lang, 'pickFollowUpPrompt', state.pickTargetCount)
          : t(state.lang, 'pickInitialPrompt');
  document.getElementById('pick-instruction').textContent = t(
    state.lang,
    'pickInstructionFmt',
    label,
    state.activeSpread.length,
    state.pickTargetCount
  );
}

function updateResumeBannerInfo() {
  if (!pendingSavedRecord || !pendingSavedRecord.user) return;
  const remCount = pendingSavedRecord.remainingDeck?.length ?? 68;
  document.getElementById('resume-deck-info').textContent = t(
    state.lang,
    'resumeDeckInfo',
    pendingSavedRecord.user.nickname,
    remCount
  );
}

// =========================================================================
// 4. GAMEPLAY LOOP CONTROLLERS
// =========================================================================
function moveActiveSpreadToDiscard() {
  if (!Array.isArray(state.activeSpread) || state.activeSpread.length === 0) return;
  state.activeSpread.forEach((card) => {
    if (card && !state.discardPile.some((c) => c.uid === card.uid)) {
      state.discardPile.push(card);
    }
  });
  state.activeSpread = [];
  state.activeSpreadTopic = '';
}

function enterPickingPhase(count, pickMode = 'initial') {
  state.isPicking = true;
  state.pickTargetCount = count;
  state.currentPickMode = pickMode;
  moveActiveSpreadToDiscard();
  engine3D.tuckNatalSpreadAway3D();
  updateHUD();
  updateActiveStrip();

  document.getElementById('dock-picking').classList.remove('hidden');
  document.getElementById('dock-chat').classList.add('hidden');
  renderSmartPromptChips();
  updatePickInstruction();
  updateStepCoachBar();
  setDialogueCollapsed(false);
}

function startShuffleAndFan(onDone) {
  state.isAnimatingShuffle = true;
  state.isSpeaking = false;
  state.cameraUnlocked = false;
  updateHUD();
  SoundFX.playShuffle();
  triggerHaptic([10, 35, 10]);
  setSatiDialogue(t(state.lang, 'shufflingDialogue', state.user.nickname), 'moodShuffle', false, true);
  engine3D.playSatiShuffleFromDiscard3D?.();

  setTimeout(() => {
    state.isAnimatingShuffle = false;
    state.cameraUnlocked = true;
    if (!engine3D.getFanCardMeshes?.()?.length) {
      engine3D.spawn78CardFan();
    }
    updateHUD();
    if (onDone) onDone();
  }, 1900);
}

function handlePickCard(mesh) {
  if (!state.isPicking) return;
  SoundFX.playPick();
  triggerHaptic(12);
  state.handGrab = {
    side: mesh.position.x < 0 ? 'left' : 'right',
    pos: mesh.position.clone(),
    startTime: engine3D.getElapsedTime()
  };
  const cardData = applyReversedOrientation([mesh.userData.cardData], {
    enabled: state.allowReversedCards !== false
  })[0];
  mesh.userData.cardData = cardData;

  state.remainingDeck = state.remainingDeck.filter((c) => c.uid !== cardData.uid);
  state.activeSpread.push(cardData);
  const currentCount = state.activeSpread.length;
  const positions = state.currentPickMode === 'future10'
    ? getLocalizedFuture10Positions(state.lang)
    : getLocalizedCelticPositions(state.lang);

  const posName = t(
    state.lang,
    'pickOrderPos',
    currentCount,
    state.pickTargetCount === 10
      ? positions[currentCount - 1]
      : (state.pickTargetCount === 3 ? getSpread3PresetInfo(state.activeSpreadPreset, state.lang).positions[currentCount - 1] : '')
  );
  mesh.userData.posLabel = posName;

  engine3D.placeSpreadCardIn3D(mesh, cardData, currentCount - 1, state.pickTargetCount);
  setTimeout(() => {
    SoundFX.playFlip();
    triggerHaptic(8);
  }, 180);

  updateHUD();
  updateActiveStrip();
  updatePickInstruction();

  if (currentCount >= state.pickTargetCount) {
    finishPickingPhase();
  }
}

async function finishPickingPhase() {
  const pickModeSnapshot = state.currentPickMode;
  state.isPicking = false;
  if (state.uiHidden) {
    document.getElementById('top-ui-group').classList.remove('hidden');
    document.getElementById('game-footer').classList.remove('hidden');
    document.getElementById('clean-mode-bar').classList.add('hidden');
    state.uiHidden = false;
  }
  document.getElementById('dock-picking').classList.add('hidden');
  document.getElementById('dock-chat').classList.remove('hidden');
  setDialogueCollapsed(false);

  const toCardMeta = (arr) => (arr || []).map((c) => serializeSpreadCardMeta(c));

  if (!state.isGuestInstantTry) {
    trackGrowthEvent('cards_drawn', { count: state.activeSpread.length });
  }
  state.isThinking = true;
  renderSmartPromptChips();
  if (!state.natalCompleted && state.pickTargetCount === 10 && pickModeSnapshot !== 'future10') {
    state.sessionMode = 'natal10';
    state.natalCompleted = true;
    state.natalCards = [...state.activeSpread];
    state.activeSpreadTopic = '';
    state.activeSpreadMode = 'natal10';
    state.sameSpreadFollowUpCount = 0;
    state.lastTopic = 'self';
    state.savedNatalCards = state.natalCards.map((c) => serializeSpreadCardMeta(c));
    setSatiDialogue(t(state.lang, 'loadingNatalDialogue', state.user.fullname || state.user.nickname), 'moodLoadingNatal', false, true);
    const streamCtrl = createSatiStreamHandler('moodLoadingNatal');
    const reply = await requestSatiReading(state, '', state.natalCards, true, { onChunk: streamCtrl.onChunk });
    streamCtrl.stop();
    state.isThinking = false;
    setSatiDialogue(reply, 'moodNatal10', true, false, {
      isNatal10: true,
      cards: toCardMeta(state.natalCards)
    });
    recordDailyReadingStreak();
    trackGrowthEvent('reading_done');
  } else {
    const isFuture10Flow = pickModeSnapshot === 'future10' && state.activeSpread.length === 10;
    state.activeSpreadMode = isFuture10Flow ? 'future10' : '';
    const future10Positions = isFuture10Flow ? getLocalizedFuture10Positions(state.lang) : null;
    const typedQ = document.getElementById('chat-input').value.trim();
    const lastRealUserQ = getLastAskedUserQuestion();
    const q = state.pendingDrawQuestion || typedQ || (lastRealUserQ ? t(state.lang, 'fallbackExpandQ', lastRealUserQ) : t(state.lang, 'fallbackDefaultQ'));
    const drawnProfile = detectTopicAndIntent(q, state.lastTopic);
    state.activeSpreadTopic = state.pendingDrawTopic || (drawnProfile.subDomain && drawnProfile.subDomain !== 'general' ? drawnProfile.subDomain : drawnProfile.topic);
    state.lastTopic = drawnProfile.topic || state.lastTopic || 'general';
    const isExpandFlow = Boolean(state.pendingDrawIsExpand);
    state.pendingDrawQuestion = '';
    state.pendingDrawTopic = '';
    state.pendingDrawIsExpand = false;
    state.sameSpreadFollowUpCount = 0;
    state.userContextFacts = extractUserContextFacts(state.chatHistory, state.userContextFacts, state.calibrationFeedback);
    const pickChatInputEl = document.getElementById('chat-input');
    if (pickChatInputEl) {
      pickChatInputEl.value = '';
      autoResizeChatInput(pickChatInputEl);
    }
    setSatiDialogue(t(state.lang, 'loadingCardsDialogue', state.user.nickname), 'moodLoadingCards', false, true);
    const streamCtrl = createSatiStreamHandler('moodLoadingCards');
    const reply = await requestSatiReading(state, q, state.activeSpread, false, {
      isFuture10: isFuture10Flow,
      ...(future10Positions ? { spreadPositions: future10Positions } : {}),
      isExpandFollowUp: isExpandFlow,
      onChunk: streamCtrl.onChunk
    });
    streamCtrl.stop();
    state.isThinking = false;
    setSatiDialogue(reply, 'moodReply', true, false, {
      isNatal10: false,
      ...(isFuture10Flow ? { isFuture10: true, spreadPositions: future10Positions } : {}),
      question: lastRealUserQ || q,
      cards: toCardMeta(state.activeSpread),
      ...(!isFuture10Flow && state.activeSpread.length === 3 ? {
        spread3Preset: state.activeSpreadPreset,
        spreadPositions: getSpread3PresetInfo(state.activeSpreadPreset, state.lang).positions
      } : {})
    });
    recordDailyReadingStreak();
    trackGrowthEvent(state.isGuestInstantTry ? 'instant_try_done' : 'reading_done');
  }
  updateHUD();
  renderSmartPromptChips();
  await saveAccountState(state);
}

function triggerFollowUpDraw(count, _freeViaAd = false, expandPrevious = false) {
  if (state.remainingDeck.length < count) {
    showToast(t(state.lang, 'toastLowDeck'));
    document.getElementById('btn-reshuffle').classList.remove('hidden');
    return;
  }

  if (expandPrevious) {
    const lastQ = getLastAskedUserQuestion();
    if (!lastQ) {
      showToast(t(state.lang, 'toastNeedQuestionBeforeDraw'));
      document.getElementById('chat-input')?.focus();
      return;
    }
    const inferredPreset = inferSpread3PresetForQuestion(lastQ, state.activeSpreadPreset);
    if (count === 3) state.activeSpreadPreset = inferredPreset;
    const pExp = detectTopicAndIntent(lastQ, state.activeSpreadTopic || state.lastTopic);
    state.pendingDrawTopic = pExp.subDomain && pExp.subDomain !== 'general' ? pExp.subDomain : pExp.topic;
    state.pendingDrawIsExpand = true;
    state.pendingDrawQuestion = t(state.lang, 'fallbackExpandQ', lastQ);
    appendHistory(state.user.nickname, t(state.lang, 'expandPrevActionLogFmt', count, lastQ), 'user', { isExpandAction: true });
  } else {
    const input = document.getElementById('chat-input');
    const q = input?.value.trim() || '';
    if (!q) {
      showToast(t(state.lang, 'toastNeedQuestionBeforeDraw'));
      input?.focus();
      return;
    }
    const pNew = detectTopicAndIntent(q, state.lastTopic);
    state.pendingDrawTopic = pNew.subDomain && pNew.subDomain !== 'general' ? pNew.subDomain : pNew.topic;
    state.pendingDrawIsExpand = false;
    state.pendingDrawQuestion = q;
    appendHistory(state.user.nickname, q, 'user');
    if (input) {
      input.value = '';
      autoResizeChatInput(input);
    }
  }

  state.sameSpreadFollowUpCount = 0;
  state.activeSpreadMode = count === 10 ? 'future10' : '';
  enterPickingPhase(count, count === 10 ? 'future10' : 'followup');
  setSatiDialogue(
    count === 10 ? t(state.lang, 'waitPickFuture10Dialogue', state.user.nickname) : t(state.lang, 'waitPickFollowUpDialogue', count),
    'moodWaitPick',
    false,
    false
  );
}

// =========================================================================
// 5. INITIALIZATION & UI EVENT BINDINGS
// =========================================================================
function syncBirthdateLanguageLabels() {
  const lang = state.lang;
  const pack = getTextPack(lang);
  const daySel = document.getElementById('input-day');
  const monthSel = document.getElementById('input-month');
  const yearSel = document.getElementById('input-year');
  if (daySel?.options?.[0]?.value === '') {
    daySel.options[0].textContent = pack.placeholderDay || 'Day';
  }
  if (monthSel && Array.isArray(pack.months)) {
    [...monthSel.options].forEach((opt) => {
      if (opt.value === '') {
        opt.textContent = pack.placeholderMonth || 'Month';
        return;
      }
      const mIdx = parseInt(opt.value, 10) - 1;
      if (!isNaN(mIdx) && pack.months[mIdx]) opt.textContent = pack.months[mIdx];
    });
  }
  if (yearSel && typeof pack.formatYear === 'function') {
    [...yearSel.options].forEach((opt) => {
      if (opt.value === '') {
        opt.textContent = pack.placeholderYear || 'Year';
        return;
      }
      const beYear = parseInt(opt.value, 10);
      if (!isNaN(beYear)) opt.textContent = pack.formatYear(beYear);
    });
  }
}

function populateBirthdateSelectors() {
  const daySel = document.getElementById('input-day');
  const monthSel = document.getElementById('input-month');
  const yearSel = document.getElementById('input-year');
  const pack = getTextPack(state.lang);
  const months = pack.months;

  const appendPlaceholder = (sel, label) => {
    const ph = document.createElement('option');
    ph.value = '';
    ph.textContent = label;
    ph.selected = true;
    ph.disabled = true;
    sel.appendChild(ph);
  };

  appendPlaceholder(daySel, pack.placeholderDay || 'วัน');
  for (let d = 1; d <= 31; d++) {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = d;
    daySel.appendChild(opt);
  }

  appendPlaceholder(monthSel, pack.placeholderMonth || 'เดือน');
  months.forEach((m, idx) => {
    const opt = document.createElement('option');
    opt.value = idx + 1;
    opt.textContent = m;
    monthSel.appendChild(opt);
  });

  appendPlaceholder(yearSel, pack.placeholderYear || 'ปี พ.ศ.');
  for (let y = 2555; y >= 2495; y--) {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = pack.formatYear(y);
    yearSel.appendChild(opt);
  }
}

function getDaysInGregorianMonth(month, rawYear) {
  const m = parseInt(month, 10);
  if (!Number.isFinite(m) || m < 1 || m > 12) return 31;
  const y = parseInt(rawYear, 10);
  const gYear = Number.isFinite(y) ? (y > 2400 ? y - 543 : y) : 2000;
  return new Date(Date.UTC(gYear, m, 0)).getUTCDate();
}

function clampBirthDay(day, month, rawYear) {
  const d = parseInt(day, 10);
  if (!Number.isFinite(d) || d < 1) return 1;
  return Math.min(d, getDaysInGregorianMonth(month, rawYear));
}

function syncBirthdateDayBounds() {
  const daySel = document.getElementById('input-day');
  const monthSel = document.getElementById('input-month');
  const yearSel = document.getElementById('input-year');
  if (!daySel || !monthSel) return;
  const maxDay = getDaysInGregorianMonth(monthSel.value, yearSel?.value);
  [...daySel.options].forEach((opt) => {
    const val = parseInt(opt.value, 10);
    if (Number.isFinite(val)) opt.disabled = val > maxDay;
  });
  const currentDay = parseInt(daySel.value, 10);
  if (Number.isFinite(currentDay) && currentDay > maxDay) {
    daySel.value = String(maxDay);
  }
}

function isSelectedWednesdayFromInputs() {
  const dRaw = parseInt(document.getElementById('input-day')?.value || '', 10);
  const m = parseInt(document.getElementById('input-month')?.value || '', 10);
  const yRaw = parseInt(document.getElementById('input-year')?.value || '', 10);
  if (!Number.isFinite(dRaw) || !Number.isFinite(m) || !Number.isFinite(yRaw)) return false;
  const gYear = yRaw > 2400 ? yRaw - 543 : yRaw;
  const d = clampBirthDay(dRaw, m, gYear);
  const dt = new Date(Date.UTC(gYear, m - 1, d));
  return !Number.isNaN(dt.getTime()) && dt.getUTCDay() === 3;
}

function syncWednesdayPeriodUI() {
  syncBirthdateDayBounds();
  const wrap = document.getElementById('wednesday-period-wrap');
  if (!wrap) return;
  const isWed = isSelectedWednesdayFromInputs();
  wrap.classList.toggle('hidden', !isWed);
  if (!isWed) {
    state.user.birthTime = '';
    return;
  }
  const isNight = state.user.birthTime === '20:00' || state.user.birthTime === 'night';
  if (!isNight && state.user.birthTime !== '12:00') {
    state.user.birthTime = '12:00';
  }
  const btnDay = document.getElementById('btn-wed-day');
  const btnNight = document.getElementById('btn-wed-night');
  if (btnDay) {
    btnDay.setAttribute('aria-pressed', !isNight ? 'true' : 'false');
    btnDay.classList.toggle('btn-gold', !isNight);
    btnDay.classList.toggle('btn-slate', isNight);
    btnDay.classList.toggle('font-semibold', !isNight);
  }
  if (btnNight) {
    btnNight.setAttribute('aria-pressed', isNight ? 'true' : 'false');
    btnNight.classList.toggle('btn-gold', isNight);
    btnNight.classList.toggle('btn-slate', !isNight);
    btnNight.classList.toggle('font-semibold', isNight);
  }
}

function applyLanguage(newLang) {
  const lang = normalizeLang(newLang);
  state.lang = lang;
  persistLang(lang);

  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  document.title = t(lang, 'pageTitle');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const txt = t(lang, key);
    if (typeof txt === 'string' && txt.length > 0) el.textContent = txt;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    const txt = t(lang, key);
    if (typeof txt === 'string') el.setAttribute('placeholder', txt);
  });

  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    const txt = t(lang, key);
    if (typeof txt === 'string') {
      el.setAttribute('title', txt);
      if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', txt);
    }
  });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const active = btn.dataset.lang === lang;
    btn.classList.toggle('btn-gold', active);
    btn.classList.toggle('btn-slate', !active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  ritualVeil?.refreshTexts?.();
  syncMuteUI();

  syncBirthdateLanguageLabels();
  syncInviteRefBanner(lang);
  updateResumeBannerInfo();

  if (state.screen === 'ledger' && pendingSavedRecord) {
    const savedNatal = hydrateDeckCards(pendingSavedRecord.savedNatalCards || pendingSavedRecord.natalCards || []);
    const archives = Array.isArray(pendingSavedRecord.sessionArchives) ? pendingSavedRecord.sessionArchives : [];
    const infoEl = document.getElementById('returning-natal-info');
    const ledgerHistBtn = document.getElementById('btn-ledger-history');
    const submitBtn = document.querySelector('#ledger-form button[type="submit"]');
    if (infoEl && savedNatal.length === 10 && pendingSavedRecord.user) {
      const tempUser = { ...pendingSavedRecord.user };
      computeNatalProfile(tempUser);
      infoEl.textContent = t(lang, 'returningNatalInfo', pendingSavedRecord.user.nickname || '', tempUser.birthCard, archives.length);
    }
    if (ledgerHistBtn) ledgerHistBtn.textContent = t(lang, 'btnLedgerHistory', archives.length);
    if (submitBtn && savedNatal.length === 10) submitBtn.textContent = t(lang, 'btnDrawNewNatal');
  }

  const toggleDialogueBtn = document.getElementById('btn-toggle-dialogue');
  if (toggleDialogueBtn) {
    toggleDialogueBtn.textContent = t(lang, state.dialogueCollapsed ? 'btnExpandBox' : 'btnCollapseBox');
  }
  const expandDialogueBtn = document.getElementById('btn-expand-dialogue');
  if (expandDialogueBtn) {
    expandDialogueBtn.textContent = t(lang, state.dialogueTall ? 'btnDialogueCompact' : 'btnDialogueTall');
  }
  const toggleDockBtn = document.getElementById('btn-toggle-dock');
  if (toggleDockBtn) {
    toggleDockBtn.textContent = t(lang, state.dockCollapsed ? 'btnShowDock' : 'btnHideDock');
  }
  syncReversedToggleUI();
  syncQualityModeUI();
  syncEntryModeUI();
  syncWednesdayPeriodUI();
  const moodEl = document.getElementById('sati-mood-tag');
  if (moodEl) {
    moodEl.textContent = t(lang, state.currentMoodKey || 'moodIdle');
  }

  if (state.screen === 'game') {
    updateHUD();
    updateActiveStrip();
    renderSmartPromptChips();
    updateDrawQuestionGateUI();
    if (state.isPicking) {
      updatePickInstruction();
    }
  } else {
    const dlgContent = document.getElementById('dialogue-content');
    if (dlgContent && dlgContent.textContent.trim().length < 30) {
      dlgContent.textContent = t(lang, 'dialogueInitial');
    }
  }

  if (document.getElementById('modal-gallery')?.open) {
    window.dispatchEvent(new CustomEvent('sati:rerender-gallery'));
  }
  if (document.getElementById('modal-feedback')?.open) {
    window.dispatchEvent(new CustomEvent('sati:rerender-feedback'));
  }
  if (document.getElementById('modal-natal')?.open) {
    document.getElementById('btn-natal-drawer')?.click();
  }
  if (document.getElementById('modal-discard')?.open) {
    document.getElementById('btn-discard-pile')?.click();
  }
  if (document.getElementById('modal-history')?.open) {
    document.getElementById('btn-chat-history')?.click();
  }
}

function getOrCreateDeviceAccountId() {
  const key = 'sati_device_account_id';
  try {
    let existing = window.localStorage?.getItem(key);
    if (existing) return existing;
    existing = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage?.setItem(key, existing);
    return existing;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

async function handleSelectEmailAccount(email, defaultFullname, defaultNickname) {
  state.user.email = email;
  document.getElementById('ledger-email-tag').textContent = t(state.lang, 'ledgerDeviceBadge');

  let saved = await loadAccountState(email);
  let quick3AutoArchived = false;
  if (saved && saved.sessionActive && !shouldResumeSavedSession(saved)) {
    const archivedResult = archiveQuick3SessionIfNeeded(saved);
    saved = archivedResult.record;
    quick3AutoArchived = archivedResult.archived;
    try {
      globalThis.localStorage?.setItem(`sati_account_v1_${String(email || '').trim().toLowerCase()}`, JSON.stringify(saved));
    } catch {
      // ignore storage restriction
    }
    fetch('/api/sati/state', {
      method: 'POST',
      headers: getStateSyncHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), record: saved })
    }).catch(() => {});
  }
  pendingSavedRecord = saved;
  const resumeBanner = document.getElementById('resume-session-box');
  const returningBox = document.getElementById('returning-natal-box');
  const submitBtn = document.querySelector('#ledger-form button[type="submit"]');

  if (saved && saved.user) {
    document.getElementById('input-fullname').value = saved.user.fullname || defaultFullname;
    document.getElementById('input-nickname').value = saved.user.nickname || defaultNickname;
    if (saved.user.month) document.getElementById('input-month').value = saved.user.month;
    if (saved.user.year) document.getElementById('input-year').value = saved.user.year;
    if (saved.user.day) {
      document.getElementById('input-day').value = clampBirthDay(saved.user.day, saved.user.month, saved.user.year);
    }
    state.user.birthTime = saved.user.birthTime || '';

    const savedNatal = hydrateDeckCards(saved.savedNatalCards || saved.natalCards || []);
    const archives = Array.isArray(saved.sessionArchives) ? saved.sessionArchives : [];
    state.savedNatalCards = savedNatal;
    state.sessionArchives = archives;

    if (shouldResumeSavedSession(saved)) {
      updateResumeBannerInfo();
      resumeBanner.classList.remove('hidden');
      returningBox?.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = savedNatal.length === 10 ? t(state.lang, 'btnDrawNewNatal') : t(state.lang, 'btnSubmitLedger');
    } else if (savedNatal.length === 10 || archives.length > 0) {
      resumeBanner.classList.add('hidden');
      returningBox?.classList.remove('hidden');
      const infoEl = document.getElementById('returning-natal-info');
      const useSavedBtn = document.getElementById('btn-use-saved-natal');
      const ledgerHistBtn = document.getElementById('btn-ledger-history');

      if (savedNatal.length === 10) {
        const tempUser = { ...saved.user };
        computeNatalProfile(tempUser);
        if (infoEl) infoEl.textContent = t(state.lang, 'returningNatalInfo', saved.user.nickname || '', tempUser.birthCard, archives.length);
        useSavedBtn?.classList.remove('hidden');
        if (submitBtn) submitBtn.textContent = t(state.lang, 'btnDrawNewNatal');
      } else {
        if (infoEl) infoEl.textContent = t(state.lang, 'btnLedgerHistory', archives.length);
        useSavedBtn?.classList.add('hidden');
        if (submitBtn) submitBtn.textContent = t(state.lang, 'btnSubmitLedger');
      }

      if (ledgerHistBtn) {
        ledgerHistBtn.classList.toggle('hidden', archives.length === 0);
        ledgerHistBtn.textContent = t(state.lang, 'btnLedgerHistory', archives.length);
      }
    } else {
      resumeBanner.classList.add('hidden');
      returningBox?.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = t(state.lang, 'btnSubmitLedger');
    }
  } else {
    state.user = {
      email,
      fullname: defaultFullname || '',
      nickname: defaultNickname || '',
      day: null,
      month: null,
      year: null,
      birthTime: '',
      dayName: '',
      element: '',
      thaksaStrength: '',
      lifePath: 9,
      birthCard: '',
      birthCardCore: ''
    };
    state.savedNatalCards = [];
    state.sessionArchives = [];
    document.getElementById('input-fullname').value = defaultFullname;
    document.getElementById('input-nickname').value = defaultNickname;
    document.getElementById('input-day').value = '';
    document.getElementById('input-month').value = '';
    document.getElementById('input-year').value = '';
    resumeBanner.classList.add('hidden');
    returningBox?.classList.add('hidden');
    if (submitBtn) submitBtn.textContent = t(state.lang, 'btnSubmitLedger');
  }

  const wasInGame = state.screen === 'game';
  syncWednesdayPeriodUI();
  syncEntryModeUI();
  document.getElementById('screen-login').classList.add('hidden');
  document.getElementById('screen-ledger').classList.remove('hidden');
  document.getElementById('screen-ledger').classList.remove('sati-screen-fade-out');
  document.getElementById('pregame-lang-bar')?.classList.remove('sati-screen-fade-out');
  state.screen = 'ledger';
  ritualVeil?.showAmbient?.('ledger', { fadeIn: wasInGame });
  if (pregamePauseTimer) {
    clearTimeout(pregamePauseTimer);
    pregamePauseTimer = 0;
  }
  if (wasInGame) {
    pregamePauseTimer = setTimeout(() => {
      pregamePauseTimer = 0;
      if (state.screen === 'ledger' || state.screen === 'login') {
        engine3D?.snapCamera?.(CAM_POS.ritualStart, CAM_POS.ritualStartLook);
        engine3D?.setRenderPaused?.(true);
      }
    }, 460);
  } else {
    engine3D?.snapCamera?.(CAM_POS.ritualStart, CAM_POS.ritualStartLook);
    engine3D?.setRenderPaused?.(true);
  }
  SoundFX.playPick();
  if (quick3AutoArchived) {
    showToast(t(state.lang, 'toastQuick3Archived'));
  }
}

function syncVisualViewportHeight() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const applyHeight = () => {
    const vv = window.visualViewport;
    const h = vv && Number.isFinite(vv.height) && vv.height > 0 ? vv.height : window.innerHeight;
    if (h > 0 && document.documentElement?.style?.setProperty) {
      document.documentElement.style.setProperty('--app-dvh', `${Math.round(h)}px`);
    }
  };
  applyHeight();
  window.addEventListener('resize', applyHeight, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(applyHeight, 120), { passive: true });
  window.visualViewport?.addEventListener('resize', applyHeight, { passive: true });
  window.visualViewport?.addEventListener('scroll', applyHeight, { passive: true });
}

window.addEventListener('DOMContentLoaded', () => {
  syncVisualViewportHeight();
  setupDialogLightDismissFallback();
  populateBirthdateSelectors();
  initInAppBrowserBanner();
  state.growthAttribution = parseGrowthAttribution();
  state.dailyStreakCount = readDailyReadingStreak();
  applyLanguage(state.lang);
  trackGrowthEvent('page_view');
  try {
    if (window.localStorage?.getItem(VISITED_BEFORE_STORAGE_KEY)) {
      trackGrowthEvent('returning_visit');
    } else {
      window.localStorage?.setItem(VISITED_BEFORE_STORAGE_KEY, '1');
    }
  } catch {
    // ignore storage restriction
  }

  // Silent backend pre-warm on Stage 1 (surfaces subtle notice only if Render free tier takes > 2.5s)
  let serverWarmResolved = false;
  const warmupTimer = setTimeout(() => {
    if (!serverWarmResolved && state.screen === 'login') {
      document.getElementById('server-warmup-status')?.classList.remove('hidden');
    }
  }, 2500);
  fetch('/api/sati/health')
    .catch(() => {})
    .finally(() => {
      serverWarmResolved = true;
      clearTimeout(warmupTimer);
      document.getElementById('server-warmup-status')?.classList.add('hidden');
    });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.playPick();
      applyLanguage(btn.dataset.lang);
    });
  });

  const canvas = document.getElementById('scene-canvas');
  engine3D = createSati3DEngine({
    canvas,
    state,
    qualityMode: state.graphicsQuality,
    onCardPicked: handlePickCard,
    onSpreadProjection: renderSpread3DLabels,
    onSpreadCardInspect: (card, posLabel) => {
      const idx = state.activeSpread.findIndex((c) => c.uid === card.uid);
      const tenPos = state.activeSpreadMode === 'future10'
        ? getLocalizedFuture10Positions(state.lang)
        : getLocalizedCelticPositions(state.lang);
      const label = state.activeSpread.length === 10 && idx >= 0
        ? t(state.lang, 'pickOrderPos', idx + 1, tenPos[idx])
        : (state.activeSpread.length === 3 && idx >= 0
            ? t(state.lang, 'pickOrderPos', idx + 1, getSpread3PresetInfo(state.activeSpreadPreset, state.lang).positions[idx])
            : (idx >= 0 ? t(state.lang, 'activeCardLabel', idx) : posLabel));
      openCardModal(card, label);
    },
    onCrystalInspect: () => {
      SoundFX.init();
      SoundFX.playCrystal();
      showToast(t(state.lang, 'toastCrystal'));
      if (!state.isPicking && !state.isThinking && !state.isAnimatingShuffle && !state.isPlayerShuffling && state.screen === 'game') {
        setSatiDialogue(
          t(state.lang, 'crystalDialogue', state.user.nickname),
          'moodCrystal',
          true,
          false
        );
      }
    },
    onDiscardInspect: () => {
      SoundFX.init();
      openDiscardModal();
    },
    onModelsLoaded: () => {}
  });

  ritualVeil = createRitualVeilController({
    canvas: document.getElementById('sati-ritual-veil'),
    overlayEl: document.getElementById('screen-ritual-meditation'),
    badgeEl: document.getElementById('ritual-badge-text'),
    textEl: document.getElementById('ritual-cue-text'),
    getQualityMode: () => state.graphicsQuality || 'auto',
    getTexts: () => ({
      badge: t(state.lang, 'ritualBadge'),
      cues: [
        t(state.lang, 'ritualCueInhale'),
        t(state.lang, 'ritualCueFocus'),
        t(state.lang, 'ritualCueExhale')
      ]
    })
  });
  ritualVeil.showAmbient('login');
  engine3D?.setRenderPaused?.(true);
  syncMuteUI();

  // Pre-Game Sound Mute Toggle (synced with Settings Modal mute button)
  document.getElementById('btn-pregame-mute')?.addEventListener('click', () => {
    SoundFX.init();
    SoundFX.muted = !SoundFX.muted;
    syncMuteUI();
    if (!SoundFX.muted) SoundFX.playPick();
  });

  // Enter Ledger directly in 1 tap (avoid blocking new visitors behind intro popup)
  document.getElementById('btn-gmail-login').addEventListener('click', () => {
    SoundFX.init();
    SoundFX.playPick();
    trackGrowthEvent('start_click');
    handleSelectEmailAccount(getOrCreateDeviceAccountId(), '', '');
  });

  // Zero-Form Instant 1-Card Try from Login Screen
  document.getElementById('btn-instant-try-1')?.addEventListener('click', () => {
    if (isRitualRunning) return;
    SoundFX.init();
    SoundFX.playPick();
    triggerHaptic(14);
    trackGrowthEvent('instant_try_start');

    const guestNick = state.lang === 'en' ? 'my friend' : state.lang === 'zh' ? '朋友' : 'เพื่อน';
    state.isGuestInstantTry = true;
    state.sessionMode = 'quick3';
    state.sessionActive = false;
    state.activeSessionId = '';
    state.user = {
      email: '',
      fullname: '',
      nickname: guestNick,
      day: null,
      month: null,
      year: null,
      birthTime: '',
      dayName: '',
      element: '',
      thaksaStrength: '',
      lifePath: 9,
      birthCard: '',
      birthCardCore: ''
    };
    state.hasRolledPrompt = false;
    state.randomPromptMenuOpen = false;
    state.natalCompleted = false;
    state.natalCards = [];
    resetSessionRuntimeState();
    state.discardPile = [];
    state.chatHistory = [];
    state.deckNumber = 1;
    state.deckResetAtIndex = 0;
    state.deckCarryoverSummary = '';

    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }

    state.remainingDeck = applyReversedOrientation(shuffleArray(buildFullDeck78()), {
      enabled: state.allowReversedCards !== false
    });

    enterSanctuaryWithRitual({
      quickResume: false,
      prepareTable: () => {
        engine3D.clearDiscardPile3D?.();
        updateHUD();
      },
      afterReveal: () => {
        state.pendingDrawQuestion = t(state.lang, 'instantTryDefaultQ');
        startShuffleAndFan(() => {
          state.pendingDrawQuestion = t(state.lang, 'instantTryDefaultQ');
          enterPickingPhase(1, 'instant1');
          setSatiDialogue(
            t(state.lang, 'instantTryGreeting', state.user.nickname),
            'moodWaitPick',
            false,
            false
          );
        });
      }
    });
  });

  // Upgrade Guest Instant-Try Session into Full Birthdate / Thaksa Ledger
  document.getElementById('btn-instant-unlock-natal')?.addEventListener('click', () => {
    SoundFX.playPick();
    trackGrowthEvent('upsell_full_ledger');
    state.isGuestInstantTry = false;
    state.sessionActive = false;
    state.isPicking = false;
    state.isThinking = false;
    state.activeSpread = [];
    state.activeSpreadTopic = '';
    state.pendingDrawQuestion = '';
    state.lastLiveShareEntry = null;
    state.lastLiveShareQuestion = '';

    engine3D?.clearDiscardPile3D?.();
    engine3D?.clear3DCards?.();
    renderSpread3DLabels([]);

    document.getElementById('top-hud')?.classList.add('hidden');
    document.getElementById('sati-speech-wrap')?.classList.add('hidden');
    document.getElementById('game-footer')?.classList.add('hidden');
    document.getElementById('clean-mode-bar')?.classList.add('hidden');
    document.getElementById('pregame-lang-bar')?.classList.remove('hidden');

    handleSelectEmailAccount(getOrCreateDeviceAccountId(), '', '');
  });

  document.getElementById('btn-welcome-confirm')?.addEventListener('click', () => {
    SoundFX.playPick();
    closeModal('modal-welcome-intro');
    handleSelectEmailAccount(getOrCreateDeviceAccountId(), '', '');
  });

  // Resume existing saved deck session (only if mid-session without clicking Exit Table)
  document.getElementById('btn-resume-deck').addEventListener('click', () => {
    if (!pendingSavedRecord || isRitualRunning) return;
    SoundFX.init();
    SoundFX.playSeal();
    state.isGuestInstantTry = false;

    Object.assign(state.user, pendingSavedRecord.user);
    computeNatalProfile(state.user);
    state.deckNumber = pendingSavedRecord.deckNumber || 1;
    state.deckResetAtIndex = typeof pendingSavedRecord.deckResetAtIndex === 'number' ? pendingSavedRecord.deckResetAtIndex : 0;
    state.deckCarryoverSummary = pendingSavedRecord.deckCarryoverSummary || '';
    state.lastReadingOffline = false;
    state.sessionActive = true;
    state.sessionMode = normalizeSessionMode(pendingSavedRecord.sessionMode);
    state.activeSessionId = pendingSavedRecord.activeSessionId || `sess_${Date.now().toString(36)}`;
    state.hasRolledPrompt = false;
    state.randomPromptMenuOpen = false;
    state.remainingDeck = pendingSavedRecord.remainingDeck?.length > 0
      ? hydrateDeckCards(pendingSavedRecord.remainingDeck)
      : shuffleArray(buildFullDeck78());
    state.natalCards = hydrateDeckCards(pendingSavedRecord.natalCards || []);
    state.savedNatalCards = hydrateDeckCards(pendingSavedRecord.savedNatalCards || pendingSavedRecord.natalCards || []);
    state.natalCompleted = Boolean(pendingSavedRecord.natalCompleted);
    state.activeSpread = hydrateDeckCards(pendingSavedRecord.activeSpread || []);
    if (Array.isArray(pendingSavedRecord.discardPile)) {
      state.discardPile = hydrateDeckCards(pendingSavedRecord.discardPile);
    } else {
      const excluded = new Set([...state.remainingDeck, ...state.activeSpread].map((c) => c.uid));
      state.discardPile = buildFullDeck78().filter((c) => !excluded.has(c.uid));
    }
    state.chatHistory = pendingSavedRecord.chatHistory || [];
    state.sessionArchives = Array.isArray(pendingSavedRecord.sessionArchives) ? pendingSavedRecord.sessionArchives : [];
    state.allowReversedCards = pendingSavedRecord.allowReversedCards !== undefined
      ? Boolean(pendingSavedRecord.allowReversedCards)
      : readSavedAllowReversed();
    persistAllowReversed(state.allowReversedCards);
    syncReversedToggleUI();
    const hasLocalQuality = (() => {
      try { return Boolean(globalThis.localStorage?.getItem('sati_graphics_quality')); } catch { return false; }
    })();
    state.graphicsQuality = (!hasLocalQuality && pendingSavedRecord.graphicsQuality)
      ? persistGraphicsQuality(pendingSavedRecord.graphicsQuality)
      : readSavedGraphicsQuality();
    syncQualityModeUI();
    engine3D?.setQualityMode?.(state.graphicsQuality);
    ritualVeil?.syncQuality?.();
    state.activeSpreadTopic = pendingSavedRecord.activeSpreadTopic || '';
    state.activeSpreadPreset = getSpread3PresetInfo(pendingSavedRecord.activeSpreadPreset, state.lang).id;
    state.activeSpreadMode = pendingSavedRecord.activeSpreadMode || '';
    syncEntryModeUI();
    state.pendingDrawTopic = '';
    state.pendingDrawIsExpand = false;
    state.sameSpreadFollowUpCount = 0;
    state.userContextFacts = Array.isArray(pendingSavedRecord.userContextFacts)
      ? pendingSavedRecord.userContextFacts
      : extractUserContextFacts(state.chatHistory, [], pendingSavedRecord.calibrationFeedback);
    state.calibrationFeedback = Array.isArray(pendingSavedRecord.calibrationFeedback)
      ? pendingSavedRecord.calibrationFeedback
      : [];
    state.earlierContextDigest = pendingSavedRecord.earlierContextDigest || '';
    state.lastTopic = pendingSavedRecord.lastTopic || 'general';
    if (['love', 'work', 'money', 'general'].includes(state.lastTopic)) {
      state.selectedPresetCategory = state.lastTopic;
    }

    enterSanctuaryWithRitual({
      quickResume: true,
      prepareTable: () => {
        document.getElementById('dock-picking').classList.add('hidden');
        document.getElementById('dock-chat').classList.remove('hidden');
        state.cameraUnlocked = true;
        engine3D.spawn78CardFan();
        engine3D.syncDiscardPile3D?.(state.discardPile);
        updateHUD();
        updateActiveStrip();
        renderSmartPromptChips();
      },
      afterReveal: () => {
        const lastSatiMsg = [...state.chatHistory].reverse().find((h) => isSatiEntry(h));
        if (lastSatiMsg?.meta?.cards?.length) {
          state.lastLiveShareEntry = lastSatiMsg;
          state.lastLiveShareQuestion = lastSatiMsg.meta.question || '';
        }
        setSatiDialogue(
          lastSatiMsg
            ? lastSatiMsg.text
            : t(state.lang, 'welcomeBackDialogue', state.user.nickname, state.remainingDeck.length),
          'moodResume',
          false,
          false
        );
      }
    });
  });

  // Req 9.1 / 9.2: Returning User Chooses to Reuse Saved 10 Natal Cards with Full Fresh 78 Deck
  document.getElementById('btn-use-saved-natal')?.addEventListener('click', async () => {
    if (isRitualRunning) return;
    const saved = pendingSavedRecord;
    const saved10 = hydrateDeckCards(saved?.savedNatalCards || saved?.natalCards || state.savedNatalCards || []);
    if (saved10.length !== 10) return;

    SoundFX.init();
    SoundFX.playSeal();
    state.isGuestInstantTry = false;
    const formNick = document.getElementById('input-nickname')?.value.trim();
    const formFull = document.getElementById('input-fullname')?.value.trim();
    const formDay = parseInt(document.getElementById('input-day')?.value || '', 10);
    const formMonth = parseInt(document.getElementById('input-month')?.value || '', 10);
    const formYear = parseInt(document.getElementById('input-year')?.value || '', 10);
    const currentWedBirthTime = state.user.birthTime;
    if (saved?.user) Object.assign(state.user, saved.user);
    if (formNick) state.user.nickname = formNick;
    if (formFull !== undefined && formFull !== '') state.user.fullname = formFull;
    if (Number.isFinite(formMonth) && formMonth >= 1 && formMonth <= 12) state.user.month = formMonth;
    if (Number.isFinite(formYear) && formYear > 0) state.user.year = formYear;
    if (Number.isFinite(formDay) && formDay >= 1) {
      state.user.day = clampBirthDay(formDay, state.user.month, state.user.year);
    } else if (state.user.day && state.user.month && state.user.year) {
      state.user.day = clampBirthDay(state.user.day, state.user.month, state.user.year);
    }
    state.user.birthTime = isSelectedWednesdayFromInputs()
      ? (currentWedBirthTime === '20:00' || currentWedBirthTime === 'night'
          ? '20:00'
          : (currentWedBirthTime === '12:00'
              ? '12:00'
              : (saved?.user?.birthTime === '20:00' || saved?.user?.birthTime === 'night' ? '20:00' : '12:00')))
      : '';
    computeNatalProfile(state.user);

    state.deckNumber = 1;
    state.deckResetAtIndex = 0;
    state.deckCarryoverSummary = '';
    state.sessionActive = true;
    state.sessionMode = 'natal10';
    state.activeSessionId = `sess_${Date.now().toString(36)}`;
    state.natalCards = saved10;
    state.savedNatalCards = saved10.map((c) => serializeSpreadCardMeta(c));
    state.natalCompleted = true;
    resetSessionRuntimeState();
    state.discardPile = [];
    state.chatHistory = [];
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    state.sessionArchives = Array.isArray(saved?.sessionArchives) ? saved.sessionArchives : state.sessionArchives;
    state.remainingDeck = shuffleArray(buildFullDeck78());

    enterSanctuaryWithRitual({
      quickResume: false,
      prepareTable: () => {
        document.getElementById('dock-picking').classList.add('hidden');
        document.getElementById('dock-chat').classList.remove('hidden');
        engine3D.clearDiscardPile3D?.();
        updateHUD();
        updateActiveStrip();
      },
      afterReveal: () => {
        startShuffleAndFan(() => {
          renderSmartPromptChips();
          setSatiDialogue(
            t(state.lang, 'welcomeUseSavedNatalDialogue', state.user.nickname),
            'moodResume',
            true,
            false,
            { isGreeting: true }
          );
          saveAccountState(state);
        });
      }
    });
  });

  // 1-Tap Daily 3-Card Check-In from Returning Ledger Card
  document.getElementById('btn-quick-daily-3')?.addEventListener('click', async () => {
    if (isRitualRunning) return;
    const saved = pendingSavedRecord;
    const nickEl = document.getElementById('input-nickname');
    const fullEl = document.getElementById('input-fullname');
    const dayEl = document.getElementById('input-day');
    const monthEl = document.getElementById('input-month');
    const yearEl = document.getElementById('input-year');

    const nick = nickEl?.value.trim() || saved?.user?.nickname || '';
    const full = fullEl?.value.trim() || saved?.user?.fullname || nick;
    const month = parseInt(monthEl?.value, 10) || saved?.user?.month;
    const year = parseInt(yearEl?.value, 10) || saved?.user?.year;
    const rawDay = parseInt(dayEl?.value, 10) || saved?.user?.day;
    const day = rawDay ? clampBirthDay(rawDay, month, year) : rawDay;

    if (!nick || !day || !month || !year) {
      nickEl?.focus();
      return;
    }

    SoundFX.init();
    SoundFX.playSeal();
    triggerHaptic(16);
    state.isGuestInstantTry = false;
    trackGrowthEvent('ledger_submit', { entryType: 'quick_daily_3' });
    const wedBirthTime = isSelectedWednesdayFromInputs()
      ? (state.user.birthTime === '20:00' || state.user.birthTime === 'night' ? '20:00' : '12:00')
      : '';
    if (saved?.user) Object.assign(state.user, saved.user);
    state.user.email = state.user.email || getOrCreateDeviceAccountId();
    state.user.nickname = nick;
    state.user.fullname = full;
    state.user.day = day;
    state.user.month = month;
    state.user.year = year;
    state.user.birthTime = wedBirthTime;
    computeNatalProfile(state.user);

    state.entryStartMode = '3';
    state.activeSpreadPreset = 'daily_mindset_guidance';
    syncEntryModeUI();
    state.sessionArchives = Array.isArray(saved?.sessionArchives) ? saved.sessionArchives : state.sessionArchives;
    state.savedNatalCards = Array.isArray(saved?.savedNatalCards)
      ? saved.savedNatalCards
      : hydrateDeckCards(saved?.natalCards || []).map((c) => serializeSpreadCardMeta(c));

    state.sessionActive = true;
    state.sessionMode = 'quick3';
    state.activeSessionId = `sess_${Date.now().toString(36)}`;
    state.natalCompleted = false;
    state.natalCards = [];
    resetSessionRuntimeState();
    state.discardPile = [];
    state.chatHistory = [];
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    state.deckNumber = 1;
    state.deckResetAtIndex = 0;
    state.deckCarryoverSummary = '';
    state.remainingDeck = shuffleArray(buildFullDeck78());

    enterSanctuaryWithRitual({
      quickResume: false,
      prepareTable: () => {
        engine3D.clearDiscardPile3D?.();
        updateHUD();
      },
      afterReveal: () => {
        startShuffleAndFan(() => {
          const presetInfo = getSpread3PresetInfo('daily_mindset_guidance', state.lang);
          const cleanQ = presetInfo.defaultQ;
          const prof = detectTopicAndIntent(cleanQ, 'general');
          state.pendingDrawTopic = prof.subDomain && prof.subDomain !== 'general' ? prof.subDomain : prof.topic;
          state.pendingDrawIsExpand = false;
          state.pendingDrawQuestion = cleanQ;
          appendHistory(state.user.nickname, cleanQ, 'user');
          enterPickingPhase(3, 'quick3');
          setSatiDialogue(
            t(state.lang, 'welcomeQuick3Dialogue', state.user.nickname, presetInfo.title, ''),
            'moodGreeting',
            false,
            false
          );
          saveAccountState(state);
        });
      }
    });
  });

  // Start Fresh Deck (Draw New 10 Natal Cards with Full 78 Deck while preserving account coins/VIP/archives)
  document.getElementById('ledger-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isRitualRunning) return;
    SoundFX.init();
    SoundFX.playSeal();
    triggerHaptic(16);
    state.isGuestInstantTry = false;
    trackGrowthEvent('ledger_submit', { entryType: state.entryStartMode === '3' ? 'quick3' : 'natal10' });
    state.user.nickname = document.getElementById('input-nickname').value.trim();
    state.user.fullname = document.getElementById('input-fullname').value.trim();
    state.user.month = parseInt(document.getElementById('input-month').value, 10);
    state.user.year = parseInt(document.getElementById('input-year').value, 10);
    state.user.day = clampBirthDay(document.getElementById('input-day').value, state.user.month, state.user.year);
    state.user.birthTime = isSelectedWednesdayFromInputs()
      ? (state.user.birthTime === '20:00' || state.user.birthTime === 'night' ? '20:00' : '12:00')
      : '';
    computeNatalProfile(state.user);

    const prevSaved = pendingSavedRecord;
    if (prevSaved) {
      state.sessionArchives = Array.isArray(prevSaved.sessionArchives) ? prevSaved.sessionArchives : [];
      state.savedNatalCards = Array.isArray(prevSaved.savedNatalCards) ? prevSaved.savedNatalCards : [];
    } else {
      state.sessionArchives = [];
      state.savedNatalCards = [];
    }

    state.sessionActive = true;
    state.sessionMode = state.entryStartMode === '3' ? 'quick3' : 'natal10';
    state.activeSessionId = `sess_${Date.now().toString(36)}`;
    state.natalCompleted = false;
    state.natalCards = [];
    resetSessionRuntimeState();
    state.discardPile = [];
    state.chatHistory = [];
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    state.deckNumber = 1;
    state.deckResetAtIndex = 0;
    state.deckCarryoverSummary = '';
    state.remainingDeck = shuffleArray(buildFullDeck78());

    enterSanctuaryWithRitual({
      quickResume: false,
      prepareTable: () => {
        engine3D.clearDiscardPile3D?.();
        updateHUD();
      },
      afterReveal: () => {
        startShuffleAndFan(() => {
          if (state.entryStartMode === '3') {
            const rawLedgerQ = document.getElementById('input-ledger-question')?.value.trim() || '';
            const resolvedPreset = rawLedgerQ
              ? inferSpread3PresetForQuestion(rawLedgerQ, state.activeSpreadPreset)
              : normalizeSpread3Preset(state.activeSpreadPreset);
            state.activeSpreadPreset = resolvedPreset;
            const presetInfo = getSpread3PresetInfo(resolvedPreset, state.lang);
            const cleanQ = rawLedgerQ || presetInfo.defaultQ;
            const prof = detectTopicAndIntent(cleanQ, 'general');
            state.pendingDrawTopic = prof.subDomain && prof.subDomain !== 'general' ? prof.subDomain : prof.topic;
            state.pendingDrawIsExpand = false;
            state.pendingDrawQuestion = cleanQ;
            appendHistory(state.user.nickname, cleanQ, 'user');
            enterPickingPhase(3, 'quick3');
            setSatiDialogue(
              t(state.lang, 'welcomeQuick3Dialogue', state.user.nickname, presetInfo.title, rawLedgerQ),
              'moodGreeting',
              false,
              false
            );
          } else {
            enterPickingPhase(10, 'initial');
            setSatiDialogue(
              t(state.lang, 'welcomeFirstDialogue', state.user.nickname),
              'moodGreeting',
              true,
              false,
              { isGreeting: true }
            );
          }
          saveAccountState(state);
        });
      }
    });
  });

  // Camera Toggle (1P vs 2P)
  document.getElementById('btn-camera-toggle').addEventListener('click', () => {
    if (!state.cameraUnlocked) return;
    SoundFX.playPick();
    if (state.cameraMode === '1P') {
      state.cameraMode = '2P';
      engine3D.setCameraTarget(CAM_POS.view2P, CAM_POS.view2PLook);
    } else {
      state.cameraMode = '1P';
      engine3D.setCameraTarget(CAM_POS.view1P, CAM_POS.view1PLook);
    }
    updateHUD();
  });

  // Mute Toggle (inside Settings Modal)
  document.getElementById('btn-mute').addEventListener('click', () => {
    SoundFX.init();
    SoundFX.muted = !SoundFX.muted;
    syncMuteUI();
    if (!SoundFX.muted) SoundFX.playPick();
  });

  document.getElementById('btn-toggle-reversed')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.allowReversedCards = state.allowReversedCards === false;
    persistAllowReversed(state.allowReversedCards);
    syncReversedToggleUI();
    saveAccountState(state);
  });

  document.querySelectorAll('.quality-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.playPick();
      const mode = persistGraphicsQuality(btn.dataset.quality);
      state.graphicsQuality = mode;
      syncQualityModeUI();
      if (typeof engine3D?.setQualityMode === 'function') {
        engine3D.setQualityMode(mode);
      } else if (typeof document !== 'undefined') {
        document.documentElement.dataset.satiPerf = mode;
      }
      ritualVeil?.syncQuality?.();
      saveAccountState(state);
    });
  });
  syncQualityModeUI();

  // Auto-Pick remaining cards in current spread
  document.getElementById('btn-auto-pick').addEventListener('click', () => {
    if (!state.isPicking) return;
    const needed = state.pickTargetCount - state.activeSpread.length;
    for (let i = 0; i < needed; i++) {
      const fan = engine3D.getFanCardMeshes();
      if (fan.length === 0) break;
      const randIdx = Math.floor(Math.random() * fan.length);
      handlePickCard(fan[randIdx]);
    }
  });

  // Req 11: Player Hand Self-Shuffle (shuffles ONLY remaining unopened cards; discard pile stays separate)
  function triggerPlayerSelfShuffle() {
    if (state.isPlayerShuffling || state.isAnimatingShuffle || state.isThinking) return;
    if (state.remainingDeck.length <= 1) return;

    SoundFX.init();
    SoundFX.playShuffle();
    triggerHaptic([10, 35, 10]);
    state.remainingDeck = shuffleArray(state.remainingDeck);
    updateHUD();
    setSatiDialogue(t(state.lang, 'selfShufflingDialogue', state.user.nickname), 'moodShuffle', false, true);

    engine3D.playPlayerHandShuffle3D(() => {
      updateHUD();
      saveAccountState(state);
      showToast(t(state.lang, 'toastSelfShuffled'));
      setSatiDialogue(
        t(state.lang, 'selfShuffledDoneDialogue', state.user.nickname, state.remainingDeck.length),
        state.isPicking ? 'moodWaitPick' : 'moodDeckReady',
        false,
        false
      );
    });
  }

  document.getElementById('btn-self-shuffle')?.addEventListener('click', triggerPlayerSelfShuffle);
  document.getElementById('btn-self-shuffle-chat')?.addEventListener('click', triggerPlayerSelfShuffle);

  document.getElementById('btn-entry-mode-3')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.entryStartMode = '3';
    syncEntryModeUI();
  });
  document.getElementById('btn-entry-mode-10')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.entryStartMode = '10';
    syncEntryModeUI();
  });
  ['input-day', 'input-month', 'input-year'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', syncWednesdayPeriodUI);
  });
  document.getElementById('btn-wed-day')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.user.birthTime = '12:00';
    syncWednesdayPeriodUI();
  });
  document.getElementById('btn-wed-night')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.user.birthTime = '20:00';
    syncWednesdayPeriodUI();
  });
  document.getElementById('btn-ledger-daily-now')?.addEventListener('click', () => {
    SoundFX.playPick();
    state.entryStartMode = '3';
    state.activeSpreadPreset = 'daily_mindset_guidance';
    const qInput = document.getElementById('input-ledger-question');
    if (qInput) qInput.value = getSpread3PresetInfo('daily_mindset_guidance', state.lang).defaultQ;
    syncEntryModeUI();
  });

  function startSpread3DrawWithOptions(presetId, rawQ = '') {
    if (state.remainingDeck.length < 3) {
      showToast(t(state.lang, 'toastLowDeck'));
      document.getElementById('btn-reshuffle')?.classList.remove('hidden');
      return;
    }
    const presetInfo = getSpread3PresetInfo(presetId, state.lang);
    state.activeSpreadPreset = presetInfo.id;
    const trimmedRawQ = String(rawQ || '').trim();
    const cleanQ = trimmedRawQ || presetInfo.defaultQ;
    const pNew = detectTopicAndIntent(cleanQ, state.lastTopic);
    state.pendingDrawTopic = pNew.subDomain && pNew.subDomain !== 'general' ? pNew.subDomain : pNew.topic;
    state.pendingDrawIsExpand = false;
    state.sameSpreadFollowUpCount = 0;
    state.activeSpreadMode = '';
    state.pendingDrawQuestion = cleanQ;
    appendHistory(state.user.nickname, cleanQ, 'user');
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    enterPickingPhase(3, 'quick3');
    setSatiDialogue(t(state.lang, 'welcomeQuick3Dialogue', state.user.nickname, presetInfo.title, trimmedRawQ), 'moodWaitPick', false, false);
  }

  // Follow-up Draw Buttons
  document.getElementById('btn-draw-1').addEventListener('click', () => triggerFollowUpDraw(1, false, false));
  document.getElementById('btn-draw-3').addEventListener('click', () => {
    if (state.isPicking || state.isThinking || state.isAnimatingShuffle || state.isPlayerShuffling) return;
    const chatInputEl = document.getElementById('chat-input');
    const typedQ = chatInputEl?.value.trim() || '';
    if (!typedQ) {
      showToast(t(state.lang, 'toastNeedQuestionBeforeDraw'));
      chatInputEl?.focus();
      return;
    }
    if (state.remainingDeck.length < 3) {
      showToast(t(state.lang, 'toastLowDeck'));
      document.getElementById('btn-reshuffle')?.classList.remove('hidden');
      return;
    }
    SoundFX.playPick();
    const inferredPreset = inferSpread3PresetForQuestion(typedQ, 'past_present_future');
    startSpread3DrawWithOptions(inferredPreset, typedQ);
  });
  document.getElementById('btn-draw-10-opt').addEventListener('click', () => {
    if (state.isPicking || state.isThinking || state.isAnimatingShuffle || state.isPlayerShuffling) return;
    if (!state.natalCompleted && state.sessionMode === 'natal10') {
      if (state.remainingDeck.length < 10) {
        showToast(t(state.lang, 'toastLowDeck'));
        document.getElementById('btn-reshuffle')?.classList.remove('hidden');
        return;
      }
      SoundFX.playPick();
      state.activeSpreadMode = 'natal10';
      enterPickingPhase(10, 'initial');
      setSatiDialogue(t(state.lang, 'welcomeFirstDialogue', state.user.nickname), 'moodWaitPick', false, false);
      return;
    }
    if (state.remainingDeck.length < 10) {
      showToast(t(state.lang, 'toastLowDeck'));
      document.getElementById('btn-reshuffle')?.classList.remove('hidden');
      return;
    }
    const chatInputEl = document.getElementById('chat-input');
    const typedQ = chatInputEl?.value.trim() || '';
    const cleanQ = typedQ || t(state.lang, 'defaultFuture10Q');
    const pNew = detectTopicAndIntent(cleanQ, state.lastTopic);
    state.pendingDrawTopic = pNew.subDomain && pNew.subDomain !== 'general' ? pNew.subDomain : pNew.topic;
    state.pendingDrawIsExpand = false;
    state.sameSpreadFollowUpCount = 0;
    state.pendingDrawQuestion = cleanQ;
    appendHistory(state.user.nickname, cleanQ, 'user');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    SoundFX.playPick();
    state.activeSpreadMode = 'future10';
    enterPickingPhase(10, 'future10');
    setSatiDialogue(t(state.lang, 'waitPickFuture10Dialogue', state.user.nickname), 'moodWaitPick', false, false);
  });

  // Expand Previous Question Quick Draw Buttons
  document.getElementById('btn-expand-prev-1')?.addEventListener('click', () => triggerFollowUpDraw(1, false, true));
  document.getElementById('btn-expand-prev-3')?.addEventListener('click', () => triggerFollowUpDraw(3, false, true));

  document.getElementById('btn-calib-accurate')?.addEventListener('click', () => {
    SoundFX.playPick();
    recordCalibrationFeedback('accurate', '');
  });

  document.getElementById('btn-calib-inaccurate')?.addEventListener('click', () => {
    SoundFX.playPick();
    state._calibInputOpen = true;
    const wrap = document.getElementById('calib-reason-wrap');
    wrap?.classList.remove('hidden');
    document.getElementById('calib-reason-input')?.focus();
  });

  document.getElementById('btn-calib-submit')?.addEventListener('click', () => {
    SoundFX.playPick();
    const note = document.getElementById('calib-reason-input')?.value.trim() || '';
    recordCalibrationFeedback('inaccurate', note);
  });

  document.getElementById('btn-calib-cancel')?.addEventListener('click', () => {
    SoundFX.playPick();
    state._calibInputOpen = false;
    document.getElementById('calib-reason-wrap')?.classList.add('hidden');
  });

  document.getElementById('calib-reason-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-calib-submit')?.click();
    }
  });

  document.getElementById('btn-nudge-share')?.addEventListener('click', () => {
    document.getElementById('btn-live-share-reading')?.click();
  });
  document.getElementById('btn-nudge-support')?.addEventListener('click', () => {
    openSupportModal('post_accurate');
  });
  document.getElementById('btn-nudge-close')?.addEventListener('click', () => {
    state._showAccurateNudge = false;
    syncLiveCalibrationUI();
  });

  // Auto-grow multi-line chat input, IME-safe Enter-to-submit, and live draw button gate
  const chatInputField = document.getElementById('chat-input');
  chatInputField?.addEventListener('input', () => {
    autoResizeChatInput(chatInputField);
    updateDrawQuestionGateUI();
  });
  chatInputField?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      const form = document.getElementById('chat-form');
      if (form) {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    }
  });

  // Req 12: Reshuffle Full 78-Card Deck ONLY when 0-9 unused cards remain (remainingDeck.length <= 9)
  document.getElementById('btn-reshuffle').addEventListener('click', () => {
    if (state.remainingDeck.length > 9) {
      showToast(t(state.lang, 'toastResetLocked'));
      return;
    }
    state.deckCarryoverSummary = buildDeckCarryoverSummary(state, state.lang);
    state.deckResetAtIndex = state.chatHistory.length;
    state.lastTopic = 'general';
    state.lastReadingOffline = false;
    state.deckNumber += 1;
    state.remainingDeck = shuffleArray(buildFullDeck78());
    state.discardPile = [];
    state.activeSpread = [];
    state.activeSpreadTopic = '';
    state.activeSpreadMode = '';
    state.pendingDrawTopic = '';
    state.pendingDrawIsExpand = false;
    state.sameSpreadFollowUpCount = 0;
    state.pendingDrawQuestion = '';
    engine3D.tuckNatalSpreadAway3D();
    updateActiveStrip();
    updateHUD();
    startShuffleAndFan(() => {
      setSatiDialogue(
        t(state.lang, 'reshuffledDialogue', state.user.nickname),
        'moodDeckReady',
        true,
        false
      );
      renderSmartPromptChips();
      saveAccountState(state);
    });
  });

  // Unified Random Question Picker: Toggle 4 Categories Drawer, Pick Category -> Roll 1 of 19 Questions, Re-roll
  document.getElementById('btn-random-prompt-toggle')?.addEventListener('click', () => {
    if (state.isPicking || state.isThinking) return;
    SoundFX.playPick();
    state.randomPromptMenuOpen = !state.randomPromptMenuOpen;
    syncRandomPromptUI();
  });

  document.querySelectorAll('#preset-category-bar .preset-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      rollRandomQuestionForCategory(btn.dataset.cat || 'love');
    });
  });

  document.getElementById('btn-reroll-prompt')?.addEventListener('click', () => {
    rollRandomQuestionForCategory(state.selectedPresetCategory || 'love');
  });

  // Help Guide & Settings Gear Modals + Exit Table Flow (Req 4, 7, 9)
  document.getElementById('btn-guide-open')?.addEventListener('click', () => {
    SoundFX.playPick();
    openModal('modal-guide');
  });

  document.getElementById('btn-settings-open')?.addEventListener('click', () => {
    SoundFX.playPick();
    document.getElementById('exit-confirm-box')?.classList.add('hidden');
    const soundStatus = document.getElementById('settings-sound-status');
    if (soundStatus) {
      soundStatus.textContent = t(state.lang, SoundFX.muted ? 'settingsSoundOff' : 'settingsSoundOn');
    }
    syncReversedToggleUI();
    syncQualityModeUI();
    openModal('modal-settings');
  });

  document.getElementById('btn-exit-table-open')?.addEventListener('click', () => {
    SoundFX.playPick();
    document.getElementById('exit-confirm-box')?.classList.remove('hidden');
  });

  document.getElementById('btn-exit-table-cancel')?.addEventListener('click', () => {
    document.getElementById('exit-confirm-box')?.classList.add('hidden');
  });

  document.getElementById('btn-exit-table-confirm')?.addEventListener('click', async () => {
    SoundFX.playSeal();
    const usedCount = state.discardPile.length + state.activeSpread.length;
    if (state.chatHistory.length > 0 || state.natalCompleted) {
      const archiveId = String(state.activeSessionId || '').trim() || `sess_${Date.now().toString(36)}`;
      const archiveMode = state.natalCompleted ? 'natal10' : normalizeSessionMode(state.sessionMode);
      const archiveEntry = {
        id: archiveId,
        mode: archiveMode,
        endedAt: new Date().toISOString(),
        user: { ...state.user },
        natalCards: state.natalCards.map((c) => serializeSpreadCardMeta(c)),
        chatHistory: [...state.chatHistory],
        usedCount
      };
      const existingArchives = Array.isArray(state.sessionArchives) ? state.sessionArchives : [];
      if (!existingArchives.some((a) => a && a.id === archiveId)) {
        state.sessionArchives = [archiveEntry, ...existingArchives];
      }
    }
    if (state.natalCards.length === 10) {
      state.savedNatalCards = state.natalCards.map((c) => serializeSpreadCardMeta(c));
    }

    state.sessionActive = false;
    state.sessionMode = 'natal10';
    state.activeSessionId = '';
    state.isPicking = false;
    state.isThinking = false;
    resetSessionRuntimeState();
    state.discardPile = [];
    state.deckResetAtIndex = 0;
    state.deckCarryoverSummary = '';
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) {
      chatInputEl.value = '';
      autoResizeChatInput(chatInputEl);
    }
    state.remainingDeck = shuffleArray(buildFullDeck78());

    await saveAccountState(state);
    state.isGuestInstantTry = false;
    closeModal('modal-settings');
    document.getElementById('exit-confirm-box')?.classList.add('hidden');

    engine3D.clearDiscardPile3D?.();
    engine3D.clear3DCards?.();

    document.getElementById('top-hud').classList.add('hidden');
    document.getElementById('sati-speech-wrap').classList.add('hidden');
    document.getElementById('game-footer').classList.add('hidden');
    document.getElementById('clean-mode-bar').classList.add('hidden');
    document.getElementById('pregame-lang-bar')?.classList.remove('hidden');

    showToast(t(state.lang, 'toastSessionSavedExit'));
    await handleSelectEmailAccount(state.user.email || getOrCreateDeviceAccountId(), state.user.fullname, state.user.nickname);
  });

  // Chat Form Submit (Free unlimited reading via Backend Proxy + Thaksa Fallback)
  document.getElementById('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const q = input.value.trim();
    if (!q || state.isThinking) return;

    appendHistory(state.user.nickname, q, 'user');
    input.value = '';
    autoResizeChatInput(input);
    updateDrawQuestionGateUI();
    SoundFX.playPick();

    state.userContextFacts = extractUserContextFacts(state.chatHistory, state.userContextFacts, state.calibrationFeedback);
    const qProfile = detectTopicAndIntent(q, state.activeSpreadTopic || state.lastTopic);
    const qDomain = qProfile.subDomain && qProfile.subDomain !== 'general' ? qProfile.subDomain : qProfile.topic;
    const spreadDomain = state.activeSpreadTopic || '';
    const isNatalTableSpread = state.natalCards.length > 0 && (
      state.activeSpreadMode === 'natal10'
      || (state.activeSpread.length === 10 && state.activeSpread.every((c, idx) => c?.uid === state.natalCards[idx]?.uid))
    );
    const isFutureTableSpread = state.activeSpreadMode === 'future10' && state.activeSpread.length === 10;
    const isTopicSwitch = Boolean(
      !isNatalTableSpread &&
      !isFutureTableSpread &&
      state.activeSpread.length > 0 &&
      spreadDomain &&
      spreadDomain !== 'general' &&
      qDomain !== 'general' &&
      !qProfile.isElliptical &&
      qDomain !== spreadDomain
    );
    const isTableDomainShift = Boolean(
      (isNatalTableSpread || isFutureTableSpread) &&
      spreadDomain &&
      spreadDomain !== 'general' &&
      qDomain !== 'general' &&
      !qProfile.isElliptical &&
      qDomain !== spreadDomain
    );
    const isGeneralSpreadNewTopic = Boolean(
      state.activeSpread.length > 0 &&
      (!spreadDomain || spreadDomain === 'general') &&
      qDomain !== 'general' &&
      !qProfile.isElliptical
    );
    if (isGeneralSpreadNewTopic || isTableDomainShift || (isTopicSwitch && state.natalCards.length === 0)) {
      state.activeSpreadTopic = qDomain;
    }
    const refCards = (state.activeSpread.length > 0 && (!isTopicSwitch || state.natalCards.length === 0))
      ? state.activeSpread
      : (state.natalCards.length > 0 ? state.natalCards : state.activeSpread);
    const sourceWasNatal10 = state.natalCards.length > 0 && (state.activeSpread.length === 0 || isTopicSwitch);
    const topicSwitchedFrom = (isTopicSwitch && state.natalCards.length > 0) ? spreadDomain : '';
    const isSameSpreadFollowUp = Boolean(!isTopicSwitch && !isTableDomainShift && !isGeneralSpreadNewTopic && refCards.length > 0);
    if (isSameSpreadFollowUp) {
      state.sameSpreadFollowUpCount = (Number(state.sameSpreadFollowUpCount) || 0) + 1;
    } else {
      state.sameSpreadFollowUpCount = 0;
    }

    const isActiveFuture10 = Boolean(isFutureTableSpread && !sourceWasNatal10 && refCards.length === 10);
    let activePresetForSpread3 = state.activeSpreadPreset;
    if (!sourceWasNatal10 && !isActiveFuture10 && !isNatalTableSpread && refCards.length === 3 && (isGeneralSpreadNewTopic || (isTopicSwitch && state.natalCards.length === 0))) {
      activePresetForSpread3 = inferDynamicSpread3Lens(q, 'past_present_future');
      state.activeSpreadPreset = activePresetForSpread3;
    }
    const spread3Positions = !sourceWasNatal10 && !isActiveFuture10 && !isNatalTableSpread && refCards.length === 3
      ? getSpread3PresetInfo(activePresetForSpread3, state.lang).positions
      : null;
    state.lastTopic = qProfile.topic || state.lastTopic || 'general';
    state.isThinking = true;
    renderSmartPromptChips();
    setSatiDialogue(t(state.lang, 'loadingQuestionDialogue', state.user.nickname), 'moodLoadingThink', false, true);
    const streamCtrl = createSatiStreamHandler('moodLoadingThink');
    const reply = await requestSatiReading(state, q, refCards, false, {
      isFuture10: isActiveFuture10,
      ...(isActiveFuture10 ? { spreadPositions: getLocalizedFuture10Positions(state.lang) } : {}),
      ...(spread3Positions ? { spread3Preset: activePresetForSpread3, spreadPositions: spread3Positions } : {}),
      topicSwitchedFrom,
      isSameSpreadFollowUp,
      sameSpreadFollowUpDepth: state.sameSpreadFollowUpCount,
      onChunk: streamCtrl.onChunk
    });
    streamCtrl.stop();
    state.isThinking = false;
    setSatiDialogue(reply, 'moodDeep', true, false, {
      isNatal10: false,
      ...(isActiveFuture10 ? { isFuture10: true, spreadPositions: getLocalizedFuture10Positions(state.lang) } : {}),
      sourceWasNatal10,
      question: q,
      cards: refCards.map((c) => serializeSpreadCardMeta(c)),
      ...(spread3Positions ? {
        spread3Preset: activePresetForSpread3,
        spreadPositions: spread3Positions
      } : {})
    });
    recordDailyReadingStreak();
    trackGrowthEvent(state.isGuestInstantTry ? 'instant_try_done' : 'reading_done');
    updateHUD();
    renderSmartPromptChips();
    await saveAccountState(state);
  });

  // Full-Table Clean View
  function setCleanTableMode(clean) {
    state.uiHidden = clean;
    document.getElementById('top-ui-group').classList.toggle('hidden', clean);
    document.getElementById('game-footer').classList.toggle('hidden', clean);
    document.getElementById('clean-mode-bar').classList.toggle('hidden', !clean);
    document.getElementById('clean-pick-badge').classList.toggle('hidden', !state.isPicking);
  }

  document.getElementById('btn-hide-ui').addEventListener('click', () => {
    SoundFX.playPick();
    setCleanTableMode(true);
  });

  document.getElementById('btn-restore-ui').addEventListener('click', () => {
    SoundFX.playPick();
    setCleanTableMode(false);
  });

  // Collapse / Expand Bottom Action Dock
  document.getElementById('btn-toggle-dock').addEventListener('click', (e) => {
    state.dockCollapsed = !state.dockCollapsed;
    document.getElementById('action-dock').classList.toggle('hidden', state.dockCollapsed);
    e.target.textContent = t(state.lang, state.dockCollapsed ? 'btnShowDock' : 'btnHideDock');
  });

  // Collapse / Expand Dialogue Box & Tall Height Toggle
  document.getElementById('btn-toggle-dialogue').addEventListener('click', () => {
    setDialogueCollapsed(!state.dialogueCollapsed);
  });
  document.getElementById('btn-expand-dialogue')?.addEventListener('click', () => {
    SoundFX.playPick();
    setDialogueTall(!state.dialogueTall);
  });

  // 78-Card Gallery Modal (Chunked non-blocking rAF batching)
  const all78Cards = buildFullDeck78();
  let galleryRenderToken = 0;
  let galleryRafId = null;

  function cancelGalleryRender() {
    galleryRenderToken += 1;
    if (galleryRafId !== null && typeof window?.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(galleryRafId);
      galleryRafId = null;
    }
  }

  function renderGalleryGrid(filterSuit = state.currentGalleryFilter || 'ALL') {
    cancelGalleryRender();
    const token = galleryRenderToken;
    state.currentGalleryFilter = filterSuit;
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const list = filterSuit === 'ALL' ? all78Cards : all78Cards.filter((c) => c.suit === filterSuit);
    const CHUNK_SIZE = 8;
    let cursor = 0;

    const appendNextChunk = () => {
      if (token !== galleryRenderToken) return;
      const frag = document.createDocumentFragment();
      const end = Math.min(cursor + CHUNK_SIZE, list.length);
      const originTag = t(state.lang, 'galleryOriginTag');

      for (; cursor < end; cursor += 1) {
        const card = list[cursor];
        const dataUrl = getCardFrontDataURL(card);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'btn-slate chamfer-sm p-1.5 flex flex-col items-center text-center hover:border-[#d4af37] transition';

        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = card.name;
        img.decoding = 'async';
        img.className = 'w-full aspect-[2/3] object-contain mb-1.5 border border-[#d4af37]/40 rounded-[2px]';

        const titleEl = document.createElement('div');
        titleEl.className = 'text-[11px] font-medium text-[#f1ede4] truncate w-full';
        titleEl.textContent = getLocalizedCardShortName(card, state.lang);

        item.append(img, titleEl);
        item.addEventListener('click', () => openCardModal(card, originTag));
        frag.appendChild(item);
      }

      grid.appendChild(frag);

      if (cursor < list.length && token === galleryRenderToken) {
        if (typeof window?.requestAnimationFrame === 'function') {
          galleryRafId = window.requestAnimationFrame(appendNextChunk);
        } else {
          appendNextChunk();
        }
      } else {
        galleryRafId = null;
      }
    };

    appendNextChunk();
  }
  window.addEventListener('sati:rerender-gallery', () => renderGalleryGrid(state.currentGalleryFilter));
  document.getElementById('modal-gallery')?.addEventListener('close', cancelGalleryRender);

  document.getElementById('btn-deck-gallery').addEventListener('click', () => {
    if (document.getElementById('modal-settings')?.open) {
      closeModal('modal-settings');
    }
    document.querySelectorAll('.gallery-filter').forEach((b) => {
      const isAll = b.dataset.filter === 'ALL';
      b.classList.toggle('btn-gold', isAll);
      b.classList.toggle('btn-slate', !isAll);
    });
    openModal('modal-gallery');
    renderGalleryGrid('ALL');
  });

  document.querySelectorAll('.gallery-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.gallery-filter').forEach((b) => {
        b.classList.remove('btn-gold');
        b.classList.add('btn-slate');
      });
      btn.classList.remove('btn-slate');
      btn.classList.add('btn-gold');
      renderGalleryGrid(btn.dataset.filter);
    });
  });

  const POLARITY_BADGE_CLS = {
    favorable: 'bg-[#10b981]/15 text-[#6ee7b7] border border-[#10b981]/35',
    balanced: 'bg-[#d4af37]/15 text-[#f3d478] border border-[#d4af37]/35',
    caution: 'bg-[#fb7185]/15 text-[#fda4af] border border-[#fb7185]/35'
  };

  const NATAL_TONE_I18N_KEY = {
    favorable: 'natalToneFavorable',
    balanced: 'natalToneBalanced',
    caution: 'natalToneCaution'
  };

  // Natal 10 Cards Drawer Modal (Artwork + Personalized Destiny Links)
  document.getElementById('btn-natal-drawer').addEventListener('click', () => {
    const lang = state.lang;
    const insight = buildNatalDrawerInsight(state.user, state.natalCards, lang);

    const subEl = document.getElementById('natal-summary-sub');
    if (subEl) subEl.textContent = insight.overview.subtitle;

    const overviewBox = document.getElementById('natal-destiny-summary');
    if (overviewBox) {
      overviewBox.innerHTML = '';
      const heading = document.createElement('div');
      heading.className = 'text-xs font-semibold text-[#f3d266]';
      heading.textContent = t(lang, 'natalOverviewTitle');
      overviewBox.appendChild(heading);

      if (insight.overview.profileBadges.length > 0) {
        const badgesWrap = document.createElement('div');
        badgesWrap.className = 'flex flex-wrap gap-1.5';
        insight.overview.profileBadges.forEach((badgeTxt) => {
          const chip = document.createElement('span');
          chip.className = 'text-[11px] px-2 py-0.5 bg-[#240b1a]/85 border border-[#d4af37]/35 text-[#f4efe6] chamfer-sm leading-snug';
          chip.textContent = badgeTxt;
          badgesWrap.appendChild(chip);
        });
        overviewBox.appendChild(badgesWrap);
      }

      if (insight.overview.highlights.length > 0) {
        const hlList = document.createElement('ul');
        hlList.className = 'space-y-1 text-[11px] text-[#e7decb] leading-relaxed pl-3 list-disc';
        insight.overview.highlights.forEach((hl) => {
          const li = document.createElement('li');
          li.textContent = hl;
          hlList.appendChild(li);
        });
        overviewBox.appendChild(hlList);
      }
    }

    const list = document.getElementById('natal-list');
    list.innerHTML = '';
    insight.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'p-2.5 sm:p-3 bg-[#170712]/85 border border-[#d4af37]/30 hover:border-[#d4af37]/70 chamfer-sm flex items-start gap-3 transition';

      const artBtn = document.createElement('button');
      artBtn.type = 'button';
      artBtn.className = 'shrink-0 flex flex-col items-center gap-1 group cursor-pointer';
      artBtn.title = item.cardLabel;
      artBtn.addEventListener('click', () => {
        openCardModal(item.card, t(lang, 'pickOrderPos', item.index + 1, item.posLabel));
      });

      const img = document.createElement('img');
      img.src = getCardFrontDataURL(item.card);
      img.alt = item.cardLabel;
      img.className = `w-16 sm:w-20 aspect-[2/3] object-cover border border-[#d4af37]/55 rounded-[2px] shadow-md bg-[#09040a] group-hover:border-[#f3d266] transition${item.card?.reversed ? ' rotate-180' : ''}`;

      const numBadge = document.createElement('span');
      numBadge.className = 'text-[10px] font-semibold text-[#d4af37]';
      numBadge.textContent = `#${item.index + 1}`;

      artBtn.append(img, numBadge);

      const body = document.createElement('div');
      body.className = 'flex-1 min-w-0';

      const topRow = document.createElement('div');
      topRow.className = 'flex flex-wrap items-center justify-between gap-1.5';

      const titleEl = document.createElement('div');
      titleEl.className = 'text-xs sm:text-sm font-medium text-[#f3d266] leading-snug';
      titleEl.textContent = t(lang, 'natalCardItemFmt', item.index, item.posLabel, item.cardLabel);

      const tonePill = document.createElement('span');
      tonePill.className = `text-[10px] px-1.5 py-0.5 leading-none shrink-0 ${POLARITY_BADGE_CLS[item.tone] || POLARITY_BADGE_CLS.balanced}`;
      tonePill.textContent = t(lang, NATAL_TONE_I18N_KEY[item.tone] || 'natalToneBalanced');

      topRow.append(titleEl, tonePill);

      const meaningEl = document.createElement('div');
      meaningEl.className = 'text-xs text-[#e7decb] leading-relaxed mt-1';
      meaningEl.textContent = item.meaning;

      const destinyBox = document.createElement('div');
      destinyBox.className = 'mt-2 px-2.5 py-1.5 bg-[#240b1a]/80 border-l-2 border-[#d4af37] text-[11.5px] leading-relaxed text-[#f4efe6]';

      const linkLabel = document.createElement('span');
      linkLabel.className = 'font-semibold text-[#f3d266] mr-1';
      linkLabel.textContent = t(lang, 'natalDestinyLinkLabel');

      const linkText = document.createElement('span');
      linkText.textContent = item.destinySummary;

      destinyBox.append(linkLabel, linkText);
      body.append(topRow, meaningEl, destinyBox);
      row.append(artBtn, body);
      list.appendChild(row);
    });

    openModal('modal-natal');
  });

  function createCardThumbTile(item, lang, isWideGrid = false) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const baseBorder = item.isCited
      ? 'border-[#d4af37]/75 bg-[#182042]/90'
      : 'border-[#4d5785]/45 bg-[#0e1226]/80 opacity-85 hover:opacity-100';
    btn.className = `${isWideGrid ? 'w-full' : 'w-24 sm:w-28 shrink-0'} p-1.5 border ${baseBorder} hover:border-[#d4af37] hover:-translate-y-0.5 transition-all flex flex-col items-center text-center gap-1 cursor-pointer`;
    btn.title = item.title;

    const img = document.createElement('img');
    img.src = getCardFrontDataURL(item.card);
    img.alt = item.title;
    img.className = `${isWideGrid ? 'w-12 sm:w-14' : 'w-14 sm:w-16'} aspect-[2/3] object-cover border border-[#d4af37]/40 bg-[#efe5d2]${item.card?.reversed ? ' rotate-180' : ''}`;

    const posEl = document.createElement('span');
    posEl.className = 'text-[10px] text-[#d4af37] font-semibold leading-tight line-clamp-2';
    posEl.textContent = item.posLabel;

    const nameEl = document.createElement('span');
    nameEl.className = 'text-[11px] text-[#f1ede4] font-medium leading-tight line-clamp-2';
    const orientBadge = formatCardOrientationBadge(item.card, lang);
    nameEl.textContent = orientBadge
      ? `${getLocalizedCardShortName(item.card, lang)} ${orientBadge}`
      : getLocalizedCardShortName(item.card, lang);

    const pill = document.createElement('span');
    pill.className = `text-[9.5px] px-1.5 py-0.5 leading-none ${POLARITY_BADGE_CLS[item.polarity] || POLARITY_BADGE_CLS.balanced}`;
    pill.textContent = item.polarityLabel;

    btn.append(img, posEl, nameEl, pill);
    if (isWideGrid && item.isCited) {
      const tag = document.createElement('span');
      tag.className = 'text-[9px] text-[#f3d478] uppercase tracking-wide';
      tag.textContent = t(lang, 'breakdownCitedTag');
      btn.appendChild(tag);
    }
    btn.addEventListener('click', () => openCardModal(item.card, item.posLabel));
    return btn;
  }

  function createReasonRow(item, lang) {
    const cardBox = document.createElement('div');
    cardBox.className = 'p-2.5 bg-[#10152b]/90 border border-[#d4af37]/25 space-y-1.5';

    const hdr = document.createElement('div');
    hdr.className = 'flex flex-wrap items-center justify-between gap-2';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'text-left text-xs font-semibold text-[#f1ede4] hover:text-[#d4af37] underline decoration-[#d4af37]/35 cursor-pointer';
    const orientBadge = formatCardOrientationBadge(item.card, lang);
    titleBtn.textContent = orientBadge
      ? `${item.posLabel} — ${item.title} ${orientBadge}`
      : `${item.posLabel} — ${item.title}`;
    titleBtn.addEventListener('click', () => openCardModal(item.card, item.posLabel));

    const badge = document.createElement('span');
    badge.className = `text-[10px] px-1.5 py-0.5 leading-none ${POLARITY_BADGE_CLS[item.polarity] || POLARITY_BADGE_CLS.balanced}`;
    badge.textContent = item.polarityLabel;
    hdr.append(titleBtn, badge);

    const addField = (label, val, accentClass = 'text-[#c5c7d4]') => {
      if (!val) return;
      const p = document.createElement('p');
      p.className = `text-[11.5px] leading-relaxed ${accentClass}`;
      const lbl = document.createElement('span');
      lbl.className = 'font-semibold text-[#d4af37]/90 mr-1';
      lbl.textContent = label;
      p.append(lbl, document.createTextNode(val));
      cardBox.appendChild(p);
    };

    cardBox.appendChild(hdr);
    addField(t(lang, 'breakdownLabelCore'), item.coreMeaning);
    if (item.topicMeaning && item.topicMeaning !== item.coreMeaning) {
      addField(`${item.topicFocusLabel}:`, item.topicMeaning, 'text-[#e9e4d7]');
    }
    addField(t(lang, 'breakdownLabelWhy'), item.whyReason, 'text-[#f1ede4]');
    addField(t(lang, 'breakdownLabelAdvice'), item.advice, 'text-[#f3d478]');
    return cardBox;
  }

  function renderBreakdownPanel(container, breakdown, lang) {
    container.innerHTML = '';

    // Part 1: Visual Card Flow / Full Spread Strip
    const sec1 = document.createElement('div');
    sec1.className = 'space-y-2';
    const h1 = document.createElement('div');
    h1.className = 'text-[11px] font-semibold text-[#d4af37] tracking-wide';
    h1.textContent = t(lang, 'breakdownPart1Title');
    sec1.appendChild(h1);

    const cardsToShow = breakdown.fullSpreadCards.length > 0 ? breakdown.fullSpreadCards : breakdown.primaryCards;
    if (cardsToShow.length > 3) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-5 gap-2';
      cardsToShow.forEach((item) => grid.appendChild(createCardThumbTile(item, lang, true)));
      sec1.appendChild(grid);
    } else {
      const strip = document.createElement('div');
      strip.className = 'flex flex-wrap items-center gap-2';
      cardsToShow.forEach((item, idx) => {
        if (idx > 0) {
          const arrow = document.createElement('span');
          arrow.className = 'text-[#d4af37] text-sm font-bold px-0.5 select-none';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '→';
          strip.appendChild(arrow);
        }
        strip.appendChild(createCardThumbTile(item, lang, false));
      });
      sec1.appendChild(strip);
    }
    container.appendChild(sec1);

    // Part 2: Card-to-Card Synergy & Question Link
    if (breakdown.connectionText) {
      const sec2 = document.createElement('div');
      sec2.className = 'space-y-1.5';
      const h2 = document.createElement('div');
      h2.className = 'text-[11px] font-semibold text-[#d4af37] tracking-wide';
      h2.textContent = t(lang, 'breakdownPart2Title');
      const box = document.createElement('div');
      box.className = 'p-2.5 bg-[#121730]/85 border-l-2 border-[#d4af37] text-xs text-[#f1ede4] leading-relaxed whitespace-pre-line';
      box.textContent = breakdown.connectionText;
      sec2.append(h2, box);
      container.appendChild(sec2);
    }

    // Part 3: Per-Card Detailed Meaning & Why It Fits
    const sec3 = document.createElement('div');
    sec3.className = 'space-y-2';
    const h3 = document.createElement('div');
    h3.className = 'text-[11px] font-semibold text-[#d4af37] tracking-wide';
    h3.textContent = t(lang, 'breakdownPart3Title');
    sec3.appendChild(h3);

    breakdown.primaryCards.forEach((item) => sec3.appendChild(createReasonRow(item, lang)));

    const extraCards = breakdown.fullSpreadCards.filter((item) => !item.isCited);
    if (extraCards.length > 0) {
      const details = document.createElement('details');
      details.className = 'pt-1';
      const summary = document.createElement('summary');
      summary.className = 'text-[11px] text-[#d4af37] cursor-pointer hover:underline select-none py-1';
      summary.textContent = t(lang, 'breakdownOtherNatalToggle', extraCards.length);
      const inner = document.createElement('div');
      inner.className = 'space-y-2 mt-2';
      extraCards.forEach((item) => inner.appendChild(createReasonRow(item, lang)));
      details.append(summary, inner);
      sec3.appendChild(details);
    }
    container.appendChild(sec3);
  }

  // Discard Pile Inspector (Req 10)
  function openDiscardModal() {
    SoundFX.playPick();
    const lang = state.lang;
    const discardCards = hydrateDeckCards(state.discardPile || []);
    const remCount = state.remainingDeck.length;
    const subEl = document.getElementById('discard-summary-sub');
    const grid = document.getElementById('discard-grid');
    if (subEl) subEl.textContent = t(lang, 'discardSummaryFmt', discardCards.length, remCount);
    if (grid) {
      grid.innerHTML = '';
      if (discardCards.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'col-span-full text-center text-xs text-[#a6a8b8] py-6';
        empty.textContent = t(lang, 'discardEmpty');
        grid.appendChild(empty);
      } else {
        discardCards.forEach((card, idx) => {
          const dataUrl = getCardFrontDataURL(card);
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'btn-slate chamfer-sm p-1.5 flex flex-col items-center text-center hover:border-[#d4af37] transition cursor-pointer';
          const title = getLocalizedCardShortName(card, lang);
          item.innerHTML = `<img src="${dataUrl}" class="w-full aspect-[2/3] object-contain mb-1 border border-[#d4af37]/40 rounded-[2px]${card.reversed ? ' rotate-180' : ''}" alt="${card.name}" /><div class="text-[10px] text-[#d4af37]">#${idx + 1}</div><div class="text-[11px] font-medium text-[#f1ede4] truncate w-full">${title}</div>`;
          item.addEventListener('click', () => openCardModal(card, `#${idx + 1} · ${t(lang, 'modalDiscardTitle')}`));
          grid.appendChild(item);
        });
      }
    }
    if (document.getElementById('modal-settings')?.open) {
      closeModal('modal-settings');
    }
    openModal('modal-discard');
  }

  document.getElementById('btn-discard-pile')?.addEventListener('click', openDiscardModal);

  function syncShareFormatUI() {
    const isStory = state.shareCardFormat === 'story9x16';
    const btnStd = document.getElementById('btn-share-fmt-standard');
    const btnStory = document.getElementById('btn-share-fmt-story');
    if (btnStd) {
      btnStd.setAttribute('aria-pressed', !isStory ? 'true' : 'false');
      btnStd.classList.toggle('btn-gold', !isStory);
      btnStd.classList.toggle('btn-slate', isStory);
      btnStd.classList.toggle('font-semibold', !isStory);
    }
    if (btnStory) {
      btnStory.setAttribute('aria-pressed', isStory ? 'true' : 'false');
      btnStory.classList.toggle('btn-gold', isStory);
      btnStory.classList.toggle('btn-slate', !isStory);
      btnStory.classList.toggle('font-semibold', isStory);
    }
  }

  function canUseNativeFileShare() {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
        return false;
      }
      const probeFile = new File([new Uint8Array([137, 80, 78, 71])], 'sati-probe.png', { type: 'image/png' });
      return Boolean(navigator.canShare({ files: [probeFile] }));
    } catch {
      return false;
    }
  }

  function syncShareActionButtonsForDevice() {
    const supportsFileShare = canUseNativeFileShare();
    const nativeBtn = document.getElementById('btn-native-share-png');
    const downloadBtn = document.getElementById('btn-download-share-png');
    const fbBtn = document.getElementById('btn-share-facebook');
    const hintEl = document.getElementById('share-platform-hint');

    if (nativeBtn) {
      nativeBtn.classList.toggle('hidden', !supportsFileShare);
      nativeBtn.classList.toggle('flex', supportsFileShare);
    }
    if (downloadBtn) {
      downloadBtn.classList.toggle('btn-gold', !supportsFileShare);
      downloadBtn.classList.toggle('btn-slate', supportsFileShare);
    }
    if (fbBtn) {
      fbBtn.classList.toggle('hidden', supportsFileShare);
      fbBtn.classList.toggle('flex', !supportsFileShare);
    }
    if (hintEl) {
      const hintKey = supportsFileShare ? 'sharePlatformHintMobile' : 'sharePlatformHintDesktop';
      hintEl.setAttribute('data-i18n', hintKey);
      hintEl.textContent = t(state.lang, hintKey);
    }
  }

  // Share Reading PNG Card Preview & Save/Share Actions (Req 2)
  async function openSharePreview({ entry, question, breakdown, user, timestamp }) {
    if (!entry) return;
    lastShareContext = { entry, question, breakdown, user, timestamp };
    SoundFX.playPick();
    syncShareFormatUI();
    syncShareActionButtonsForDevice();
    const topCardUid = resolveTopCardUidForShare({ entry, breakdown });
    const shareUrl = buildLocalInviteUrl(
      topCardUid,
      state.shareCardFormat === 'story9x16' ? 'story' : 'share'
    );
    trackGrowthEvent('share_open');
    const dataUrl = await generateReadingShareCardDataURL({
      entry,
      question,
      breakdown,
      user: user || state.user,
      lang: state.lang,
      timestamp: timestamp || entry.createdAt || new Date().toISOString(),
      format: state.shareCardFormat || 'standard',
      shareUrl
    });
    if (!dataUrl) return;
    state.lastShareDataUrl = dataUrl;
    const imgEl = document.getElementById('share-preview-img');
    if (imgEl) imgEl.src = dataUrl;
    openModal('modal-share-preview');
  }

  document.getElementById('btn-share-fmt-standard')?.addEventListener('click', () => {
    if (state.shareCardFormat === 'standard') return;
    state.shareCardFormat = 'standard';
    if (lastShareContext) openSharePreview(lastShareContext);
  });

  document.getElementById('btn-share-fmt-story')?.addEventListener('click', () => {
    if (state.shareCardFormat === 'story9x16') return;
    state.shareCardFormat = 'story9x16';
    if (lastShareContext) openSharePreview(lastShareContext);
  });

  function triggerSharePngDownload(dataUrl) {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    const prefix = state.shareCardFormat === 'story9x16' ? 'sati-story' : 'sati-reading';
    a.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  }

  async function shareLinkToFacebook() {
    if (!lastShareContext) return;
    SoundFX.playPick();
    const topCardUid = resolveTopCardUidForShare(lastShareContext);
    const inviteUrl = buildLocalInviteUrl(topCardUid, 'fb_share', 'facebook');
    const cardTitle = resolveTopCardTitleForShare(lastShareContext, state.lang);
    const caption = t(state.lang, 'shareSocialCaptionFmt', cardTitle, inviteUrl);
    await copyTextToClipboard(caption);
    trackGrowthEvent('share_download', { shareType: 'facebook' });
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}&quote=${encodeURIComponent(caption)}`;
    window.open?.(fbUrl, '_blank', 'noopener,noreferrer');
    showToast(t(state.lang, 'toastFacebookShareOpened'));
  }

  document.getElementById('btn-share-facebook')?.addEventListener('click', () => {
    shareLinkToFacebook();
  });

  document.getElementById('btn-download-share-png')?.addEventListener('click', () => {
    if (!state.lastShareDataUrl) return;
    triggerSharePngDownload(state.lastShareDataUrl);
    showToast(t(state.lang, 'toastShareSaved'));
    trackGrowthEvent('share_download', { shareType: 'download' });
  });

  document.getElementById('btn-native-share-png')?.addEventListener('click', async () => {
    if (!state.lastShareDataUrl) return;
    const topCardUid = resolveTopCardUidForShare(lastShareContext);
    const inviteUrl = buildLocalInviteUrl(
      topCardUid,
      state.shareCardFormat === 'story9x16' ? 'story' : 'share'
    );
    const cardTitle = resolveTopCardTitleForShare(lastShareContext, state.lang);
    const caption = t(state.lang, 'shareSocialCaptionFmt', cardTitle, inviteUrl);
    await copyTextToClipboard(caption);
    try {
      const blobRes = await fetch(state.lastShareDataUrl);
      const blob = await blobRes.blob();
      const prefix = state.shareCardFormat === 'story9x16' ? 'sati-story' : 'sati-reading';
      const file = new File([blob], `${prefix}-${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: t(state.lang, 'pageTitle'),
          text: caption,
          files: [file]
        });
        trackGrowthEvent('share_download', { shareType: 'native_share' });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    document.getElementById('btn-download-share-png')?.click();
  });

  document.getElementById('btn-copy-invite-link')?.addEventListener('click', async () => {
    SoundFX.playPick();
    const topCardUid = resolveTopCardUidForShare(lastShareContext);
    const inviteUrl = buildLocalInviteUrl(topCardUid, 'invite');
    const copied = await copyTextToClipboard(inviteUrl);
    if (copied) {
      showToast(t(state.lang, 'toastInviteCopied'));
      trackGrowthEvent('copy_invite');
    }
  });

  // Render Chat History Messages List (works for live session & past timestamped archive sessions)
  function renderChatEntriesIntoList(listEl, chatEntries, contextState, timestampHint = '') {
    listEl.innerHTML = '';
    const lang = state.lang;
    let lastUserQuestion = '';
    const detailToggleButtons = [];

    (chatEntries || []).forEach((entry) => {
      const row = document.createElement('div');
      const isSati = isSatiEntry(entry);
      row.className = `p-2.5 border ${isSati ? 'border-[#d4af37]/30 bg-[#141933]/70' : 'border-[#4d5785]/40 bg-[#0b0d19]/80'}`;

      if (!isSati && !entry.isDrawAction && !entry.isExpandAction) {
        lastUserQuestion = entry.text || '';
      }
      const capturedQ = lastUserQuestion;

      const spk = document.createElement('div');
      spk.className = `flex items-center justify-between gap-2 text-xs font-semibold ${isSati ? 'text-[#d4af37]' : 'text-[#9dd2ff]'} mb-1`;
      const spkName = document.createElement('span');
      spkName.textContent = isSati ? t(lang, 'satiSpeaker') : entry.speaker;
      spk.appendChild(spkName);
      if (entry.createdAt) {
        const tsEl = document.createElement('span');
        tsEl.className = 'text-[10px] font-normal text-[#8d90a3]';
        tsEl.textContent = formatShareTimestamp(entry.createdAt, lang);
        spk.appendChild(tsEl);
      }
      const body = document.createElement('div');
      body.className = 'text-xs text-[#f1ede4] leading-relaxed whitespace-pre-line';
      body.textContent = entry.text;
      row.append(spk, body);

      if (isSati) {
        const breakdown = buildReadingBreakdown(entry, capturedQ, contextState, all78Cards);
        if (breakdown.isReading) {
          const footer = document.createElement('div');
          footer.className = 'flex flex-wrap items-center justify-end gap-2 mt-2';

          const shareBtn = document.createElement('button');
          shareBtn.type = 'button';
          shareBtn.className = 'btn-slate chamfer-sm px-2.5 py-0.5 text-[11px] text-[#f1ede4] hover:border-[#f3d266] cursor-pointer';
          shareBtn.textContent = t(lang, 'btnShareReading');
          shareBtn.addEventListener('click', () => openSharePreview({
            entry,
            question: capturedQ || entry?.meta?.question || '',
            breakdown,
            user: contextState.user,
            timestamp: entry.createdAt || timestampHint
          }));

          // Req 5: Replace "⋯" with "รายละเอียดเพิ่มเติม" while retaining .btn-history-dots hook
          const dotsBtn = document.createElement('button');
          dotsBtn.type = 'button';
          dotsBtn.className = 'btn-history-dots chamfer-sm px-2.5 py-0.5 border border-[#d4af37]/50 bg-[#0b0d19]/85 text-[#f3d266] hover:bg-[#d4af37]/20 hover:border-[#d4af37] transition-colors text-[11px] font-medium cursor-pointer';
          dotsBtn.textContent = t(lang, 'btnMoreDetails');
          dotsBtn.title = t(lang, 'btnCardBreakdownOpen');
          dotsBtn.setAttribute('aria-label', t(lang, 'btnCardBreakdownOpen'));
          dotsBtn.setAttribute('aria-expanded', 'false');

          const panel = document.createElement('div');
          panel.className = 'hidden mt-2.5 pt-3 border-t border-[#d4af37]/25 space-y-3 bg-[#090b16]/85 p-3';

          let rendered = false;
          const toggleFn = (forceOpen = null) => {
            if (!rendered) {
              renderBreakdownPanel(panel, breakdown, state.lang);
              rendered = true;
            }
            const willOpen = forceOpen !== null ? forceOpen : panel.classList.contains('hidden');
            panel.classList.toggle('hidden', !willOpen);
            dotsBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            dotsBtn.textContent = t(state.lang, willOpen ? 'btnHideDetails' : 'btnMoreDetails');
            const tip = t(state.lang, willOpen ? 'btnCardBreakdownClose' : 'btnCardBreakdownOpen');
            dotsBtn.title = tip;
            dotsBtn.setAttribute('aria-label', tip);
            dotsBtn.classList.toggle('bg-[#d4af37]/20', willOpen);
            dotsBtn.classList.toggle('border-[#d4af37]', willOpen);
          };
          dotsBtn.addEventListener('click', () => toggleFn());
          detailToggleButtons.push({ entry, toggleFn, row });

          const calibBadge = document.createElement('button');
          calibBadge.type = 'button';
          const entryCalib = entry?.meta?.calibration || null;
          calibBadge.className = `btn-slate chamfer-sm px-2 py-0.5 text-[10.5px] cursor-pointer ${entryCalib?.verdict === 'inaccurate' ? 'border-[#fda4af] text-[#fda4af]' : entryCalib?.verdict === 'accurate' ? 'border-[#6ee7b7] text-[#6ee7b7]' : 'text-[#c5c7d4]'}`;
          calibBadge.textContent = entryCalib
            ? (entryCalib.verdict === 'inaccurate' ? t(lang, 'calibSavedInaccurate') : t(lang, 'calibSavedAccurate'))
            : t(lang, 'btnCalibAccurate');
          calibBadge.addEventListener('click', () => {
            recordCalibrationFeedback('accurate', '', entry);
            calibBadge.textContent = t(state.lang, 'calibSavedAccurate');
          });

          footer.append(calibBadge, shareBtn, dotsBtn);
          row.append(footer, panel);
        }
      }

      listEl.appendChild(row);
    });
    return detailToggleButtons;
  }

  function formatArchiveDayHeading(dateKey, sampleEndedAt, lang) {
    if (!dateKey || dateKey === 'unknown') return '-';
    if (sampleEndedAt) {
      try {
        const dt = new Date(sampleEndedAt);
        if (!Number.isNaN(dt.getTime())) {
          const locale = lang === 'en' ? 'en-US' : lang === 'zh' ? 'zh-CN' : 'th-TH';
          return dt.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
        }
      } catch {
        // fallback below
      }
    }
    return dateKey;
  }

  function createTwoStepConfirmControl({
    triggerLabel,
    confirmLabel,
    cancelLabel,
    triggerClass = 'btn-slate border-[#fb7185]/45 text-[#fda4af] hover:bg-[#fb7185]/15 chamfer-sm px-2.5 py-1 text-[11px] cursor-pointer',
    onConfirm
  }) {
    const wrap = document.createElement('div');
    wrap.className = 'inline-flex items-center gap-1.5 shrink-0';

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = triggerClass;
    triggerBtn.textContent = triggerLabel;

    const confirmBox = document.createElement('div');
    confirmBox.className = 'hidden inline-flex items-center gap-1';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'bg-[#be123c] hover:bg-[#e11d48] text-white chamfer-sm px-2.5 py-1 text-[11px] font-semibold cursor-pointer';
    confirmBtn.textContent = confirmLabel;

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-slate chamfer-sm px-2 py-1 text-[11px] cursor-pointer';
    cancelBtn.textContent = cancelLabel;

    triggerBtn.addEventListener('click', () => {
      SoundFX.playPick();
      triggerBtn.classList.add('hidden');
      confirmBox.classList.remove('hidden');
    });
    cancelBtn.addEventListener('click', () => {
      SoundFX.playPick();
      confirmBox.classList.add('hidden');
      triggerBtn.classList.remove('hidden');
    });
    confirmBtn.addEventListener('click', async () => {
      SoundFX.playSeal();
      confirmBtn.disabled = true;
      await onConfirm();
    });

    confirmBox.append(confirmBtn, cancelBtn);
    wrap.append(triggerBtn, confirmBox);
    return { wrap, triggerBtn, confirmBtn };
  }

  async function persistUpdatedArchives(nextArchives) {
    state.sessionArchives = nextArchives;
    if (pendingSavedRecord) {
      pendingSavedRecord.sessionArchives = nextArchives;
    }
    if (state.screen === 'ledger') {
      const targetEmail = String(pendingSavedRecord?.user?.email || state.user?.email || '').trim().toLowerCase();
      if (targetEmail) {
        const nextRec = {
          ...(pendingSavedRecord || buildStoragePayload(state)),
          user: pendingSavedRecord?.user || state.user,
          sessionArchives: nextArchives
        };
        pendingSavedRecord = nextRec;
        await saveRawAccountRecord(targetEmail, nextRec);
      }
      const savedNatal = hydrateDeckCards(pendingSavedRecord?.savedNatalCards || pendingSavedRecord?.natalCards || state.savedNatalCards || []);
      const returningBox = document.getElementById('returning-natal-box');
      const infoEl = document.getElementById('returning-natal-info');
      const ledgerHistBtn = document.getElementById('btn-ledger-history');
      if (savedNatal.length === 10 && pendingSavedRecord?.user) {
        const tempUser = { ...pendingSavedRecord.user };
        computeNatalProfile(tempUser);
        if (infoEl) infoEl.textContent = t(state.lang, 'returningNatalInfo', pendingSavedRecord.user.nickname || '', tempUser.birthCard, nextArchives.length);
      } else if (infoEl) {
        infoEl.textContent = t(state.lang, 'btnLedgerHistory', nextArchives.length);
      }
      if (ledgerHistBtn) {
        ledgerHistBtn.classList.toggle('hidden', nextArchives.length === 0);
        ledgerHistBtn.textContent = t(state.lang, 'btnLedgerHistory', nextArchives.length);
      }
      if (returningBox && savedNatal.length < 10 && nextArchives.length === 0) {
        returningBox.classList.add('hidden');
      }
      return;
    }
    await saveAccountState(state);
  }

  function renderArchivesView() {
    const view = document.getElementById('archive-list-view');
    if (!view) return;
    view.innerHTML = '';
    const lang = state.lang;
    const archives = state.sessionArchives || [];

    if (archives.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-center text-xs text-[#a6a8b8] py-8';
      empty.textContent = t(lang, 'archiveEmpty');
      view.appendChild(empty);
      return;
    }

    const groups = groupArchivesByDate(archives);

    const toolbar = document.createElement('div');
    toolbar.className = 'flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d4af37]/25';

    const summaryEl = document.createElement('div');
    summaryEl.className = 'text-xs font-medium text-[#d6cfc2]';
    summaryEl.textContent = t(lang, 'archiveSummaryFmt', archives.length, groups.length);

    const deleteAllCtrl = createTwoStepConfirmControl({
      triggerLabel: t(lang, 'btnDeleteAllArchives'),
      confirmLabel: t(lang, 'btnConfirmDeleteAllArchives'),
      cancelLabel: t(lang, 'btnCancelDelete'),
      triggerClass: 'btn-slate border-[#fb7185]/60 text-[#fda4af] hover:bg-[#be123c]/25 chamfer-sm px-2.5 py-1 text-[11px] font-semibold cursor-pointer',
      onConfirm: async () => {
        await persistUpdatedArchives(deleteAllArchives());
        renderArchivesView();
        showToast(t(state.lang, 'toastDeletedAllArchives'));
      }
    });
    deleteAllCtrl.triggerBtn.id = 'btn-delete-all-archives';

    toolbar.append(summaryEl, deleteAllCtrl.wrap);
    view.appendChild(toolbar);

    groups.forEach((grp) => {
      const dayLabel = formatArchiveDayHeading(grp.dateKey, grp.sessions[0]?.endedAt, lang);
      const daySection = document.createElement('div');
      daySection.className = 'space-y-2';
      daySection.dataset.archiveDate = grp.dateKey;

      const dayHeader = document.createElement('div');
      dayHeader.className = 'flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[#240b1a]/85 border border-[#d4af37]/30';

      const dayTitleWrap = document.createElement('div');
      dayTitleWrap.className = 'flex items-center gap-2 min-w-0';

      const dayTitle = document.createElement('span');
      dayTitle.className = 'text-xs font-semibold text-[#f3d266]';
      dayTitle.textContent = dayLabel;

      const dayCount = document.createElement('span');
      dayCount.className = 'text-[10.5px] text-[#c5c7d4]';
      dayCount.textContent = `· ${t(lang, 'archiveDayCountFmt', grp.sessions.length)}`;
      dayTitleWrap.append(dayTitle, dayCount);

      const deleteDayCtrl = createTwoStepConfirmControl({
        triggerLabel: t(lang, 'btnDeleteDayArchives'),
        confirmLabel: t(lang, 'btnConfirmDeleteDayArchives'),
        cancelLabel: t(lang, 'btnCancelDelete'),
        triggerClass: 'btn-slate border-[#fb7185]/45 text-[#fda4af] hover:bg-[#fb7185]/15 chamfer-sm px-2 py-0.5 text-[10.5px] cursor-pointer',
        onConfirm: async () => {
          const next = deleteArchivesByDateKey(state.sessionArchives, grp.dateKey);
          await persistUpdatedArchives(next);
          renderArchivesView();
          showToast(t(state.lang, 'toastDeletedDayArchives', dayLabel));
        }
      });
      deleteDayCtrl.triggerBtn.classList.add('btn-delete-archive-day');

      dayHeader.append(dayTitleWrap, deleteDayCtrl.wrap);
      daySection.appendChild(dayHeader);

      grp.sessions.forEach((sess) => {
        const card = document.createElement('div');
        card.className = 'p-3 bg-[#170712]/90 border border-[#d4af37]/35 space-y-2';
        const hdr = document.createElement('div');
        hdr.className = 'flex flex-wrap items-center justify-between gap-2';

        const hdrLeft = document.createElement('div');
        hdrLeft.className = 'flex flex-wrap items-center gap-1.5 min-w-0';

        const title = document.createElement('div');
        title.className = 'text-xs font-semibold text-[#f3d266]';
        title.textContent = t(
          lang,
          'archiveSessionHeaderFmt',
          formatShareTimestamp(sess.endedAt, lang),
          sess.user?.nickname || state.user.nickname || '',
          sess.usedCount ?? 0
        );

        const hasFuture10Entry = (sess.chatHistory || []).some((h) => Boolean(h?.meta?.isFuture10));
        const isQuick3Archive = sess.mode === 'quick3' || !Array.isArray(sess.natalCards) || sess.natalCards.length === 0;
        const modeBadge = document.createElement('span');
        modeBadge.className = `text-[10px] px-1.5 py-0.5 chamfer-sm border ${isQuick3Archive ? 'border-[#d4af37]/45 bg-[#240b1a] text-[#fce79c]' : 'border-[#6ee7b7]/40 bg-[#0d2824] text-[#6ee7b7]'}`;
        modeBadge.textContent = t(lang, isQuick3Archive ? 'archiveModeQuick3Badge' : 'archiveModeNatal10Badge');
        hdrLeft.append(title, modeBadge);

        if (hasFuture10Entry) {
          const fBadge = document.createElement('span');
          fBadge.className = 'text-[10px] px-1.5 py-0.5 chamfer-sm border border-[#d4af37]/45 bg-[#2a0c1b] text-[#f3d266]';
          fBadge.textContent = t(lang, 'archiveModeFuture10Badge');
          hdrLeft.appendChild(fBadge);
        }

        const actionsRight = document.createElement('div');
        actionsRight.className = 'flex flex-wrap items-center gap-1.5 shrink-0';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn-gold chamfer-sm px-2.5 py-1 text-[11px] font-semibold cursor-pointer';
        openBtn.textContent = t(lang, 'btnViewArchiveSession');
        openBtn.addEventListener('click', () => {
          view.innerHTML = '';
          const backBtn = document.createElement('button');
          backBtn.type = 'button';
          backBtn.className = 'btn-slate chamfer-sm px-3 py-1.5 text-xs mb-2 cursor-pointer';
          backBtn.textContent = t(lang, 'btnBackArchiveList');
          backBtn.addEventListener('click', () => renderArchivesView());
          view.appendChild(backBtn);

          const sessionInner = document.createElement('div');
          sessionInner.className = 'space-y-3';
          const archivedCtx = {
            lang,
            user: sess.user || state.user,
            natalCards: hydrateDeckCards(sess.natalCards || [])
          };
          renderChatEntriesIntoList(sessionInner, sess.chatHistory || [], archivedCtx, sess.endedAt);
          view.appendChild(sessionInner);
        });

        const deleteOneCtrl = createTwoStepConfirmControl({
          triggerLabel: t(lang, 'btnDeleteSingleArchive'),
          confirmLabel: t(lang, 'btnConfirmDeleteSingleArchive'),
          cancelLabel: t(lang, 'btnCancelDelete'),
          triggerClass: 'btn-slate border-[#fb7185]/40 text-[#fda4af] hover:bg-[#fb7185]/15 chamfer-sm px-2 py-1 text-[11px] cursor-pointer',
          onConfirm: async () => {
            const next = deleteArchiveById(state.sessionArchives, sess.id);
            await persistUpdatedArchives(next);
            renderArchivesView();
            showToast(t(state.lang, 'toastDeletedSingleArchive'));
          }
        });
        deleteOneCtrl.triggerBtn.classList.add('btn-delete-archive-item');

        actionsRight.append(openBtn, deleteOneCtrl.wrap);
        hdr.append(hdrLeft, actionsRight);
        card.appendChild(hdr);

        const previewSati = [...(sess.chatHistory || [])].reverse().find((h) => isSatiEntry(h));
        if (previewSati?.text) {
          const snippet = document.createElement('p');
          snippet.className = 'text-[11px] text-[#c5c7d4] line-clamp-2';
          snippet.textContent = previewSati.text;
          card.appendChild(snippet);
        }
        daySection.appendChild(card);
      });

      view.appendChild(daySection);
    });
  }

  function switchHistoryModalTab(tab = 'current', expandLatest = false) {
    const isCurrent = tab === 'current';
    const listEl = document.getElementById('history-list');
    const archiveEl = document.getElementById('archive-list-view');
    const tabCurBtn = document.getElementById('btn-history-tab-current');
    const tabArcBtn = document.getElementById('btn-history-tab-archives');

    listEl?.classList.toggle('hidden', !isCurrent);
    archiveEl?.classList.toggle('hidden', isCurrent);
    tabCurBtn?.classList.toggle('btn-gold', isCurrent);
    tabCurBtn?.classList.toggle('btn-slate', !isCurrent);
    tabArcBtn?.classList.toggle('btn-gold', !isCurrent);
    tabArcBtn?.classList.toggle('btn-slate', isCurrent);

    if (isCurrent && listEl) {
      const toggles = renderChatEntriesIntoList(listEl, state.chatHistory, state);
      if (state.chatHistory.length > 0 && state.screen === 'game') {
        const topBar = document.createElement('div');
        topBar.className = 'flex items-center justify-end pb-1 border-b border-[#d4af37]/20';
        const clearCurCtrl = createTwoStepConfirmControl({
          triggerLabel: t(state.lang, 'btnClearCurrentHistory'),
          confirmLabel: t(state.lang, 'btnConfirmClearCurrentHistory'),
          cancelLabel: t(state.lang, 'btnCancelDelete'),
          triggerClass: 'btn-slate border-[#fb7185]/45 text-[#fda4af] hover:bg-[#fb7185]/15 chamfer-sm px-2.5 py-1 text-[11px] cursor-pointer',
          onConfirm: async () => {
            state.chatHistory = [];
            state.deckResetAtIndex = 0;
            state.lastLiveShareEntry = null;
            state.lastLiveShareQuestion = '';
            await saveAccountState(state);
            switchHistoryModalTab('current', false);
            showToast(t(state.lang, 'toastClearedCurrentHistory'));
          }
        });
        clearCurCtrl.triggerBtn.id = 'btn-clear-current-history';
        topBar.appendChild(clearCurCtrl.wrap);
        listEl.prepend(topBar);
      }
      if (expandLatest && toggles.length > 0) {
        const latest = toggles[toggles.length - 1];
        latest.toggleFn(true);
        latest.row?.scrollIntoView?.({ block: 'nearest' });
      }
    } else if (!isCurrent) {
      renderArchivesView();
    }
  }

  document.getElementById('btn-history-tab-current')?.addEventListener('click', () => switchHistoryModalTab('current'));
  document.getElementById('btn-history-tab-archives')?.addEventListener('click', () => switchHistoryModalTab('archives'));

  document.getElementById('btn-ledger-history')?.addEventListener('click', () => {
    SoundFX.playPick();
    switchHistoryModalTab('archives');
    openModal('modal-history');
  });

  document.getElementById('btn-live-more-details')?.addEventListener('click', () => {
    SoundFX.playPick();
    switchHistoryModalTab('current', true);
    openModal('modal-history');
  });

  document.getElementById('btn-live-share-reading')?.addEventListener('click', () => {
    const targetEntry = state.lastLiveShareEntry || [...state.chatHistory].reverse().find((h) => isSatiEntry(h));
    if (!targetEntry) return;
    const q = state.lastLiveShareQuestion || targetEntry?.meta?.question || '';
    const breakdown = buildReadingBreakdown(targetEntry, q, state, all78Cards);
    openSharePreview({ entry: targetEntry, question: q, breakdown, user: state.user });
  });

  // Chat History Modal
  document.getElementById('btn-chat-history').addEventListener('click', () => {
    switchHistoryModalTab('current', false);
    openModal('modal-history');
  });

  // Voluntary Developer Support Modal & Real PromptPay QR Viewer
  let selectedSupportTier = 'any';
  document.querySelectorAll('.support-tier-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.playPick();
      selectedSupportTier = btn.dataset.tier || 'any';
      document.querySelectorAll('.support-tier-btn').forEach((chip) => {
        const active = chip === btn;
        chip.classList.toggle('btn-gold', active);
        chip.classList.toggle('font-semibold', active);
        chip.classList.toggle('btn-slate', !active);
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });
  const donateQrImg = document.getElementById('donate-qr-img');
  donateQrImg?.addEventListener('load', syncDonateQrPreviewState);
  donateQrImg?.addEventListener('error', syncDonateQrPreviewState);
  document.getElementById('btn-support-open')?.addEventListener('click', () => openSupportModal('hud'));
  document.getElementById('btn-feedback-support-open')?.addEventListener('click', () => {
    closeModal('modal-feedback');
    openSupportModal('feedback');
  });
  document.getElementById('btn-exit-support-open')?.addEventListener('click', () => {
    closeModal('modal-settings');
    openSupportModal('exit');
  });
  document.getElementById('btn-download-donate-qr')?.addEventListener('click', () => {
    const img = document.getElementById('donate-qr-img');
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const a = document.createElement('a');
    a.href = img.src;
    a.download = 'sati-promptpay-qr.jpg';
    a.click();
    trackGrowthEvent('support_qr_save', { tier: selectedSupportTier });
    showToast(t(state.lang, 'toastSupportQrSaved'));
  });
  document.getElementById('btn-support-pledged')?.addEventListener('click', () => {
    SoundFX.playPick();
    trackGrowthEvent('support_pledge', { tier: selectedSupportTier });
    closeModal('modal-support');
    showToast(t(state.lang, 'toastSupportPledged'));
  });
  document.getElementById('btn-login-privacy-open')?.addEventListener('click', () => openPrivacyModal('login'));
  document.getElementById('btn-settings-privacy-open')?.addEventListener('click', () => {
    closeModal('modal-settings');
    openPrivacyModal('settings');
  });

  // In-App Private Feedback Modal (Direct to Developer Email)
  let feedbackRating = 5;
  const feedbackTagsSelected = new Set();

  function renderFeedbackStars() {
    document.querySelectorAll('.feedback-star').forEach((btn) => {
      const star = parseInt(btn.dataset.star, 10);
      const active = star <= feedbackRating;
      btn.classList.toggle('text-[#f3d266]', active);
      btn.classList.toggle('text-[#4d5785]', !active);
    });
  }

  function renderFeedbackTags() {
    const wrap = document.getElementById('feedback-tags');
    if (!wrap) return;
    const tags = t(state.lang, 'feedbackTags') || [];
    wrap.innerHTML = '';
    tags.forEach((tag) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = feedbackTagsSelected.has(tag);
      btn.className = `${selected ? 'btn-gold font-semibold' : 'btn-slate'} chamfer-sm px-2.5 py-1 text-[11px] cursor-pointer transition`;
      btn.textContent = tag;
      btn.addEventListener('click', () => {
        if (feedbackTagsSelected.has(tag)) feedbackTagsSelected.delete(tag);
        else feedbackTagsSelected.add(tag);
        renderFeedbackTags();
      });
      wrap.appendChild(btn);
    });
  }

  function openFeedbackModal() {
    SoundFX.playPick();
    renderFeedbackStars();
    renderFeedbackTags();
    openModal('modal-feedback');
  }

  document.getElementById('btn-feedback-open')?.addEventListener('click', () => openFeedbackModal());

  document.querySelectorAll('.feedback-star').forEach((btn) => {
    btn.addEventListener('click', () => {
      feedbackRating = parseInt(btn.dataset.star, 10) || 5;
      renderFeedbackStars();
    });
  });

  document.getElementById('feedback-form-view')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const commentEl = document.getElementById('feedback-comment');
    const submitBtn = document.getElementById('btn-submit-feedback');
    const comment = commentEl?.value.trim() || '';
    const tags = [...feedbackTagsSelected];
    if (!comment && tags.length === 0 && !feedbackRating) {
      showToast(t(state.lang, 'feedbackNeedInputToast'));
      return;
    }

    const payload = {
      nickname: state.user.nickname || t(state.lang, 'userSpeakerFallback'),
      rating: feedbackRating,
      tags,
      comment,
      lang: state.lang
    };

    if (submitBtn) submitBtn.disabled = true;
    let savedOk = false;
    try {
      const res = await fetch('/api/sati/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      savedOk = res.ok;
    } catch {
      savedOk = false;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }

    if (!savedOk) {
      showToast(t(state.lang, 'toastFeedbackError'));
      return;
    }

    trackGrowthEvent('feedback_submit', { rating: feedbackRating });
    if (commentEl) commentEl.value = '';
    feedbackTagsSelected.clear();
    feedbackRating = 5;
    renderFeedbackStars();
    renderFeedbackTags();
    closeModal('modal-feedback');
    showToast(t(state.lang, 'toastFeedbackSaved'));
  });

  window.addEventListener('sati:rerender-feedback', () => {
    renderFeedbackTags();
  });
});
