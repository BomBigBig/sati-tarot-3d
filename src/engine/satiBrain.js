/**
 * Sati Astrological (Thai Thaksa 8-Planet + Birthdate) & Deep Tarot Synthesis Engine
 * ผสานการเรียก Gemini Backend Proxy (`/api/sati/read`) เข้ากับสมองสังเคราะห์ทักษาและหน้าไพ่จริง Offline Fallback อัตโนมัติ
 */
import { MAJOR_ARCANA, buildFullDeck78, hydrateDeckCards } from '../data/tarot78.js';
import {
  normalizeLang,
  THAKSA_DAY_I18N,
  THAKSA_ROLE_I18N,
  getLocalizedCardData,
  getLocalizedCardLabelInline,
  getLocalizedCardShortName,
  getLocalizedCelticPositions,
  getLocalizedFuture10Positions,
  getSpread3PresetInfo,
  inferDynamicSpread3Lens,
  formatCardOrientationTag,
  formatCardOrientationBadge,
  getReversedEnergyNuance,
  getLocalizedAstroLabel,
  getLocalizedThaksaRole,
  formatAnnualThaksaSummary
} from '../data/tarot78I18n.js';
import {
  getBangkokCalendarParts,
  computeThaiLunarDate,
  normalizeThaiPlanetKey,
  analyzePositionalElementalDignity,
  getDecanTimingProfile,
  diagnoseReversedCard,
  analyzeSpreadCausalDynamics,
  evaluateThaiPlanetaryPair,
  selectDomainThaksaFocus,
  computeUpcomingThaksaWindows,
  computeThai7Number9Base,
  computeTarotQuintessence,
  computeSiderealPlanetaryTransits,
  computeThaiSiderealLagna,
  computeHolisticNameEnergy
} from './divinationScience.js';
import { buildMindfulCommunicationPlan } from './satiPsychology.js';

export const THAKSA_GROUPS = [
  { name: 'อาทิตย์', planet: 'sun', chars: 'ออะาิีึืุูเแโใไ', elem: 'ไฟ', trait: 'กล้านำ กล้าตัดสินใจ รักศักดิ์ศรี แต่บางจังหวะกดดันตัวเองหนักเกินจำเป็น' },
  { name: 'จันทร์', planet: 'moon', chars: 'กขคฆง', elem: 'ดิน', trait: 'ใส่ใจรายละเอียด อ่อนโยน และอ่านใจคนเก่ง แต่เวลาเลือกเพื่อตัวเองมักเกรงใจคนอื่นมากไป' },
  { name: 'อังคาร', planet: 'mars', chars: 'จฉชซฌญ', elem: 'ลม', trait: 'คิดไวทำไว กล้าลุย ไม่ชอบรอนาน แต่ต้องระวังใจร้อนหรือพูดตรงจนคนฟังตั้งตัวไม่ทัน' },
  { name: 'พุธ', planet: 'mercury', chars: 'ฎฏฐฑฒณ', elem: 'น้ำ', trait: 'หัวไว ปรับตัวและวิเคราะห์รอบด้านได้ดี แต่บางครั้งคิดซ้อนหลายชั้นจนเหนื่อยเอง' },
  { name: 'พฤหัสบดี', planet: 'jupiter', chars: 'บปผฝพฟภม', elem: 'ดิน', trait: 'มีหลักการ วางแผนเป็นระบบและพึ่งพาได้ แต่มักรับภาระคนอื่นมาแบกไว้เอง' },
  { name: 'ศุกร์', planet: 'venus', chars: 'ศษสหฬฮ', elem: 'น้ำ', trait: 'มีเสน่ห์ รสนิยมดีและจริงใจ แต่เวลามีเรื่องค้างใจจะเก็บไปคิดวนอยู่นาน' },
  { name: 'เสาร์', planet: 'saturn', chars: 'ดตถทธน', elem: 'ไฟ', trait: 'อึด อดทน จริงจังกับเป้าหมายระยะยาว ไม่ยอมแพ้ง่ายๆ แต่ชอบเก็บความเครียดไว้คนเดียว' },
  { name: 'ราหู', planet: 'rahu', chars: 'ยรลว', elem: 'ลม', trait: 'ไหวพริบดี พลิกแพลงเก่ง ไม่ชอบกรอบจำเจ แต่ต้องระวังเบื่อง่ายเวลาเรื่องเดินช้า' }
];

const THAKSA_RING = [0, 1, 2, 3, 6, 4, 7, 5]; // อาทิตย์ -> จันทร์ -> อังคาร -> พุธ -> เสาร์ -> พฤหัส -> ราหู -> ศุกร์
const THAKSA_ROLES = [
  { key: 'บริวาร', desc: 'การจัดการคนและทีมรอบตัว' },
  { key: 'อายุ', desc: 'พลังกายและจังหวะชีวิต' },
  { key: 'เดช', desc: 'อำนาจการตัดสินใจและความน่าเชื่อถือ' },
  { key: 'ศรี', desc: 'เสน่ห์ โอกาส และจังหวะเปิดทาง' },
  { key: 'มูละ', desc: 'ฐานการเงินและทรัพย์สินจับต้องได้' },
  { key: 'อุตสาหะ', desc: 'ความขยันและแรงลุยสร้างผลงาน' },
  { key: 'มนตรี', desc: 'ผู้ใหญ่และแรงหนุนจากคนรอบข้าง' },
  { key: 'กาลกิณี', desc: 'จุดที่ต้องระวังและใจเย็นเป็นพิเศษ' }
];

const THAKSA_PLANET_COLORS = Object.freeze({
  0: { th: 'แดง / แดงเพลิง', en: 'Red / Crimson', zh: '红色' },
  1: { th: 'ขาว / ครีม / เหลืองนวล', en: 'White / Cream / Soft Yellow', zh: '白色 / 米白 / 浅黄' },
  2: { th: 'ชมพู / แดงอ่อน', en: 'Pink / Soft Rose', zh: '粉色' },
  3: { th: 'เขียว', en: 'Green', zh: '绿色' },
  4: { th: 'ส้ม / แสด / ทอง', en: 'Orange / Amber / Gold', zh: '橙色 / 金色' },
  5: { th: 'ฟ้า / น้ำเงิน', en: 'Sky Blue / Navy Blue', zh: '蓝色 / 天蓝' },
  6: { th: 'ดำ / ม่วงเข้ม / เทาเข้ม', en: 'Black / Deep Purple / Dark Charcoal', zh: '黑色 / 深紫' },
  7: { th: 'เทาดำ / น้ำตาลเข้ม / บรอนซ์เข้ม', en: 'Charcoal Gray / Dark Brown / Bronze', zh: '深灰 / 深棕' }
});

export const THAKSA_LUCKY_COLORS = Object.freeze(
  Object.fromEntries(
    THAKSA_GROUPS.map((grp, gIdx) => {
      const startRingIdx = THAKSA_RING.indexOf(gIdx);
      const dayKey = gIdx === 7 ? 'วันพุธกลางคืน' : `วัน${grp.name}`;
      const pick = (offset) => THAKSA_PLANET_COLORS[THAKSA_RING[(startRingIdx + offset) % 8]];
      return [
        dayKey,
        {
          dayName: `วัน${grp.name}`,
          si: pick(3),
          dej: pick(2),
          mula: pick(4),
          montri: pick(6),
          kalakini: pick(7)
        }
      ];
    })
  )
);

function resolveThaksaColorEntry(dayName = '') {
  const s = String(dayName || '').trim();
  if (!s) return null;
  if (/ราหู|กลางคืน|night|rahu/i.test(s)) return THAKSA_LUCKY_COLORS['วันพุธกลางคืน'];
  for (const [k, v] of Object.entries(THAKSA_LUCKY_COLORS)) {
    if (s.includes(k) || s.includes(k.replace('วัน', ''))) return v;
  }
  return null;
}

export function getThaksaColorGuidance(dayName = '', lang = 'th') {
  const entry = resolveThaksaColorEntry(dayName);
  const target = normalizeLang(lang);
  if (!entry) return '';
  if (target === 'en') {
    return `Traditional Thai Thaksa colors for ${entry.dayName}: best lucky/prosperity tones (Si/Dej/Montri) are ${entry.si.en}, ${entry.dej.en}, and ${entry.montri.en}; steady asset tone (Mula) is ${entry.mula.en}; AVOID unlucky (Kalakini) color: ${entry.kalakini.en}.`;
  }
  if (target === 'zh') {
    return `泰式八宫本命幸运色（${entry.dayName}）：开运吉色为 ${entry.si.zh}、${entry.dej.zh}、${entry.montri.zh}，稳财色为 ${entry.mula.zh}；务必避开忌色（กาลกิณี）：${entry.kalakini.zh}。`;
  }
  return `สีมงคลทักษาของคนเกิด${entry.dayName}: เสริมโชคลาภเมตตา (ศรี) คือ ${entry.si.th}, เสริมบารมีการงาน (เดช) คือ ${entry.dej.th}, ผู้ใหญ่เมตตา (มนตรี) คือ ${entry.montri.th}, เสริมทรัพย์ (มูละ) คือ ${entry.mula.th} | สีที่ควรเลี่ยง (กาลกิณี) คือ ${entry.kalakini.th}`;
}

export const CELTIC_POSITIONS = [
  'สถานการณ์เจ้าชะตาปัจจุบัน',
  'อุปสรรคหรือโจทย์ที่กำลังเผชิญหน้า',
  'รากฐานจิตใต้สำนึกและเป้าหมายลึกๆ',
  'อดีตที่เพิ่งผ่านพ้นและส่งผลถึงตอนนี้',
  'สิ่งที่ปรากฏให้เห็นหรือเป้าหมายตรงหน้า',
  'แนวโน้มที่จะเข้ามาในอนาคตอันใกล้',
  'ท่าทีและวิธีรับมือของตัวเราเอง',
  'อิทธิพลจากคนรอบข้างและสภาพแวดล้อม',
  'ความหวังหรือความกังวลที่ซ่อนอยู่ในใจ',
  'บทสรุปภาพรวมและจุดเปลี่ยนสำคัญ'
];

function isLeapYearCE(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function coerceReferenceDate(referenceDate) {
  return getBangkokCalendarParts(referenceDate ?? new Date()).utcMiddayDate;
}

function resolveBirthComponents(user = {}) {
  if (!user || typeof user !== 'object') return null;
  let day = parseInt(user.day ?? user.birthDay, 10);
  let month = parseInt(user.month ?? user.birthMonth, 10);
  let rawYear = parseInt(user.year ?? user.birthYear, 10);
  const rawBirthDate = user.birthdate ?? user.birthDate;
  if ((!day || !month || !rawYear) && rawBirthDate) {
    const bd = String(rawBirthDate).trim();
    const ymd = bd.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
    const dmy = !ymd ? bd.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T\s].*)?$/) : null;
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
  if (day < 1 || day > 31 || month < 1 || month > 12 || gYear < 1800 || gYear > 2200) {
    return null;
  }
  const dt = new Date(Date.UTC(gYear, month - 1, day));
  if (Number.isNaN(dt.getTime()) || dt.getUTCFullYear() !== gYear || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return { day, month, rawYear, gYear, dowUTC: dt.getUTCDay() };
}

function parseBirthTimeDetails(birthTime) {
  if (birthTime === undefined || birthTime === null || birthTime === '') {
    return { hour: null, isNightKeyword: false };
  }
  const raw = String(birthTime).trim().toLowerCase();
  const isNightKeyword = raw === 'night' || /กลางคืน|rahu|ราหู/.test(raw);
  const m = raw.match(/^(\d{1,2})(?:[:.](\d{1,2}))?(?:\s*(am|pm))?$/i);
  if (!m) return { hour: null, isNightKeyword };
  let hour = parseInt(m[1], 10);
  const ampm = m[3] ? m[3].toLowerCase() : '';
  if (ampm === 'pm' && hour < 12) hour += 12;
  else if (ampm === 'am' && hour === 12) hour = 0;
  return { hour: (hour >= 0 && hour <= 23) ? hour : null, isNightKeyword };
}

function resolveThaksaBirthGroupIdx(birth, birthTime, user = null) {
  const gregDow = Number.isInteger(birth?.dowUTC)
    ? birth.dowUTC
    : new Date(Date.UTC(birth.gYear, birth.month - 1, birth.day)).getUTCDay();
  const { hour, isNightKeyword } = parseBirthTimeDetails(birthTime);
  const wedPeriod = String(user?.wednesdayPeriod || '').trim().toLowerCase();
  const rawDayName = String(user?.dayName || '').trim();
  const explicitRahuName = /ราหู|พุธกลางคืน|rahu|night/i.test(rawDayName);

  // Thai day starts at 06:00; 00:00..05:59 belongs to the previous Thai weekday (so Thu 00:00..05:59 is Wed Night Rahu).
  let thaiDow = gregDow;
  if (hour !== null && hour < 6) {
    thaiDow = (gregDow + 6) % 7;
  }
  const isWedNight = explicitRahuName
    || (thaiDow === 3 && (isNightKeyword || wedPeriod === 'night' || (hour !== null && (hour >= 18 || hour < 6))));
  return isWedNight ? 7 : thaiDow;
}

export function computeAnnualThaksa(user = {}, referenceDate = new Date()) {
  const birth = resolveBirthComponents(user);
  if (!birth) return null;
  const bkk = getBangkokCalendarParts(referenceDate ?? new Date());
  const refYear = bkk.year;
  const refMonth = bkk.month;
  const refDay = bkk.day;

  const isFeb29 = birth.month === 2 && birth.day === 29;
  const effMonth = isFeb29 && !isLeapYearCE(refYear) ? 3 : birth.month;
  const effDay = isFeb29 && !isLeapYearCE(refYear) ? 1 : birth.day;

  let ageCompleted = refYear - birth.gYear;
  if (refMonth < effMonth || (refMonth === effMonth && refDay < effDay)) {
    ageCompleted -= 1;
  }
  ageCompleted = Math.max(0, ageCompleted);
  const ageYung = Math.max(1, ageCompleted + 1);

  const birthGroupIdx = resolveThaksaBirthGroupIdx(birth, user?.birthTime, user);
  const natalStartRingIdx = THAKSA_RING.indexOf(birthGroupIdx);
  const walkOffset = (ageYung - 1) % 8;
  const annualStartRingIdx = (natalStartRingIdx + walkOffset) % 8;
  const fallingGroupIdx = THAKSA_RING[annualStartRingIdx];
  const fallingGrp = THAKSA_GROUPS[fallingGroupIdx];

  const roles = THAKSA_ROLES.map((r, offset) => {
    const gIdx = THAKSA_RING[(annualStartRingIdx + offset) % 8];
    const grp = THAKSA_GROUPS[gIdx];
    return {
      role: r.key,
      annualRole: `${r.key}จร`,
      groupIdx: gIdx,
      dayKey: `วัน${grp.name}`,
      dayName: `วัน${grp.name}`,
      planet: grp.planet,
      elem: grp.elem
    };
  });

  const referenceDateISO = `${refYear}-${String(refMonth).padStart(2, '0')}-${String(refDay).padStart(2, '0')}`;
  return {
    ageCompleted,
    ageYung,
    referenceDateISO,
    referenceYearCE: refYear,
    referenceYearBE: refYear + 543,
    fallingHouse: {
      groupIdx: fallingGroupIdx,
      dayKey: `วัน${fallingGrp.name}`,
      dayName: `วัน${fallingGrp.name}`,
      planet: fallingGrp.planet,
      elem: fallingGrp.elem,
      natalRole: THAKSA_ROLES[walkOffset].key
    },
    briwanJon: roles[0],
    ayuJon: roles[1],
    dejJon: roles[2],
    siJon: roles[3],
    mulaJon: roles[4],
    utsahaJon: roles[5],
    montriJon: roles[6],
    kalakiniJon: roles[7],
    roles
  };
}

export function computeNatalProfile(user, referenceDate = new Date()) {
  const birth = resolveBirthComponents(user);
  const safeDay = birth ? birth.day : (parseInt(user?.day, 10) || 1);
  const safeMonth = birth ? birth.month : (parseInt(user?.month, 10) || 1);
  const rawY = parseInt(user?.year, 10);
  const safeGYear = birth ? birth.gYear : ((rawY > 2400 ? rawY - 543 : rawY) || 1996);
  const dow = birth
    ? resolveThaksaBirthGroupIdx(birth, user?.birthTime, user)
    : ((safeDay + safeMonth) % 7);
  const dayGroup = THAKSA_GROUPS[dow];

  const startIdx = THAKSA_RING.indexOf(dow);
  const fullStr = String(user?.fullname || user?.fullName || '').trim();
  const hasNameThaksa = fullStr.length > 0;
  const matchedPositive = [];
  const roleMatches = {};
  let kalakiniChars = [];

  if (hasNameThaksa) {
    THAKSA_ROLES.forEach((role, offset) => {
      const grp = THAKSA_GROUPS[THAKSA_RING[(startIdx + offset) % 8]];
      const foundChars = [...new Set([...fullStr].filter((ch) => grp.chars.includes(ch)))];
      if (foundChars.length > 0) {
        roleMatches[role.key] = foundChars;
        if (role.key === 'กาลกิณี') {
          kalakiniChars = foundChars;
        } else {
          matchedPositive.push(`${role.key} (${role.desc})`);
        }
      }
    });
  }

  const topStrengths = hasNameThaksa
    ? (matchedPositive.length >= 2
        ? `${matchedPositive[0]} และ ${matchedPositive[1]}`
        : (matchedPositive[0] || ''))
    : '';

  const sumDigits = (n) => String(n).split('').reduce((a, b) => a + (parseInt(b, 10) || 0), 0);
  let lp = sumDigits(safeDay) + sumDigits(safeMonth) + sumDigits(safeGYear);
  while (lp > 9) lp = sumDigits(lp);

  const birthIdx = (safeDay + safeMonth + (safeGYear % 100)) % 22;
  const birthCard = MAJOR_ARCANA[birthIdx];

  user.planet = dayGroup.planet;
  user.dayName = `วัน${dayGroup.name}`;
  user.dayElement = dayGroup.elem;
  user.birthDaySystem = 'thai_thaksa';
  user.elemShort = dayGroup.elem;
  user.element = `ธาตุ${dayGroup.elem} (${dayGroup.trait})`;
  user.thaksaStrength = topStrengths;
  user.thaksaDetails = {
    roles: roleMatches,
    kalakiniChars,
    hasKalakini: kalakiniChars.length > 0,
    hasNameThaksa
  };
  user.lifePath = lp;
  user.birthCard = `${birthCard.en} (${birthCard.th})`;
  user.birthCardCore = birthCard.core;
  user.nameEnergy = hasNameThaksa ? computeHolisticNameEnergy(fullStr, { lang: 'th' }) : { available: false };
  const computedLagna = computeThaiSiderealLagna(user, { lang: 'th' });
  user.birthLagna = computedLagna.available ? computedLagna : null;
  Object.assign(user, computeExtendedNatalContext(user, referenceDate));
  user.annualBirthPair = user.planet && user.annualThaksa?.fallingHouse?.planet
    ? evaluateThaiPlanetaryPair(user.planet, user.annualThaksa.fallingHouse.planet, { lang: 'th' })
    : null;
  return user;
}

const WESTERN_ZODIAC_LIST = [
  { key: 'capricorn', th: 'ราศีมังกร', en: 'Capricorn', zh: '摩羯座', elem: 'ดิน' },
  { key: 'aquarius', th: 'ราศีกุมภ์', en: 'Aquarius', zh: '水瓶座', elem: 'ลม' },
  { key: 'pisces', th: 'ราศีมีน', en: 'Pisces', zh: '双鱼座', elem: 'น้ำ' },
  { key: 'aries', th: 'ราศีเมษ', en: 'Aries', zh: '白羊座', elem: 'ไฟ' },
  { key: 'taurus', th: 'ราศีพฤษภ', en: 'Taurus', zh: '金牛座', elem: 'ดิน' },
  { key: 'gemini', th: 'ราศีเมถุน', en: 'Gemini', zh: '双子座', elem: 'ลม' },
  { key: 'cancer', th: 'ราศีกรกฎ', en: 'Cancer', zh: '巨蟹座', elem: 'น้ำ' },
  { key: 'leo', th: 'ราศีสิงห์', en: 'Leo', zh: '狮子座', elem: 'ไฟ' },
  { key: 'virgo', th: 'ราศีกันย์', en: 'Virgo', zh: '处女座', elem: 'ดิน' },
  { key: 'libra', th: 'ราศีตุลย์', en: 'Libra', zh: '天秤座', elem: 'ลม' },
  { key: 'scorpio', th: 'ราศีพิจิก', en: 'Scorpio', zh: '天蝎座', elem: 'น้ำ' },
  { key: 'sagittarius', th: 'ราศีธนู', en: 'Sagittarius', zh: '射手座', elem: 'ไฟ' }
];

const CHINESE_ZODIAC_LIST = [
  { key: 'monkey', th: 'ปีวอก (ลิง)', en: 'Monkey', zh: '猴年' },
  { key: 'rooster', th: 'ปีระกา (ไก่)', en: 'Rooster', zh: '鸡年' },
  { key: 'dog', th: 'ปีจอ (หมา)', en: 'Dog', zh: '狗年' },
  { key: 'pig', th: 'ปีกุน (หมู)', en: 'Pig', zh: '猪年' },
  { key: 'rat', th: 'ปีชวด (หนู)', en: 'Rat', zh: '鼠年' },
  { key: 'ox', th: 'ปีฉลู (วัว)', en: 'Ox', zh: '牛年' },
  { key: 'tiger', th: 'ปีขาล (เสือ)', en: 'Tiger', zh: '虎年' },
  { key: 'rabbit', th: 'ปีเถาะ (กระต่าย)', en: 'Rabbit', zh: '兔年' },
  { key: 'dragon', th: 'ปีมะโรง (งูใหญ่)', en: 'Dragon', zh: '龙年' },
  { key: 'snake', th: 'ปีมะเส็ง (งูเล็ก)', en: 'Snake', zh: '蛇年' },
  { key: 'horse', th: 'ปีมะเมีย (ม้า)', en: 'Horse', zh: '马年' },
  { key: 'goat', th: 'ปีมะแม (แพะ)', en: 'Goat', zh: '羊年' }
];

const LIFE_STAGE_META = {
  student_young: { th: 'วัยเรียน / เริ่มต้นก้าวแรกของชีวิต', en: 'Student / Early adulthood', zh: '求学与起步期' },
  early_career: { th: 'วัยเริ่มทำงาน / ค้นหาและสร้างตัว', en: 'Early career / Foundation building', zh: '职场探索与打拼期' },
  building_prime: { th: 'วัยสร้างฐานะ / ขยับขยายความรับผิดชอบ', en: 'Prime building / Expansion phase', zh: '成家立业与上升期' },
  midlife_steady: { th: 'วัยกลางคน / วางความมั่นคงระยะยาว', en: 'Midlife / Long-term consolidation', zh: '稳健与责任整合期' },
  senior_wisdom: { th: 'วัยผู้ใหญ่เต็มตัว / ตกผลึกประสบการณ์', en: 'Mature / Wisdom & stewardship', zh: '阅历沉淀与传承期' }
};

export function computeExtendedNatalContext(user = {}, referenceDate = new Date()) {
  const birth = resolveBirthComponents(user);
  if (!birth) {
    return { age: null, lifeStage: '', lifeStageLabel: null, zodiacSign: null, chineseZodiac: null, thaiAnimalZodiac: null, annualThaksa: null };
  }
  const { day, month, gYear } = birth;
  const bkk = getBangkokCalendarParts(referenceDate ?? new Date());
  const annualThaksa = computeAnnualThaksa(user, bkk.isoDate);
  let age = typeof annualThaksa?.ageCompleted === 'number' ? annualThaksa.ageCompleted : null;
  if (age !== null && (age < 0 || age > 120)) age = null;

  let lifeStage = '';
  if (typeof age === 'number') {
    if (age < 23) lifeStage = 'student_young';
    else if (age < 30) lifeStage = 'early_career';
    else if (age < 40) lifeStage = 'building_prime';
    else if (age < 55) lifeStage = 'midlife_steady';
    else lifeStage = 'senior_wisdom';
  }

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

  const czYear = (month === 1 || (month === 2 && day < 5)) ? gYear - 1 : gYear;
  const czIdx = ((czYear % 12) + 12) % 12;
  const thaiLunar = computeThaiLunarDate(gYear, month, day);
  const thaiZodiacYearAD = thaiLunar?.thaiZodiacYearAD ?? ((month < 4 || (month === 4 && day < 13)) ? gYear - 1 : gYear);
  const thaiAnimalIdx = ((thaiZodiacYearAD % 12) + 12) % 12;

  return {
    age,
    lifeStage,
    lifeStageLabel: lifeStage ? LIFE_STAGE_META[lifeStage] : null,
    zodiacSign: { ...WESTERN_ZODIAC_LIST[zIdx], system: 'western_tropical' },
    chineseZodiac: { ...CHINESE_ZODIAC_LIST[czIdx], system: 'chinese_solar' },
    thaiAnimalZodiac: {
      ...CHINESE_ZODIAC_LIST[thaiAnimalIdx],
      system: 'thai_lunar_month5',
      thaiLunarMonth: thaiLunar?.thaiLunarMonth ?? null,
      lunarDay: thaiLunar?.lunarDay ?? null,
      phase: thaiLunar?.phase ?? null,
      yearAD: thaiZodiacYearAD
    },
    annualThaksa,
    siderealTransits: computeSiderealPlanetaryTransits(user, bkk.isoDate, { lang: 'th' })
  };
}

export function extractUserContextFacts(chatHistory = [], prevFacts = [], calibrationFeedback = []) {
  const factMap = new Map();
  let detailSeq = 0;
  const seenValues = new Set();
  const addFact = (slot, value) => {
    const cleanVal = String(value || '').replace(/\s+/g, ' ').trim();
    if (!cleanVal) return;
    if (slot.startsWith('detail_') || slot.startsWith('extra_')) {
      if (seenValues.has(cleanVal)) return;
      seenValues.add(cleanVal);
    }
    factMap.set(slot, cleanVal);
  };

  (Array.isArray(prevFacts) ? prevFacts : []).forEach((item, idx) => {
    const clean = String(item || '').trim();
    if (!clean) return;
    const colonIdx = clean.indexOf(':');
    const prefix = colonIdx > 0 ? clean.slice(0, colonIdx).trim() : '';
    const isCanonicalSlot = ['สถานะความสัมพันธ์', 'บทบาทหลัก', 'การเงินสำคัญ', 'เป้าหมายทรัพย์สิน'].includes(prefix);
    const slot = isCanonicalSlot ? prefix : `extra_${idx}_${clean.slice(0, 24)}`;
    addFact(slot, clean);
  });

  const rows = (Array.isArray(chatHistory) ? chatHistory : []).filter(
    (h) => h && (h.role === 'user' || (!h.role && !['สติ', 'Sati', '思谛'].includes(h.speaker))) && !h.isDrawAction && !h.isExpandAction
  );

  rows.forEach((h) => {
    const text = String(h.text || '').replace(/\s+/g, ' ').trim();
    if (!text) return;

    const wantsPartner = /อยากมีแฟน|จะมีแฟน|หาแฟน|ยังไม่มีแฟน/.test(text);
    const negatedRelation = /ไม่ได้มีแฟน|ไม่มีแฟน|ไม่ได้แต่งงาน/.test(text);
    if (/เพิ่งเลิก|เลิกกับแฟน|อกหัก|just broke up|刚分手/i.test(text)) {
      addFact('สถานะความสัมพันธ์', 'สถานะความสัมพันธ์: เพิ่งผ่านช่วงเลิกรา/กำลังฮีลใจ');
    } else if (/โสดอยู่|ยังโสด|เป็นโสด|คนโสด|i.?m single|单身/i.test(text)) {
      addFact('สถานะความสัมพันธ์', 'สถานะความสัมพันธ์: โสด');
    } else if (/มีคนคุย|กำลังคุยกับ|แอบชอบ|situationship|talking stage|暧昧|暗恋/i.test(text)) {
      addFact('สถานะความสัมพันธ์', 'สถานะความสัมพันธ์: มีคนคุย/กำลังดูใจ');
    } else if (!wantsPartner && !negatedRelation && (/แต่งงานแล้ว|สามี|ภรรยา|มีแฟนแล้ว|คบกับแฟน|อยู่ด้วยกัน|married|my partner|my wife|my husband|结婚|另一半/i.test(text))) {
      addFact('สถานะความสัมพันธ์', 'สถานะความสัมพันธ์: มีคู่/กำลังคบหา');
    }

    const negatedEmployee = /(?:ไม่ได้เป็น|ไม่ใช่)พนักงานประจำ/.test(text);
    const hypotheticalJobless = /(?:ถ้าลาออก|จะว่างงานไหม|จะตกงานไหม|กลัวตกงาน|if i quit)/i.test(text);
    if (!negatedEmployee && /พนักงานประจำ|ออฟฟิศ|บริษัท|ข้าราชการ|มนุษย์เงินเดือน|Product Manager|office worker|employee|上班族|打工/i.test(text)) {
      addFact('บทบาทหลัก', 'บทบาทหลัก: ทำงานประจำ/องค์กร');
    } else if (/เจ้าของกิจการ|ธุรกิจส่วนตัว|เปิดร้าน|ขายของออนไลน์|ค้าขาย|ทำแบรนด์|startup|business owner|self-employed|创业|开店|自己做生意/i.test(text)) {
      addFact('บทบาทหลัก', 'บทบาทหลัก: เจ้าของธุรกิจ/ค้าขายส่วนตัว');
    } else if (/ฟรีแลนซ์|รับงานนอก|อาชีพอิสระ|freelance|contractor|自由职业/i.test(text)) {
      addFact('บทบาทหลัก', 'บทบาทหลัก: ฟรีแลนซ์/อาชีพอิสระ');
    } else if (!hypotheticalJobless && /ว่างงาน|ตกงาน|กำลังหางาน|เพิ่งลาออก|unemployed|job hunting|待业|找工作/i.test(text)) {
      addFact('บทบาทหลัก', 'บทบาทหลัก: กำลังหางาน/เปลี่ยนผ่านอาชีพ');
    } else if (/เรียนอยู่|นักศึกษา|นักเรียน|มหาลัย|เตรียมสอบ|ทำวิทยานิพนธ์|ป\.ตรี|ป\.โท|university student|grad school|备考|学生/i.test(text)) {
      addFact('บทบาทหลัก', 'บทบาทหลัก: กำลังเรียน/เตรียมสอบ');
    }

    const negatedDebt = /ไม่ได้มีหนี้|ไม่มีหนี้|ปลดหนี้(?:หมด)?แล้ว/.test(text);
    const hypotheticalHousingDebt = /(?:ถ้าซื้อ|อยากซื้อ|วางแผน|อนาคต).*?(?:ผ่อนบ้าน|ผ่อนรถ|ผ่อนคอนโด)/.test(text);
    if (!negatedDebt && !hypotheticalHousingDebt && /ปลดหนี้|มีหนี้|ผ่อนหนี้|หมุนเงิน|ผ่อนรถ|ผ่อนบ้าน|debt|pay off loan|负债|还债/i.test(text)) {
      addFact('การเงินสำคัญ', 'การเงินสำคัญ: มีภาระหนี้/ต้องจัดการสภาพคล่อง');
    }
    if (/ซื้อบ้าน|ซื้อคอนโด|ซื้อรถ|ย้ายหอ|ย้ายบ้าน|ย้ายคอนโด|ออมเงินเก็บ|buy a house|mortgage|买房/i.test(text)) {
      addFact('เป้าหมายทรัพย์สิน', 'เป้าหมายทรัพย์สิน: วางแผนเรื่องบ้าน/ที่อยู่/ทรัพย์สินใหญ่');
    }

    // Split multi-clause sentences to retain rich early context even when text > 76 chars
    const clauses = text
      .split(/(?:นอกจากนี้|นอกจากนั้น|อีกอย่าง|ส่วนเรื่อง|รวมถึง|พร้อมกับ|และยัง|แต่ติดที่|;|।|\n)/)
      .map((c) => c.trim())
      .filter((c) => c.length >= 10);

    const candidateSegments = clauses.length > 0 ? clauses : [text];
    candidateSegments.forEach((seg) => {
      const clipped = seg.length > 140 ? `${seg.slice(0, 137)}...` : seg;
      const hasNumberOrBudget = /\d{3,}|งบ\s*\d+|ผ่อน[^\s,;.]+|เดือนละ\s*\d+/i.test(seg);
      const hasTimeline = /(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|ไตรมาส|สิ้นปี|ต้นปี|ภายในเดือน|สัปดาห์หน้า|เดือนหน้า|march|april|may|june|july|august|september|october|november|december|january|february)/i.test(seg);
      const hasEntityOrRole = /(Product Manager|หัวหน้าชื่อ|พี่[ก-๙A-Za-z]+|คุณ[ก-๙A-Za-z]+|โครงการ[ก-๙A-Za-z0-9]+|สาย\s*[A-Za-zก-๙]+|ดูแลแม่|ดูแลพ่อ|วันเสาร์อาทิตย์|ไม่สะดวก[^\s,;.]+)/i.test(seg);
      const hasGoalVerb = /(อยาก|ตั้งใจ|กำลังจะ|วางแผน|เครียดเรื่อง|เตรียม|ย้าย|รับผิดชอบ|plan to|trying to|准备|打算)/i.test(seg);

      if (hasNumberOrBudget || hasTimeline || hasEntityOrRole || hasGoalVerb) {
        detailSeq += 1;
        addFact(`detail_${detailSeq}`, `บริบทเพิ่มเติม: "${clipped}"`);
      }
    });
  });

  (Array.isArray(calibrationFeedback) ? calibrationFeedback : []).forEach((cal, idx) => {
    if (!cal || typeof cal !== 'object') return;
    const note = String(cal.note || '').replace(/\s+/g, ' ').trim();
    if (!note) return;
    if (cal.verdict === 'inaccurate') {
      if (/โสด|เลิก|แฟน|แต่งงาน|single|married/i.test(note)) factMap.delete('สถานะความสัมพันธ์');
      if (/งาน|ธุรกิจ|ฟรีแลนซ์|เรียน|employee|freelance/i.test(note)) factMap.delete('บทบาทหลัก');
      if (/ไม่มีหนี้|ไม่ได้มีหนี้|ปลดหนี้แล้ว/.test(note)) factMap.delete('การเงินสำคัญ');
      addFact(`calib_fix_${idx}`, `ข้อมูลที่ผู้ถามแก้ให้ตรงความจริง: ${note}`);
    } else if (cal.verdict === 'accurate') {
      addFact(`calib_ok_${idx}`, `ประเด็นที่ผู้ถามยืนยันว่าตรง: ${note}`);
    }
  });

  return [...factMap.values()].slice(-18);
}

function buildEarlierContextDigest(chatHistory = [], recentSliceCount = 14) {
  const rows = (Array.isArray(chatHistory) ? chatHistory : []).filter(
    (h) => h && !h.isDrawAction && !h.isExpandAction && String(h.text || '').trim().length > 0
  );
  if (rows.length === 0) return '';
  const cutoff = Math.max(0, rows.length - recentSliceCount);
  const earlyPool = cutoff > 0 ? rows.slice(0, cutoff) : rows.slice(0, Math.min(4, rows.length));
  const userLines = earlyPool
    .filter((h) => h.role === 'user' || (!h.role && !['สติ', 'Sati', '思谛'].includes(h.speaker)))
    .slice(0, 6)
    .map((h) => String(h.text || '').replace(/\s+/g, ' ').trim().slice(0, 140));
  if (userLines.length === 0) return '';
  return userLines.join(' | ').slice(0, 420);
}

function getCardMeaningForTopic(card, topic, lang = 'th', subDomain = '') {
  if (!card) return '';
  const data = getLocalizedCardData(card, lang);
  if (subDomain === 'study') return data.work || data.core || '';
  if (subDomain === 'property') return data.money || data.work || data.core || '';
  if (['health', 'family', 'lucky', 'social', 'travel', 'legal'].includes(subDomain)) {
    return data.advice || data.core || '';
  }
  if (topic === 'work' && data.work) return data.work;
  if (topic === 'money' && data.money) return data.money;
  if (topic === 'love' && data.love) return data.love;
  return data.core || '';
}

function resolveLocalizedBirthCard(user, lang) {
  const maj = MAJOR_ARCANA.find((m) => (user.birthCard || '').startsWith(m.en));
  if (!maj) return user.birthCard || '';
  return getLocalizedCardLabelInline({ uid: `M_${maj.id}`, name: maj.en, th: maj.th }, lang);
}

const stripEnEnd = (s) => (s || '').replace(/\.$/, '').trim();
const stripZhEnd = (s) => (s || '').replace(/[。！？]$/, '').trim();

export function buildNatal10Reading(state, rawCards) {
  const lang = normalizeLang(state.lang);
  const cards = hydrateDeckCards(rawCards);
  const nick = state.user.nickname || (lang === 'en' ? 'my friend' : lang === 'zh' ? '朋友' : 'เพื่อน');
  const cPresent = cards[0];
  const cObstacle = cards[1];
  const cGoal = cards[4];
  const cNear = cards[5];
  const cOutcome = cards[9];

  const dayI18n = THAKSA_DAY_I18N[state.user.dayName]?.[lang];
  const birthLagna = state.user?.birthLagna?.available
    ? state.user.birthLagna
    : computeThaiSiderealLagna(state.user, { lang });
  const rawFullName = String(state.user?.fullname || state.user?.fullName || '').trim();
  const nameEnergy = rawFullName ? computeHolisticNameEnergy(rawFullName, { lang }) : { available: false };
  const outcomeTone = scoreCardPolarity(cOutcome);
  const rawAgeCompleted = state.user?.age ?? state.user?.annualThaksa?.ageCompleted;
  const ageCompleted = Number.isFinite(Number(rawAgeCompleted)) && Number(rawAgeCompleted) >= 0
    ? Math.trunc(Number(rawAgeCompleted))
    : null;
  const quint = computeTarotQuintessence(cards, { lang });

  const revCards = cards.filter((c) => Boolean(c?.reversed));
  const revTitle = (c, d, lng) => {
    const b = formatCardOrientationBadge(c, lng);
    return b ? `${d.title} ${b}` : d.title;
  };

  if (lang === 'en') {
    const dayText = dayI18n?.day || state.user.dayName;
    const elemText = dayI18n?.elem || state.user.elemShort || 'Balanced';
    const traitText = dayI18n?.trait || 'thoughtful and action-oriented';
    const hasNameThaksa = state.user.thaksaDetails?.hasNameThaksa !== false && Boolean(rawFullName);
    const nameClause = hasNameThaksa && nameEnergy.available ? `, and your ${nameEnergy.shortOfflineClause}` : '';
    const lagnaClause = birthLagna?.available ? ` (${birthLagna.summaryLabel})` : '';
    const ageClauseEn = ageCompleted !== null ? ` at age ${ageCompleted}` : '';

    const p1 = `Good to sit with you, ${nick}. Born on ${dayText} (${elemText} birth-day element)${lagnaClause} with ${resolveLocalizedBirthCard(state.user, 'en')}${ageClauseEn}, you’re naturally ${traitText}${nameClause}.`;

    const dPres = getLocalizedCardData(cPresent, 'en');
    const dObs = getLocalizedCardData(cObstacle, 'en');
    const dGoal = getLocalizedCardData(cGoal, 'en');
    const dNear = getLocalizedCardData(cNear, 'en');
    const dOut = getLocalizedCardData(cOutcome, 'en');

    const revNoteEn = revCards.length > 0
      ? ` ${revCards.length} reversed card${revCards.length > 1 ? 's' : ''} here signal internalized or delayed energy waiting for deliberate alignment.`
      : '';
    const p2 = `Across the 10 cards you pulled, things right now sit on ${revTitle(cPresent, dPres, 'en')} — ${dPres.core} Meanwhile, ${revTitle(cObstacle, dObs, 'en')} shows the friction crossing your path: ${dObs.core} For work, ${revTitle(cGoal, dGoal, 'en')} highlights: ${dGoal.work} On money, ${revTitle(cNear, dNear, 'en')} adds: ${dNear.money}${revNoteEn}`;

    const advice = dOut.advice || dObs.advice || dGoal.advice;
    const outcomeLine = outcomeTone === 'caution'
      ? `Don’t force the pace blindly right now, ${nick}`
      : outcomeTone === 'favorable'
        ? `Momentum is genuinely opening up for you, ${nick}`
        : `How this lands comes down to steady balance, ${nick}`;
    const quintClauseEn = quint?.shortOfflineClause ? ` (${quint.shortOfflineClause})` : '';
    const p3 = `All of this lands at ${revTitle(cOutcome, dOut, 'en')} — ${dOut.core} ${outcomeLine} — ${advice}${quintClauseEn}`;

    return `${p1}\n\n${p2}\n\n${p3}`;
  }

  if (lang === 'zh') {
    const dayText = dayI18n?.day || state.user.dayName;
    const elemText = dayI18n?.elem || state.user.elemShort || '调和';
    const traitText = dayI18n?.trait || '心思清晰、重在实干';
    const hasNameThaksa = state.user.thaksaDetails?.hasNameThaksa !== false && Boolean(rawFullName);
    const nameClause = hasNameThaksa && nameEnergy.available ? `，同时${nameEnergy.shortOfflineClause}` : '';
    const lagnaClause = birthLagna?.available ? `（${birthLagna.summaryLabel}）` : '';
    const ageClauseZh = ageCompleted !== null ? `在 ${ageCompleted} 周岁的当下，` : '';

    const p1 = `${nick}你好，${ageClauseZh}把你的${dayText}（泰历生辰${elemText}元素）${lagnaClause}和本命牌 ${resolveLocalizedBirthCard(state.user, 'zh')} 连起来看，你天生${traitText}${nameClause}。`;

    const dPres = getLocalizedCardData(cPresent, 'zh');
    const dObs = getLocalizedCardData(cObstacle, 'zh');
    const dGoal = getLocalizedCardData(cGoal, 'zh');
    const dNear = getLocalizedCardData(cNear, 'zh');
    const dOut = getLocalizedCardData(cOutcome, 'zh');

    const revNoteZh = revCards.length > 0
      ? ` 牌阵中有 ${revCards.length} 张逆位牌，表示部分能量暂时内收或放缓，需要先把内在顾虑理顺。`
      : '';
    const p2 = `从你选出的这 10 张牌来看，当下主轴落在 ${revTitle(cPresent, dPres, 'zh')}，${dPres.core} 眼前的关键阻力或变量在于 ${revTitle(cObstacle, dObs, 'zh')}，${dObs.core} 事业上 ${revTitle(cGoal, dGoal, 'zh')} 显示${dGoal.work} 财运上 ${revTitle(cNear, dNear, 'zh')} 则提醒${dNear.money}${revNoteZh}`;

    const advice = dOut.advice || dObs.advice || dGoal.advice;
    const outcomeLine = outcomeTone === 'caution'
      ? `现阶段先别急着硬冲，${nick}`
      : outcomeTone === 'favorable'
        ? `眼下顺势已经打开，${nick}`
        : `这段走势关键看你如何拿捏分寸，${nick}`;
    const quintClauseZh = quint?.shortOfflineClause ? `（${quint.shortOfflineClause}）` : '';
    const p3 = `整体走向收在 ${revTitle(cOutcome, dOut, 'zh')}，${dOut.core} ${outcomeLine}——${advice}${quintClauseZh}`;

    return `${p1}\n\n${p2}\n\n${p3}`;
  }

  const dayObj = THAKSA_GROUPS.find((g) => `วัน${g.name}` === state.user.dayName);
  const elemShort = state.user.elemShort || dayObj?.elem || 'พื้นฐาน';
  const hasNameThaksa = state.user.thaksaDetails?.hasNameThaksa !== false && Boolean(rawFullName);
  const nameClause = hasNameThaksa && nameEnergy.available
    ? ` และ${nameEnergy.shortOfflineClause}`
    : '';
  const lagnaClause = birthLagna?.available ? ` ร่วมกับ${birthLagna.summaryLabel}` : '';
  const shortTrait = dayObj?.trait || 'คิดจริงทำจริง';
  const ageClauseTh = ageCompleted !== null ? `ในวัย ${ageCompleted} ปีบริบูรณ์นี้ ` : '';

  const p1 = `สวัสดี${nick} ${ageClauseTh}พอผูกพื้นดวง${state.user.dayName} (ธาตุ${elemShort}ตามวันเกิด)${lagnaClause} เข้ากับไพ่ประจำตัว ${state.user.birthCard} แล้ว ภาพของ${nick}ชัดเลยว่าเป็นคน${shortTrait}${nameClause}`;

  const thLbl = (c) => getLocalizedCardLabelInline(c, 'th');
  const workVerb = scoreCardPolarity(cGoal) === 'caution' ? 'เตือนตรงๆ ว่า' : 'ชี้ว่า';
  const moneyVerb = scoreCardPolarity(cNear) === 'caution' ? 'ที่ต้องระวังตรงที่' : 'ซึ่ง';
  const revNoteTh = revCards.length > 0
    ? ` โดยมีไพ่กลับหัว ${revCards.length} ใบที่สะท้อนพลังงานที่ยังชะลอหรือติดค้างจากภายใน รอให้จัดจังหวะใหม่`
    : '';
  const p2 = `จากไพ่ 10 ใบที่${nick}เลือกขึ้นมา ตอนนี้เรื่องหลักอยู่ที่ ${thLbl(cPresent)} คือ${cPresent.core} โดยมีโจทย์ตรงหน้าผ่าน ${thLbl(cObstacle)} ตรงที่${cObstacle.core} ส่วนเรื่องงานมี ${thLbl(cGoal)} ${workVerb}${getCardMeaningForTopic(cGoal, 'work')} ขณะที่เรื่องเงินมากับ ${thLbl(cNear)} ${moneyVerb}${getCardMeaningForTopic(cNear, 'money')}${revNoteTh}`;

  const advice = cOutcome.advice || cObstacle.advice || cGoal.advice;
  const quintClauseTh = quint?.shortOfflineClause ? ` (${quint.shortOfflineClause})` : '';
  const p3 = outcomeTone === 'caution'
    ? `ภาพรวมปลายทางไปจบที่ ${thLbl(cOutcome)} ที่เตือนให้ระวังว่า${cOutcome.core} จังหวะนี้${nick}อย่าเพิ่งรีบฝืนดันนะ — ${advice}${quintClauseTh}`
    : outcomeTone === 'favorable'
      ? `ภาพรวมปลายทางมาตกในจังหวะเกื้อหนุนที่ ${thLbl(cOutcome)} ชี้ว่า${cOutcome.core} ทิศทางรอบนี้เป็นใจให้ค่อยๆ ไปต่อได้เลย — ${advice}${quintClauseTh}`
      : `ภาพรวมปลายทางมาตกที่ ${thLbl(cOutcome)} ซึ่งสะท้อนว่า${cOutcome.core} จุดชี้ขาดรอบนี้อยู่ที่การปรับสมดุลให้พอดี — ${advice}${quintClauseTh}`;

  return `${p1}\n\n${p2}\n\n${p3}`;
}

export function analyzeCardElementalSynergy(cards, lang = 'th') {
  if (cards.length < 2) return '';
  const target = normalizeLang(lang);
  const suits = cards.map((c) => c.suit);
  const count = (s) => suits.filter((x) => x === s).length;
  const warnCount = cards.filter((c) => scoreCardPolarity(c) === 'caution').length;

  if (target === 'en') {
    if (count('Major') >= 2) return 'Multiple Major Arcana show this chapter carries lasting weight, not just a passing mood.';
    if (count('Wands') >= 2) return 'Strong Wands fire gives you drive, just guard against rushing ahead of details.';
    if (count('Swords') >= 2) return 'Multiple Swords show the real tangle sits in overthinking and conversations needing plain clarity.';
    if (count('Pentacles') >= 2) return 'Strong Pentacles mean results here come down to real numbers, steady execution, and discipline.';
    if (count('Cups') >= 2) return 'Cups lead the spread — feelings and human dynamics outweigh what looks neat on paper.';
    if (suits.includes('Wands') && suits.includes('Pentacles')) {
      return warnCount >= 2
        ? 'Drive (Wands) is rubbing against cash or resource limits (Pentacles) — pushing harder the same way drains energy.'
        : 'Fire (Wands) meets Earth (Pentacles): ideas you actually execute now can turn into real income.';
    }
    if (suits.includes('Swords') && suits.includes('Cups')) return 'Head (Swords) and heart (Cups) are pulling in opposite directions, keeping you hesitant.';
    return '';
  }

  if (target === 'zh') {
    if (count('Major') >= 2) return '连续出现多张大阿卡纳，说明这件事带有阶段转折分量，不只是一时小插曲。';
    if (count('Wands') >= 2) return '权杖火元素偏旺，行动力十足，但要防止心急求快而漏掉关键步骤。';
    if (count('Swords') >= 2) return '宝剑牌偏多，眼下的症结多半在思虑过重，以及需要把话摊开讲清楚。';
    if (count('Pentacles') >= 2) return '星币连排，这件事最终拼的是真金白银、扎实交付与日常自律，没有捷径。';
    if (count('Cups') >= 2) return '圣杯占主导，当事人之间的感受与默契比纸面道理更有决定性。';
    if (suits.includes('Wands') && suits.includes('Pentacles')) {
      return warnCount >= 2
        ? '想冲的劲头（权杖）正撞上资金或人手约束（星币），老方法硬推会很吃力。'
        : '权杖火行动力遇上星币实操土气，这轮想到的事认真做下来很机会变成实实在在的收入。';
    }
    if (suits.includes('Swords') && suits.includes('Cups')) return '脑子想一套（宝剑）、心里感受却是另一套（圣杯），所以一时还拿不定主意。';
    return '';
  }

  if (count('Major') >= 2) return 'ไพ่ใหญ่ขึ้นมาติดกันแบบนี้ แปลว่าเรื่องนี้ส่งผลยาวระดับเปลี่ยนจังหวะชีวิต ไม่ใช่เรื่องผ่านๆ';
  if (count('Wands') >= 2) return 'ธาตุไฟจากไพ่ไม้เท้าหนุนกันชัด ไฟลุยเต็มร้อยแต่ระวังใจร้อนอยากเห็นผลเร็วเกินเหตุ';
  if (count('Swords') >= 2) return 'ไพ่ดาบขึ้นมาหลายใบ บอกชัดว่าปัญหาตอนนี้อยู่ที่ความคิดเยอะและการสื่อสารที่ต้องคุยกันให้เคลียร์';
  if (count('Pentacles') >= 2) return 'ไพ่เหรียญเรียงกันแน่น เรื่องนี้วัดกันที่เงินจริง ผลงานจริง และวินัยล้วนๆ ไม่มีทางลัด';
  if (count('Cups') >= 2) return 'ไพ่ถ้วยนำหน้าชัด ความรู้สึกและใจของคนเกี่ยวข้องมีน้ำหนักกว่าเหตุผลบนกระดาษ';
  if (suits.includes('Wands') && suits.includes('Pentacles')) {
    return warnCount >= 2
      ? 'พลังลุย (ไม้เท้า) กำลังชนกับข้อจำกัดเรื่องฐานเงิน/กำลังคน (เหรียญ) ทำแบบเดิมจะเหนื่อยแต่ไม่คุ้มแรง'
      : 'ไฟจากไม้เท้ามาเจอดินจากเหรียญ แปลว่าสิ่งที่คิดและลงมือทำรอบนี้แปลงเป็นเงินจริงได้';
  }
  if (suits.includes('Swords') && suits.includes('Cups')) return 'ไพ่ดาบชนกับไพ่ถ้วยพอดี หัวคิดอย่างหนึ่งแต่ใจรู้สึกอีกทาง เลยยังลังเลไม่จบ';
  return '';
}

const ELEM_TH_TO_GD = { ไฟ: 'fire', ดิน: 'earth', ลม: 'air', น้ำ: 'water' };

export function computeAstroCardIntersection(userProfile, cards, lang = 'th', options = {}) {
  const target = normalizeLang(lang);
  const list = hydrateDeckCards(Array.isArray(cards) ? cards : []).filter(
    (c) => c && typeof c === 'object' && (c.uid || c.name)
  );
  const u = userProfile && typeof userProfile === 'object' ? userProfile : null;
  const birth = u ? resolveBirthComponents(u) : null;
  const hasExplicitRef = options?.referenceDate != null;
  const targetRefIso = hasExplicitRef ? getBangkokCalendarParts(options.referenceDate).isoDate : null;
  const needsFreshNatal = Boolean(
    birth && (
      !u?.zodiacSign
      || !u?.annualThaksa
      || !u?.annualThaksa?.referenceDateISO
      || typeof u?.age !== 'number'
      || (targetRefIso && u.annualThaksa.referenceDateISO !== targetRefIso)
    )
  );
  const ext = needsFreshNatal ? computeExtendedNatalContext(u, options?.referenceDate) : null;

  let userZodiac = null;
  if (u?.zodiacSign) {
    const zKey = typeof u.zodiacSign === 'string'
      ? u.zodiacSign.trim().toLowerCase()
      : String(u.zodiacSign.key || '').trim().toLowerCase();
    userZodiac = WESTERN_ZODIAC_LIST.find((z) => z.key === zKey) || (typeof u.zodiacSign === 'object' ? u.zodiacSign : null);
  } else if (ext?.zodiacSign) {
    userZodiac = ext.zodiacSign;
  }
  const userZodiacIdx = userZodiac ? WESTERN_ZODIAC_LIST.findIndex((z) => z.key === userZodiac.key) : -1;
  const userZodiacGdElem = userZodiac?.elem ? (ELEM_TH_TO_GD[userZodiac.elem] || '') : '';

  const annual = ext?.annualThaksa || (u?.annualThaksa?.roles ? u.annualThaksa : null);
  let birthGroupIdx = -1;
  if (u?.dayName) {
    birthGroupIdx = THAKSA_GROUPS.findIndex((g) => `วัน${g.name}` === u.dayName || g.name === u.dayName);
  }
  if (birthGroupIdx < 0 && birth) {
    birthGroupIdx = resolveThaksaBirthGroupIdx(birth, u?.birthTime, u);
  }
  const birthPlanet = birthGroupIdx >= 0
    ? THAKSA_GROUPS[birthGroupIdx].planet
    : (normalizeThaiPlanetKey(u?.planet || u?.dayName) || annual?.roles?.find((r) => r.role === 'บริวาร' || r.natalRole === 'บริวาร')?.planet || '');
  const userDayGdElem = ELEM_TH_TO_GD[u?.elemShort || (birthGroupIdx >= 0 ? THAKSA_GROUPS[birthGroupIdx].elem : '')] || '';
  const birthDayName = u?.dayName || (birthGroupIdx >= 0 ? `วัน${THAKSA_GROUPS[birthGroupIdx].name}` : '');
  const lagna = u?.birthLagna?.available
    ? u.birthLagna
    : (u ? computeThaiSiderealLagna(u, { lang: target }) : { available: false });

  const zodiacLinks = [];
  const planetLinks = [];
  const thaksaLinks = [];
  const thaiPairLinks = [];
  const courtMirrors = [];
  const matches = [];
  const prioritized = [];

  list.forEach((c) => {
    const gd = c.gd && typeof c.gd === 'object' ? c.gd : null;
    if (!gd) return;
    const cardTitle = getLocalizedCardLabelInline(c, target);
    const cardShort = getLocalizedCardShortName(c, target);
    const cZodiac = String(gd.zodiac || '').trim().toLowerCase();
    const cPlanet = String(gd.planet || '').trim().toLowerCase();
    const cElem = String(gd.gdElement || '').trim().toLowerCase();

    if (lagna?.available && cZodiac && lagna.sign?.key && cZodiac === lagna.sign.key) {
      const lSignLbl = lagna.sign?.[target] || lagna.sign?.th || cZodiac;
      const label = target === 'en'
        ? `${cardShort} hits your Birth-Time Lagna (${lSignLbl}) directly`
        : target === 'zh'
          ? `${cardShort}直接触动你的出生时辰命宫（${lSignLbl}）`
          : `${cardShort} ชนลัคนาเวลาเกิด (${lSignLbl}) ของคุณโดยตรง`;
      const item = {
        cardUid: c.uid,
        cardName: c.name,
        cardTitle,
        reversed: Boolean(c.reversed),
        cardZodiac: cZodiac,
        userZodiac: lagna.sign.key,
        relation: 'lagna_sign',
        label
      };
      zodiacLinks.push(item);
      matches.push({ type: 'lagna', cardUid: c.uid, cardName: c.name, reversed: item.reversed, relation: 'lagna_sign', label });
      prioritized.push({ rank: 1, label });
    }

    if (lagna?.available && cPlanet && lagna.lordPlanetKey && cPlanet === lagna.lordPlanetKey) {
      const lordLbl = lagna.lordLabel || lagna.lordMeta?.[target] || lagna.lordPlanetKey;
      const label = target === 'en'
        ? `${cardShort} carries ${lordLbl}, your Lagna Lord`
        : target === 'zh'
          ? `${cardShort}对应你的命主星${lordLbl}`
          : `${cardShort} ตรงดาวตนุลัคน์ (${lordLbl}) ตามเวลาเกิดของคุณ`;
      const item = {
        cardUid: c.uid,
        cardName: c.name,
        cardTitle,
        reversed: Boolean(c.reversed),
        cardPlanet: cPlanet,
        userPlanet: lagna.lordPlanetKey,
        dayName: birthDayName,
        relation: 'lagna_lord',
        label
      };
      planetLinks.push(item);
      matches.push({ type: 'lagna_lord', cardUid: c.uid, cardName: c.name, reversed: item.reversed, relation: 'lagna_lord', label });
      prioritized.push({ rank: 1, label });
    }

    if (cZodiac && userZodiacIdx >= 0) {
      const cIdx = WESTERN_ZODIAC_LIST.findIndex((z) => z.key === cZodiac);
      if (cIdx >= 0) {
        let relation = '';
        if (cIdx === userZodiacIdx) relation = 'same_sign';
        else if (WESTERN_ZODIAC_LIST[cIdx].elem === userZodiac.elem) relation = 'same_element';
        else if ((userZodiacIdx + 6) % 12 === cIdx) relation = 'opposite_sign';
        if (relation) {
          const zLbl = getLocalizedAstroLabel('z', cZodiac, target);
          const uZLbl = getLocalizedAstroLabel('z', userZodiac.key, target);
          const label = target === 'en'
            ? (relation === 'same_sign'
                ? `${cardShort} mirrors your ${uZLbl} sign`
                : relation === 'same_element'
                  ? `${cardShort} (${zLbl}) harmonizes in element with ${uZLbl}`
                  : `${cardShort} (${zLbl}) opposes ${uZLbl} polarity`)
            : target === 'zh'
              ? (relation === 'same_sign'
                  ? `${cardShort}正对应你的本命${uZLbl}`
                  : relation === 'same_element'
                    ? `${cardShort}（${zLbl}）与${uZLbl}同元素共振`
                    : `${cardShort}（${zLbl}）与${uZLbl}形成对宫张力`)
              : (relation === 'same_sign'
                  ? `${cardShort} ตรงกับ${uZLbl}ของคุณ`
                  : relation === 'same_element'
                    ? `${cardShort} (${zLbl}) เสริมธาตุเดียวกับ${uZLbl}`
                    : `${cardShort} (${zLbl}) อยู่ขั้วตรงข้ามกับ${uZLbl}`);
          const item = {
            cardUid: c.uid,
            cardName: c.name,
            cardTitle,
            reversed: Boolean(c.reversed),
            cardZodiac: cZodiac,
            userZodiac: userZodiac.key,
            relation,
            label
          };
          zodiacLinks.push(item);
          matches.push({ type: 'zodiac', cardUid: c.uid, cardName: c.name, reversed: item.reversed, relation, label });
          prioritized.push({ rank: relation === 'same_sign' ? 3 : 6, label });
        }
      }
    }

    if (cPlanet && birthPlanet && cPlanet === birthPlanet) {
      const pLbl = getLocalizedAstroLabel('p', cPlanet, target);
      const label = target === 'en'
        ? `${cardShort} carries ${pLbl}, your birth-day ruler`
        : target === 'zh'
          ? `${cardShort}由你的出生日主星${pLbl}掌管`
          : `${cardShort} ครองดาว${pLbl}ประจำวันเกิดของคุณ`;
      const item = {
        cardUid: c.uid,
        cardName: c.name,
        cardTitle,
        reversed: Boolean(c.reversed),
        cardPlanet: cPlanet,
        userPlanet: birthPlanet,
        dayName: birthDayName,
        relation: 'natal_ruler',
        label
      };
      planetLinks.push(item);
      matches.push({ type: 'planet', cardUid: c.uid, cardName: c.name, reversed: item.reversed, relation: 'natal_ruler', label });
      prioritized.push({ rank: 4, label });
    }

    if (cPlanet && annual) {
      const checks = [
        ['siJon', annual.siJon, 'ศรี', 'favorable', 1],
        ['dejJon', annual.dejJon, 'เดช', 'authority', 2],
        ['kalakiniJon', annual.kalakiniJon, 'กาลกิณี', 'caution', 0],
        ['fallingHouse', annual.fallingHouse, 'fallingHouse', 'focal', 5]
      ];
      checks.forEach(([roleKey, roleObj, baseRole, tone, rank]) => {
        if (!roleObj || String(roleObj.planet || '').toLowerCase() !== cPlanet) return;
        const pLbl = getLocalizedAstroLabel('p', cPlanet, target);
        const roleLbl = roleKey === 'fallingHouse'
          ? (target === 'en' ? 'Annual Falling House' : target === 'zh' ? '流年落宫' : 'ตกภูมิประจำปี')
          : getLocalizedThaksaRole(baseRole, target, true);
        const label = target === 'en'
          ? `${cardShort} (${pLbl}) activates ${roleLbl}`
          : target === 'zh'
            ? `${cardShort}（${pLbl}）触动${roleLbl}`
            : `${cardShort} (ดาว${pLbl}) ตรง${roleLbl}`;
        const item = {
          cardUid: c.uid,
          cardName: c.name,
          cardTitle,
          reversed: Boolean(c.reversed),
          cardPlanet: cPlanet,
          thaksaRole: roleKey,
          thaksaRoleLabel: roleLbl,
          dayName: roleObj.dayName || '',
          tone,
          label
        };
        thaksaLinks.push(item);
        matches.push({ type: 'thaksa', cardUid: c.uid, cardName: c.name, reversed: item.reversed, relation: roleKey, label });
        prioritized.push({ rank, label });
      });
    }

    if (gd.category === 'court') {
      const personality = typeof gd.courtPersonality === 'string'
        ? gd.courtPersonality
        : (gd.courtPersonality?.[target] || gd.courtPersonality?.en || gd.courtPersonality?.th || '');
      const elementResonance = Boolean(cElem && (cElem === userZodiacGdElem || cElem === userDayGdElem));
      const elementSource = (cElem && cElem === userZodiacGdElem && cElem === userDayGdElem)
        ? 'both'
        : (cElem && cElem === userDayGdElem)
          ? 'birth_day_thaksa'
          : (cElem && cElem === userZodiacGdElem)
            ? 'western_tropical'
            : null;
      const spanVal = gd.zodiacSpan;
      const zodiacSpanMatch = Boolean(
        userZodiac?.key && (
          cZodiac === userZodiac.key
          || (Array.isArray(spanVal) && spanVal.some((s) => String(s).toLowerCase().includes(userZodiac.key)))
          || (typeof spanVal === 'string' && spanVal.toLowerCase().includes(userZodiac.key))
        )
      );
      const label = target === 'en'
        ? `${cardShort} (${gd.subElement}): ${personality}`
        : target === 'zh'
          ? `${cardShort}（${gd.subElement}）：${personality}`
          : `${cardShort} (${gd.subElement}): ${personality}`;
      const item = {
        cardUid: c.uid,
        cardName: c.name,
        cardTitle,
        reversed: Boolean(c.reversed),
        subElement: gd.subElement || null,
        zodiacSpan: gd.zodiacSpan || null,
        personality,
        elementResonance,
        elementSource,
        zodiacSpanMatch,
        label
      };
      courtMirrors.push(item);
      if (elementResonance || zodiacSpanMatch || personality) {
        matches.push({
          type: 'court',
          cardUid: c.uid,
          cardName: c.name,
          reversed: item.reversed,
          relation: zodiacSpanMatch ? 'zodiac_span' : (elementResonance ? 'element_resonance' : 'court_persona'),
          label
        });
      }
      if (elementResonance || zodiacSpanMatch) {
        prioritized.push({ rank: 5.5, label });
      } else if (u && personality) {
        prioritized.push({ rank: 7, label });
      }
    }
  });

  const qProfile = options?.questionProfile || { topic: 'general', subDomain: 'general', intent: 'explain' };
  const domainThaksa = selectDomainThaksaFocus(
    u ? { ...u, planet: birthPlanet || u.planet, dayName: birthDayName || u.dayName } : {},
    annual,
    qProfile,
    { lang: target, cards: list, isNatal10: Boolean(options?.isNatal10) }
  );

  if (domainThaksa?.birthVsFallingPair && !['none', 'neutral'].includes(domainThaksa.birthVsFallingPair.primaryRelation)) {
    const bp = domainThaksa.birthVsFallingPair;
    const label = bp.summary;
    thaiPairLinks.push({ type: 'birth_vs_annual', ...bp, label });
    matches.push({ type: 'thai_pair', relation: bp.primaryRelation, label });
    prioritized.push({ rank: 4.6, label });
  }

  (domainThaksa?.cardPlanetPairs || []).forEach((cp) => {
    const label = target === 'zh'
      ? `${cp.cardName}（${cp.summary}）`
      : `${cp.cardName} (${cp.summary})`;
    thaiPairLinks.push({ type: 'card_vs_thaksa', ...cp, label });
    matches.push({
      type: 'thai_pair',
      cardUid: cp.cardUid,
      cardName: cp.cardName,
      relation: cp.primaryRelation,
      targetType: cp.targetType,
      label
    });
    prioritized.push({ rank: cp.targetType === 'birth' ? 4.2 : 4.8, label });
  });

  prioritized.sort((a, b) => a.rank - b.rank);
  const highlights = [];
  const seenHl = new Set();
  for (const p of prioritized) {
    if (!seenHl.has(p.label)) {
      seenHl.add(p.label);
      highlights.push(p.label);
      if (highlights.length >= 4) break;
    }
  }

  const hasMatches = zodiacLinks.length > 0 || planetLinks.length > 0 || thaksaLinks.length > 0
    || thaiPairLinks.length > 0
    || courtMirrors.some((m) => m.elementResonance || m.zodiacSpanMatch);

  let summary = '';
  if (highlights.length > 0 && u) {
    const prefix = target === 'en'
      ? 'Astro Link: '
      : target === 'zh'
        ? '星象呼应：'
        : 'จุดเชื่อมดวงกับหน้าไพ่: ';
    const joined = `${prefix}${highlights.join(' · ')}`;
    summary = joined.length > 280 ? trimToCompleteClause(joined, 280) : joined;
  }

  return {
    hasMatches,
    userAstro: {
      zodiac: userZodiac ? userZodiac.key : null,
      birthPlanet: birthPlanet || null,
      birthDayName,
      birthDayElement: u?.elemShort || (birthGroupIdx >= 0 ? THAKSA_GROUPS[birthGroupIdx].elem : null),
      tropicalZodiacElement: userZodiac?.elem || null,
      ageCompleted: annual?.ageCompleted ?? ext?.age ?? (typeof u?.age === 'number' ? u.age : null),
      annualThaksaAgeYung: annual?.ageYung ?? null,
      fallingHousePlanet: annual?.fallingHouse?.planet || null
    },
    matches,
    zodiacLinks,
    planetLinks,
    thaksaLinks,
    thaiPairLinks,
    birthVsAnnualPair: domainThaksa?.birthVsFallingPair || null,
    domainThaksa,
    courtMirrors,
    highlights,
    summary
  };
}

const SUIT_GD_ELEM = { Wands: 'fire', Cups: 'water', Swords: 'air', Pentacles: 'earth' };
const GD_ELEM_LABEL = {
  fire: { th: 'ไฟ', en: 'Fire', zh: '火元素' },
  earth: { th: 'ดิน', en: 'Earth', zh: '土元素' },
  air: { th: 'ลม', en: 'Air', zh: '风元素' },
  water: { th: 'น้ำ', en: 'Water', zh: '水元素' }
};

function resolveCardGdElement(card) {
  const fromGd = String(card?.gd?.gdElement || '').trim().toLowerCase();
  if (GD_ELEM_LABEL[fromGd]) return fromGd;
  if (SUIT_GD_ELEM[card?.suit]) return SUIT_GD_ELEM[card.suit];
  const uidPrefix = String(card?.uid || '').split('_')[0];
  if (SUIT_GD_ELEM[uidPrefix]) return SUIT_GD_ELEM[uidPrefix];
  return ELEM_TH_TO_GD[String(card?.element || '').trim()] || '';
}

function classifyBirthElementBridge(cardElem, userElem) {
  if (!cardElem || !userElem) return 'neutral';
  if (cardElem === userElem) return 'same';
  if ((cardElem === 'fire' && userElem === 'air') || (cardElem === 'air' && userElem === 'fire')) return 'support';
  if ((cardElem === 'earth' && userElem === 'water') || (cardElem === 'water' && userElem === 'earth')) return 'support';
  if ((cardElem === 'fire' && userElem === 'water') || (cardElem === 'water' && userElem === 'fire')) return 'tension';
  if ((cardElem === 'air' && userElem === 'earth') || (cardElem === 'earth' && userElem === 'air')) return 'tension';
  return 'complement';
}

function buildElementalPosBridgeText(card, posLabel, cardElem, userElem, dayLabel, target) {
  const cLbl = GD_ELEM_LABEL[cardElem]?.[target] || '';
  const uLbl = GD_ELEM_LABEL[userElem]?.[target] || '';
  const rel = classifyBirthElementBridge(cardElem, userElem);
  const rev = Boolean(card?.reversed);

  if (target === 'en') {
    if (!cLbl || !uLbl) {
      return `Connects to your ${dayLabel || 'natal'} foundation through "${posLabel}"${rev ? ' (turned inward to resolve friction)' : ''}.`;
    }
    if (rel === 'same') {
      return `${cLbl} energy matches your ${uLbl} birth element${dayLabel ? ` (${dayLabel})` : ''} directly in "${posLabel}"${rev ? ' — watch over-intensity here' : ' — acts as your natural instinct'}.`;
    }
    if (rel === 'support') {
      return `${cLbl} card supports your ${uLbl} birth element in "${posLabel}"${rev ? ' once internal hesitation clears' : ' — smooth tailwind for moving forward'}.`;
    }
    if (rel === 'tension') {
      return `${cLbl} contrasts your ${uLbl} birth element in "${posLabel}" — signals a deliberate adjustment point in your chart.`;
    }
    return `${cLbl} anchors your ${uLbl} birth energy within "${posLabel}"${rev ? ' (ask for steady pacing)' : ' — invites practical balance'}.`;
  }

  if (target === 'zh') {
    if (!cLbl || !uLbl) {
      return `通过“${posLabel}”呼应你的${dayLabel || '本命'}根基${rev ? '（逆位提示先厘清内在阻碍）' : ''}。`;
    }
    if (rel === 'same') {
      return `牌面${cLbl}与你的生辰${uLbl}${dayLabel ? `（${dayLabel}）` : ''}同气相求，落在“${posLabel}”体现你的本能反应。`;
    }
    if (rel === 'support') {
      return `牌面${cLbl}生助你的本命${uLbl}，在“${posLabel}”带来顺势推力${rev ? '，理顺节奏即可发力' : ''}。`;
    }
    if (rel === 'tension') {
      return `牌面${cLbl}与你的本命${uLbl}形成张力，提示你在“${posLabel}”需要刻意调和与稳住步调。`;
    }
    return `牌面${cLbl}与你的本命${uLbl}互补，引导你在“${posLabel}”兼顾理想与落地。`;
  }

  if (!cLbl || !uLbl) {
    return `สะท้อนจังหวะพื้นฐานดวง${dayLabel ? `คนเกิด${dayLabel}` : 'ของคุณ'}ผ่านตำแหน่ง "${posLabel}"${rev ? ' (พลังกลับหัวเตือนให้เช็กปมค้างคาภายใน)' : ''}`;
  }
  if (rel === 'same') {
    return `ธาตุ${cLbl}ของไพ่ตรงกับธาตุ${uLbl}ประจำวันเกิด${dayLabel ? ` (${dayLabel})` : ''} ในตำแหน่ง "${posLabel}"${rev ? ' — ระวังอารมณ์หรือแรงผลักดันที่มากเกินพอดี' : ' — ขับจริตธรรมชาติของคุณออกมาชัดที่สุด'}`;
  }
  if (rel === 'support') {
    return `ธาตุ${cLbl}ช่วยหนุนธาตุ${uLbl}ตามวันเกิดของคุณในตำแหน่ง "${posLabel}"${rev ? ' — พอคลี่คลายจุดลังเลได้จะขยับต่อได้ไว' : ' — เป็นจังหวะเกื้อหนุนให้เรื่องนี้เดินต่อได้ราบรื่น'}`;
  }
  if (rel === 'tension') {
    return `ธาตุ${cLbl}ปะทะกับธาตุ${uLbl}ตามวันเกิดในตำแหน่ง "${posLabel}"${rev ? ' — เตือนให้ชะลอและปรับวิธีรับมือให้สมดุล' : ' — เป็นจุดทดสอบให้ปรับจังหวะให้เข้ากับฐานดวง'}`;
  }
  return `ธาตุ${cLbl}ถ่วงดุลกับธาตุ${uLbl}ตามวันเกิดในตำแหน่ง "${posLabel}"${rev ? ' — อย่ารีบเร่ง ค่อยๆ จัดระบบให้เข้าที่' : ' — ช่วยเติมมุมมองที่ฐานดวงยังขาดในเรื่องนี้'}`;
}

export function buildNatalDrawerInsight(userProfile = {}, natalCards = [], lang = 'th', options = {}) {
  const target = normalizeLang(lang);
  const cards = hydrateDeckCards(Array.isArray(natalCards) ? natalCards : []);
  const posList = getLocalizedCelticPositions(target);

  const mergedUser = { ...(userProfile && typeof userProfile === 'object' ? userProfile : {}) };
  if (!mergedUser.dayName || !mergedUser.birthCard) {
    computeNatalProfile(mergedUser, options?.referenceDate);
  } else {
    const ext = computeExtendedNatalContext(mergedUser, options?.referenceDate);
    if (ext.annualThaksa) mergedUser.annualThaksa = ext.annualThaksa;
    if (ext.zodiacSign) mergedUser.zodiacSign = ext.zodiacSign;
    if (typeof ext.age === 'number') mergedUser.age = ext.age;
  }

  const intersection = computeAstroCardIntersection(mergedUser, cards, target, {
    isNatal10: true,
    referenceDate: options?.referenceDate
  });
  const quint = computeTarotQuintessence(cards, { lang: target });

  const astro = intersection.userAstro || {};
  const dayI18n = THAKSA_DAY_I18N[astro.birthDayName || mergedUser.dayName]?.[target];
  const dayLabel = dayI18n?.day || astro.birthDayName || mergedUser.dayName || '';
  const elemLabel = dayI18n?.elem || astro.birthDayElement || mergedUser.elemShort || '';
  const ageCompleted = typeof astro.ageCompleted === 'number'
    ? astro.ageCompleted
    : (typeof mergedUser.age === 'number' ? mergedUser.age : null);
  const birthCardLabel = resolveLocalizedBirthCard(mergedUser, target);
  const zodiacLabel = mergedUser.zodiacSign?.[target] || mergedUser.zodiacSign?.en || '';

  const displayName = String(mergedUser.fullname || mergedUser.fullName || mergedUser.nickname || '').trim();
  const subtitle = [displayName, dayLabel, birthCardLabel].filter(Boolean).join(' · ');

  const profileBadges = [];
  if (dayLabel || elemLabel || ageCompleted !== null) {
    if (target === 'en') {
      profileBadges.push(
        [dayLabel, elemLabel ? `${elemLabel} birth element` : '', ageCompleted !== null ? `Age ${ageCompleted}` : '']
          .filter(Boolean).join(' · ')
      );
    } else if (target === 'zh') {
      profileBadges.push(
        [dayLabel, elemLabel ? `本命${elemLabel}元素` : '', ageCompleted !== null ? `${ageCompleted} 周岁` : '']
          .filter(Boolean).join(' · ')
      );
    } else {
      profileBadges.push(
        [dayLabel, elemLabel ? `ธาตุ${elemLabel}ตามวันเกิด` : '', ageCompleted !== null ? `อายุ ${ageCompleted} ปีบริบูรณ์` : '']
          .filter(Boolean).join(' · ')
      );
    }
  }
  const annualSummary = mergedUser.annualThaksa ? formatAnnualThaksaSummary(mergedUser.annualThaksa, target) : '';
  if (annualSummary) profileBadges.push(annualSummary);
  const lagnaInfo = computeThaiSiderealLagna(mergedUser, { lang: target });
  if (lagnaInfo.available) {
    profileBadges.push(lagnaInfo.summaryLabel);
  }
  if (zodiacLabel || birthCardLabel) {
    profileBadges.push([zodiacLabel, birthCardLabel].filter(Boolean).join(' · '));
  }
  if (quint?.shortOfflineClause) {
    profileBadges.push(quint.shortOfflineClause);
  }

  const birthCardNameEn = String(mergedUser.birthCard || '').split('(')[0].trim().toLowerCase();
  const userDayGdElem = ELEM_TH_TO_GD[astro.birthDayElement || mergedUser.elemShort || ''] || '';

  const items = cards.map((card, idx) => {
    const posLabel = posList[idx] || `#${idx + 1}`;
    const cardLabel = getLocalizedCardLabelInline(card, target);
    const data = getLocalizedCardData(card, target);

    let meaning = data.core || '';
    if (card.reversed) {
      const diag = diagnoseReversedCard(card, { lang: target, posIndex: idx, totalCards: cards.length, posLabel });
      const nuance = diag?.constructiveReframe || getReversedEnergyNuance(card, target);
      if (nuance) {
        meaning = meaning ? `${meaning} — ${nuance}` : nuance;
      }
    }

    const links = [];
    const seenLink = new Set();
    const pushLink = (txt) => {
      const clean = String(txt || '').replace(/\s+/g, ' ').trim();
      if (clean && !seenLink.has(clean)) {
        seenLink.add(clean);
        links.push(clean);
      }
    };

    const cardThaksa = (intersection.thaksaLinks || []).filter((x) => x.cardUid === card.uid);
    const cardPlanets = (intersection.planetLinks || []).filter((x) => x.cardUid === card.uid);
    const cardZodiacs = (intersection.zodiacLinks || []).filter((x) => x.cardUid === card.uid);
    const cardPairs = (intersection.thaiPairLinks || []).filter((x) => x.cardUid === card.uid);
    const cardCourts = (intersection.courtMirrors || []).filter((x) => x.cardUid === card.uid);

    cardThaksa.forEach((x) => pushLink(x.label));
    cardPlanets.forEach((x) => pushLink(x.label));
    cardPairs.forEach((x) => pushLink(x.label));
    cardZodiacs.forEach((x) => pushLink(x.label));

    const isBirthCardMatch = Boolean(birthCardNameEn && String(card.name || '').trim().toLowerCase() === birthCardNameEn);
    if (isBirthCardMatch) {
      pushLink(
        target === 'en'
          ? `Directly matches your natal Birth Card in "${posLabel}" — mirrors your core identity.`
          : target === 'zh'
            ? `正是你的本命守护牌落在“${posLabel}”，直接映照核心性格与课题。`
            : `ตรงกับไพ่ประจำตัวตามวันเกิดของคุณในตำแหน่ง "${posLabel}" สะท้อนตัวตนหลักโดยตรง`
      );
    }

    if (quint?.majorUid && quint.majorUid === card.uid) {
      pushLink(
        target === 'en'
          ? 'Also serves as the Quintessence anchor summarizing all 10 natal cards.'
          : target === 'zh'
            ? '同时也是统摄整组十张牌的精髓主轴牌。'
            : 'ตรงกับไพ่แก่นรวมพลังของพื้นดวงทั้ง 10 ใบพอดี'
      );
    }

    cardCourts.forEach((x) => {
      if (x.elementResonance || x.zodiacSpanMatch) pushLink(x.label);
    });

    const cardElem = resolveCardGdElement(card);
    if (links.length < 2) {
      pushLink(buildElementalPosBridgeText(card, posLabel, cardElem, userDayGdElem, dayLabel, target));
    }

    const hasKalakini = cardThaksa.some((x) => x.thaksaRole === 'kalakiniJon');
    const hasEnemyPair = cardPairs.some((x) => x.primaryRelation === 'enemy');
    const hasPositiveThaksa = cardThaksa.some((x) => x.thaksaRole === 'siJon' || x.thaksaRole === 'dejJon');
    const hasFriendlyPair = cardPairs.some((x) => ['friend', 'power', 'same_element'].includes(x.primaryRelation));
    const hasSameSign = cardZodiacs.some((x) => x.relation === 'same_sign');
    const elemRel = classifyBirthElementBridge(cardElem, userDayGdElem);

    let tone = 'balanced';
    if (hasKalakini || hasEnemyPair || (card.reversed && elemRel === 'tension')) {
      tone = 'caution';
    } else if (!card.reversed && (hasPositiveThaksa || cardPlanets.length > 0 || isBirthCardMatch || hasFriendlyPair || hasSameSign || elemRel === 'support' || elemRel === 'same')) {
      tone = 'favorable';
    }

    return {
      index: idx,
      card,
      posLabel,
      cardLabel,
      meaning,
      destinySummary: links.slice(0, 2).join(' · '),
      tone
    };
  });

  return {
    overview: {
      displayName,
      subtitle,
      profileBadges,
      highlights: (intersection.highlights || []).slice(0, 3)
    },
    items
  };
}

export function computeElementalDignityInsight(cards = [], lang = 'th', options = {}) {
  const target = normalizeLang(lang);
  const list = hydrateDeckCards(cards);
  if (!list.length) return '';

  const dignity = analyzePositionalElementalDignity(list, {
    lang: target,
    isNatal10: Boolean(options?.isNatal10) || list.length >= 10
  });

  let early = 0;
  let mid = 0;
  let late = 0;
  let courts = 0;
  const gdTags = [];

  list.forEach((c) => {
    const first = (c.name || '').split(' ')[0];
    if (['Ace', 'Two', 'Three'].includes(first)) early += 1;
    else if (['Four', 'Five', 'Six'].includes(first)) mid += 1;
    else if (['Seven', 'Eight', 'Nine', 'Ten'].includes(first)) late += 1;
    else if (['Page', 'Knight', 'Queen', 'King'].includes(first)) courts += 1;

    if (gdTags.length < 3 && c.gd) {
      const shortName = getLocalizedCardShortName(c, target);
      const attr = c.gd.planet
        ? getLocalizedAstroLabel('p', c.gd.planet, target)
        : c.gd.zodiac
          ? getLocalizedAstroLabel('z', c.gd.zodiac, target)
          : (c.gd.subElement || '');
      if (attr) gdTags.push(`${shortName} (${attr})`);
    }
  });

  const pairLine = dignity.promptSummary || dignity.legacyTag;
  let cycleLine = '';
  let gdLine = '';

  if (target === 'en') {
    if (courts >= 2) cycleLine = 'Strong Court card presence shows real people or decisive personal stance steer this chapter.';
    else if (late > early && late >= 1) cycleLine = 'High numbered ranks (7–10) mark a culmination phase where finishing loose ends unlocks the next cycle.';
    else if (early > late && early >= 1) cycleLine = 'Early ranks (Ace–3) point to a fresh opening stage where framing clean boundaries early pays off most.';
    if (gdTags.length) gdLine = `Golden Dawn keys: ${gdTags.join(', ')}.`;
    return [pairLine, cycleLine, gdLine].filter(Boolean).join(' ');
  }

  if (target === 'zh') {
    if (courts >= 2) cycleLine = '宫廷牌偏多，关键变量落在具体当事人态度与你自身的处事姿态。';
    else if (late > early && late >= 1) cycleLine = '高数字牌（7–10）占比偏重，说明此事已走到收官或清理旧结的阶段。';
    else if (early > late && early >= 1) cycleLine = '初阶牌（1–3）起势，重点在于尽早立下清晰规则与起点框架。';
    if (gdTags.length) gdLine = `黄金黎明对应：${gdTags.join('、')}。`;
    return [pairLine, cycleLine, gdLine].filter(Boolean).join(' ');
  }

  if (courts >= 2) cycleLine = 'มีไพ่บุคคล (Court Cards) เด่นชัด ชี้ว่าตัวแปรสำคัญอยู่ที่ท่าทีของคนจริงหรือบทบาทที่เราต้องคุมเอง';
  else if (late > early && late >= 1) cycleLine = 'เลขไพ่ช่วงปลาย (7–10) เด่น สะท้อนว่าเรื่องนี้อยู่ในช่วงสะสางปิดจบรอบเพื่อขึ้นรอบใหม่';
  else if (early > late && early >= 1) cycleLine = 'เลขไพ่ช่วงต้น (1–3) เด่น บอกว่าเพิ่งเปิดประตูเริ่มต้น เหมาะกับการวางกรอบตั้งแต่ก้าวแรก';
  if (gdTags.length) gdLine = `รหัส Golden Dawn: ${gdTags.join(', ')}`;
  return [pairLine, cycleLine, gdLine].filter(Boolean).join(' ');
}

const SUIT_META_PATTERN = {
  Wands: { th: 'ไฟ/ไม้เท้า', en: 'Fire/Wands', zh: '火/权杖', missTh: 'เติมไฟลงมือ', missEn: 'add decisive action', missZh: '补足行动力' },
  Cups: { th: 'น้ำ/ถ้วย', en: 'Water/Cups', zh: '水/圣杯', missTh: 'ฟังใจและคนรอบข้าง', missEn: 'tend feelings & bonds', missZh: '顾及感受与连接' },
  Swords: { th: 'ลม/ดาบ', en: 'Air/Swords', zh: '风/宝剑', missTh: 'เช็กเหตุผลและคุยตรง', missEn: 'verify facts clearly', missZh: '核对逻辑与沟通' },
  Pentacles: { th: 'ดิน/เหรียญ', en: 'Earth/Pentacles', zh: '土/星币', missTh: 'วางแผนและตัวเลขจริง', missEn: 'ground in real numbers', missZh: '落实计划与数字' }
};

const RANK_SHORT = {
  Ace: 'Ace', Two: '2', Three: '3', Four: '4', Five: '5',
  Six: '6', Seven: '7', Eight: '8', Nine: '9', Ten: '10',
  Page: 'Page', Knight: 'Knight', Queen: 'Queen', King: 'King'
};

/**
 * Compute compact spread-level synthesis (Major density >=50%, repeated ranks, dominant/missing suits, reversed ratio).
 */
export function analyzeSpreadPatterns(cards, lang = 'th') {
  const target = normalizeLang(lang);
  const list = hydrateDeckCards(Array.isArray(cards) ? cards : []).filter(Boolean);
  if (list.length < 2) return '';

  const total = list.length;
  const majorCount = list.filter((c) => c.suit === 'Major').length;
  const revCount = list.filter((c) => Boolean(c.reversed)).length;
  const suitCounts = { Wands: 0, Cups: 0, Swords: 0, Pentacles: 0 };
  const rankCounts = new Map();
  let courtCount = 0;
  let aceCount = 0;

  list.forEach((c) => {
    if (c.suit && Object.prototype.hasOwnProperty.call(suitCounts, c.suit)) {
      suitCounts[c.suit] += 1;
      const rawRank = String(c.name || '').split(' ')[0];
      if (['Page', 'Knight', 'Queen', 'King'].includes(rawRank)) courtCount += 1;
      if (rawRank === 'Ace') aceCount += 1;
      if (RANK_SHORT[rawRank]) {
        rankCounts.set(rawRank, (rankCounts.get(rawRank) || 0) + 1);
      }
    }
  });

  const parts = [];

  if (majorCount / total >= 0.5) {
    if (target === 'en') parts.push(`Major Arcana ${majorCount}/${total} (pivotal turning point)`);
    else if (target === 'zh') parts.push(`大阿卡纳 ${majorCount}/${total}（关键转折定调）`);
    else parts.push(`ไพ่ใหญ่ ${majorCount}/${total} ใบ (จุดเปลี่ยนสำคัญคุมเกม)`);
  }

  if (courtCount >= 2) {
    if (target === 'en') parts.push(`Court cluster ${courtCount}/${total} (real people/stance drive outcome)`);
    else if (target === 'zh') parts.push(`宫廷牌群 ${courtCount}/${total}（人际角色与态度主导走向）`);
    else parts.push(`ไพ่บุคคลซ้อน ${courtCount}/${total} ใบ (ตัวแปรอยู่ที่ท่าทีคนจริงและบทบาทที่ต้องคุม)`);
  } else if (aceCount >= 2) {
    if (target === 'en') parts.push(`Ace cluster ${aceCount}/${total} (fresh doorway opening)`);
    else if (target === 'zh') parts.push(`王牌齐现 ${aceCount}/${total}（新契机集中打开）`);
    else parts.push(`กลุ่ม Ace ${aceCount}/${total} ใบ (เปิดหน้าต่างโอกาสเริ่มต้นใหม่ชัด)`);
  }

  const repeated = [...rankCounts.entries()].filter(([, cnt]) => cnt >= 2).slice(0, 2);
  if (repeated.length > 0) {
    const repLabel = repeated.map(([rk, cnt]) => `${RANK_SHORT[rk]}×${cnt}`).join(', ');
    if (target === 'en') parts.push(`Repeated rank ${repLabel}`);
    else if (target === 'zh') parts.push(`重复牌阶 ${repLabel}`);
    else parts.push(`เลข/หน้าไพ่ซ้ำ ${repLabel}`);
  }

  const suitEntries = Object.entries(suitCounts);
  const sortedSuits = [...suitEntries].sort((a, b) => b[1] - a[1]);
  const [topSuit, topCnt] = sortedSuits[0];
  const missingSuits = suitEntries.filter(([, cnt]) => cnt === 0).map(([k]) => k);

  if (topCnt >= 2) {
    const domName = SUIT_META_PATTERN[topSuit][target];
    if (total >= 3 && missingSuits.length > 0) {
      const primaryMiss = missingSuits.includes('Pentacles') ? 'Pentacles' : missingSuits[0];
      const missNames = missingSuits.slice(0, 2).map((s) => SUIT_META_PATTERN[s][target]).join('/');
      const missAdvice = SUIT_META_PATTERN[primaryMiss][target === 'en' ? 'missEn' : target === 'zh' ? 'missZh' : 'missTh'];
      if (target === 'en') parts.push(`Dominant ${domName}; missing ${missNames} (${missAdvice})`);
      else if (target === 'zh') parts.push(`主导${domName}，缺${missNames}（宜${missAdvice}）`);
      else parts.push(`เด่น${domName} · ขาด${missNames} (${missAdvice})`);
    } else {
      if (target === 'en') parts.push(`Dominant ${domName} (${topCnt}/${total})`);
      else if (target === 'zh') parts.push(`主导${domName}（${topCnt}/${total}）`);
      else parts.push(`เด่น${domName} (${topCnt}/${total})`);
    }
  } else if (total >= 3 && missingSuits.length > 0 && missingSuits.length <= 2) {
    const primaryMiss = missingSuits[0];
    const missNames = missingSuits.map((s) => SUIT_META_PATTERN[s][target]).join('/');
    const missAdvice = SUIT_META_PATTERN[primaryMiss][target === 'en' ? 'missEn' : target === 'zh' ? 'missZh' : 'missTh'];
    if (target === 'en') parts.push(`Missing ${missNames} (${missAdvice})`);
    else if (target === 'zh') parts.push(`缺${missNames}（宜${missAdvice}）`);
    else parts.push(`ขาด${missNames} (${missAdvice})`);
  }

  if (revCount > 0) {
    const heavyRev = revCount / total >= 0.5;
    if (target === 'en') {
      parts.push(`Reversed ${revCount}/${total} (${heavyRev ? 'blocked/inward energy — clear friction first' : 'localized delay'})`);
    } else if (target === 'zh') {
      parts.push(`逆位 ${revCount}/${total}（${heavyRev ? '内在阻滞较多，先理顺卡点' : '局部放缓需内省'}）`);
    } else {
      parts.push(`กลับหัว ${revCount}/${total} (${heavyRev ? 'พลังติดขัดภายในเยอะ ค่อยๆ คลายก่อนเร่ง' : 'มีจุดชะลอเฉพาะจุด'})`);
    }
  }

  const causal = analyzeSpreadCausalDynamics(list, { lang: target });
  if (causal?.shortClause && !parts.some((p) => p.includes(causal.shortClause.slice(0, 12)))) {
    parts.push(causal.shortClause);
  }

  if (parts.length === 0) return '';
  let out = '';
  for (const p of parts) {
    const next = out ? `${out} · ${p}` : p;
    if (next.length <= 320) out = next;
    else break;
  }
  return out || `${parts[0].slice(0, 317)}...`;
}

function cleanChoiceOption(s, isFirst, lang = 'th') {
  if (lang === 'en') {
    return (s || '').replace(/^(should i|choose between|between|is it better to)\s*/i, '').replace(/[?]+$/, '').trim() || (s || '').trim();
  }
  if (lang === 'zh') {
    return (s || '').replace(/^(是|应该|选|要不要)\s*/g, '').replace(/[？?]+$/, '').trim() || (s || '').trim();
  }
  return (s || '')
    .replace(isFirst ? /^(แล้ว|ถ้า|ควร|จะ|เลือก|ระหว่าง|อยากรู้ว่า)\s*/g : /^(ควร|จะ|ค่อย)\s*/g, '')
    .replace(/(?:ควร)?(?:เลือกทางไหน|เลือกอันไหน|เลือกอะไร|เอาอันไหน|ทำอันไหน)(?:ดี)?[?]*$/g, '')
    .replace(/(ตอนนี้เลย|ดีไหม|ไหม|มั้ย|ดีกว่า|ก่อนดี|ก่อน|มากกว่า|กันแน่|ครับ|ค่ะ|คับ|นะ)+$/g, '')
    .replace(/\s*(ดี|ไหม)$/g, '')
    .trim() || (s || '').trim();
}

function isBadBinaryPredicate(opt) {
  const s = String(opt || '').trim();
  if (!s || s.length < 3) return true;
  if (/^(?:จะ|แค่)?(?:รุ่ง|พัง|เสี่ยง|ดี|ร้าย|ได้|ผ่าน|รอด|คุ้ม|เสีย|มาก|น้อย|ใช่|ไม่|จริง|เล่น|คุยแก้เหงา|จริงจังแค่ไหน|ดีลใหญ่เข้ามา|เดือนหน้าจะมีรายได้พิเศษ)$/i.test(s)) {
    return true;
  }
  return false;
}

export function extractGenuineBinaryChoices(q, lang = 'th') {
  const text = String(q || '').trim();
  if (!text) return null;
  if (lang === 'en') {
    const m = text.match(/(.+?)\s+or\s+(.+?)(\?|$)/i);
    if (!m || !m[1] || !m[2] || /\s+or\s+/i.test(m[2])) return null;
    const optA = cleanChoiceOption(m[1], true, 'en');
    const optB = cleanChoiceOption(m[2], false, 'en');
    if (isBadBinaryPredicate(optA) || isBadBinaryPredicate(optB)) return null;
    return [optA, optB];
  }
  if (lang === 'zh') {
    const m = text.match(/(.+?)\s*还是\s*(.+?)([？?]|$)/);
    if (!m || !m[1] || !m[2] || /还是/.test(m[2])) return null;
    const optA = cleanChoiceOption(m[1], true, 'zh');
    const optB = cleanChoiceOption(m[2], false, 'zh');
    if (isBadBinaryPredicate(optA) || isBadBinaryPredicate(optB)) return null;
    return [optA, optB];
  }
  // Reject 3+ item comma/space lists and non-choice outcome/priority predicates in Thai
  if ((text.match(/หรือ/g) || []).length > 1) return null;
  if (/,/.test(text.split('หรือ')[0] || '')) return null;
  if (/(?:โฟกัส|เน้น|เริ่มจาก|ลำดับ).{2,30}ก่อน/.test(text)) return null;
  if (/(?:จะจบ|จะเป็น|เป็น)(?:ยังไง|อย่างไร)|ดีขึ้นไหม|ผ่านไหม|หายไหม/.test(text)) return null;
  let m = text.match(/(.+?)\s*หรือ\s*(?!เปล่า|ป่าว|ปล่าว|ไม่|ยัง)(.+?)(\?|$)/);
  if (!m) {
    m = text.match(/ระหว่าง\s*(.+?)\s*กับ\s*(.+?)(?:ควร|เลือก|อันไหน|ดี|$)/);
  }
  if (!m || !m[1] || !m[2]) return null;
  const optA = cleanChoiceOption(m[1], true, 'th');
  const optB = cleanChoiceOption(m[2], false, 'th');
  if (isBadBinaryPredicate(optA) || isBadBinaryPredicate(optB)) return null;
  const tailClauseA = optA.split(/ควร|โฟกัส|เน้น|เลือก|วางแผน/).pop()?.trim() || '';
  if (/^\S{2,10}\s+\S{2,10}$/.test(tailClauseA)) return null;
  // Require explicit choice-comparison framing around the Thai options
  const looksActionChoice = /ควร.*หรือ|ระหว่าง.*กับ|เลือก|อันไหน|ทางไหน|ดีกว่า|ดีไหม\s*หรือ|หรือ(?:ที่เดิม|อยู่|ย้าย|ไป|ทำ|รอ|ถอย|ซื้อ|ขาย|คบ|เลิก|เปลี่ยน|ต่อ|ก่อน|ดี)|should|launch|wait/i.test(text);
  if (!looksActionChoice) return null;
  return [optA, optB];
}

const LOVE_STRONG_RE = /ความรัก|แฟนเก่า|แฟน|คนคุย|คนเก่า|จีบ|นอกใจ|ง้อ|เลิกกัน|ขอคืนดี|คืนดี|คบกัน|คบต่อ|แต่งงาน|เนื้อคู่|คู่รัก|โสด|อกหัก|แอบชอบ|แอบปลื้ม|มูฟออน|ตัดใจ|อันฟอล|บล็อก|ทักกลับ|ทักมาหา|รักสามเส้า|มือที่สาม|มีคนอื่น|สามี|ภรรยา|ความสัมพันธ์(?!(?:ใน|กับ)?(?:ครอบครัว|ที่บ้าน|พ่อแม่|พี่น้อง|ญาติ|เพื่อน|เพื่อนร่วมงาน|ทีม|หัวหน้า|เจ้านาย|ลูกค้า))|\blove\b|\bromance\b|\brelationship\b|\bpartner\b|\bcrush\b|\bdating\b|\bmarriage\b|\bhis heart\b|\bher heart\b|\bex\b|\bboyfriend\b|\bgirlfriend\b|\bhusband\b|\bwife\b|感情|爱情|恋爱|对象|另一半|暗恋|前任|分手|复合|喜欢我|在乎|婚姻/i;
const WORK_DOMAIN_RE = /งาน|โปรเจกต์จบ|โปรเจกต์|เจ้านาย|หัวหน้า|ลูกน้อง|ทีม|ลูกค้า|ธุรกิจ|บริษัท|ออฟฟิศ|เรียน|สอบ|ข้อสอบ|ติว|ยื่นพอร์ต|ใบประกอบ|ธีสิส|TCAS|IELTS|TOEIC|ก\.พ\.|สมัครงาน|สัมภาษณ์|ลาออก|ย้ายงาน|เปลี่ยนงาน|ตกงาน|ว่างงาน|หางาน|เลื่อนขั้น|เลื่อนตำแหน่ง|โปรโมต|ทำแอป|ออกแบบ|เขียนโค้ด|รับเหมา|อาชีพ|พาร์ทเนอร์|พรีเซนต์|\bwork\b|\bjob\b|\bcareer\b|\bproject\b|\bboss\b|\bmanager\b|\bteam\b|\bclient\b|\bbusiness\b|\bcompany\b|\boffice\b|\bstudy\b|\bexam\b|\binterview\b|\bresign\b|\bquit\b|\bpromotion\b|\bstartup\b|\bcoding\b|工作|事业|项目|老板|上司|团队|客户|生意|公司|办公室|学习|考试|面试|辞职|跳槽|转行|升职|创业/i;
const MONEY_DOMAIN_RE = /การเงิน|เงินก้อน|เงินหมุน|เงินเก็บ|คืนเงิน|ยืมเงิน|เงิน|รายได้|รายรับ|รายจ่าย|ลงทุน|หนี้|ค้าขาย|ขายของ|ยอดขาย|ขายได้|ขายดี|ขายออก|กำไร|ต้นทุน|เงินทุน|ขาดทุน|ค่าใช้จ่าย|ร่ำรวย|จะรวย|ซื้อ|ผ่อน|เทรด|ทองคำ|ราคาทอง|เล่นหุ้น|หุ้น|เหรียญ|คริปโต|บิทคอยน์|ฟอเร็กซ์|โบนัส|เงินเดือน|ค่าคอม|ปันผล|ช็อต|ตึงมือ|สภาพคล่อง|ออม|กู้|สินเชื่อ|รีไฟแนนซ์|บัตรเครดิต|ค่างวด|โชคลาภ|ลาภลอย|ถูกหวย|หวย|ดีล|\bmoney\b|\bincome\b|\bsalary\b|\brevenue\b|\bexpense\b|\binvest\b|\bdebt\b|\bsales\b|\bprofit\b|\bcost\b|\bcapital\b|\bloss\b|\bwealth\b|\brich\b|\btrade\b|\bgold\b|\bstock\b|\bcrypto\b|\bbonus\b|\bcash\b|\bfinance\b|\bbudget\b|\blottery\b|钱|财运|收入|工资|支出|花销|投资|负债|债务|销量|利润|成本|本金|亏损|发财|暴富|贷款|交易|黄金|股票|资金/i;
const SELF_DOMAIN_RE = /ครอบครัว|ที่บ้าน|ทางบ้าน|คนทางบ้าน|พ่อแม่|พี่น้อง|พี่ชาย|พี่สาว|น้องชาย|น้องสาว|ปู่ย่า|ตายาย|คุณตา|คุณยาย|คุณปู่|คุณย่า|ญาติ|เพื่อนสนิท|กลุ่มเพื่อน|เพื่อนร่วมห้อง|เพื่อนบ้าน|เพื่อน|สุขภาพ|ป่วย|โรค|หมอ|หมา|แมว|สัตว์เลี้ยง|หายดี|ปวดหัว|ไมเกรน|ภูมิแพ้|ตรวจสุขภาพ|พักฟื้น|หลับยาก|เหนื่อย|ท้อ|เครียด|พักผ่อน|นอนไม่หลับ|หมดไฟ|สับสน|กดดัน|ตัวเอง|ชีวิต|ความฝัน|เป้าหมาย|\bhealth\b|\bfamily\b|\bfriend(?:ship)?\b|\bpet\b|\bdog\b|\bcat\b|\btired\b|\bstressed\b|\brest\b|\binsomnia\b|\bburnout\b|\bconfused\b|\bpressure\b|\bmyself\b|\blife\b|\bdream\b|\bgoal\b|健康|家庭|朋友|宠物|累|疲惫|焦虑|压力|休息|失眠|迷茫|内耗|人生|梦想|目标/i;
const LOVE_SOFT_RE = /จริงใจ|จริงจัง|มีใจ|คิดถึง|เขารู้สึก|เขาคิด|เธอรู|เค้าคิด|เค้ายัง|เขายัง|(?<!อนุ|น่า)รัก(?!ษา|ษ์|แร้)|(?<![\u0E00-\u0E7F])เขา(?!ใจ|มา|หา|ถึง|ออก|ร่วม|เรียน|งาน|รอบ|ข้าง|คิว|ตา|ทาง|ท่า|พวก|โหมด|กับ|ไป|ไว้)|เธอ|\bfeelings\b/i;

export function detectTopicAndIntent(q, prevTopic) {
  const rawQ = String(q || '').trim();
  const isEllipticalFollowUp = rawQ.length > 0 && rawQ.length < 32 && /^(แล้ว|ส่วน|ต่อ|ขยาย|เรื่องนั้น|เรื่องเขา|แล้วถ้า|and what|what about|then|那|还有)/i.test(rawQ);
  let topic = isEllipticalFollowUp && prevTopic ? prevTopic : 'general';

  if (LOVE_STRONG_RE.test(rawQ)) {
    topic = 'love';
  } else if (WORK_DOMAIN_RE.test(rawQ)) {
    topic = 'work';
  } else if (MONEY_DOMAIN_RE.test(rawQ)) {
    topic = 'money';
  } else if (SELF_DOMAIN_RE.test(rawQ)) {
    topic = 'self';
  } else if (LOVE_SOFT_RE.test(rawQ)) {
    topic = 'love';
  }

  let subDomain = topic;
  if (/สี(?:รถ|เสื้อ|บ้าน|กระเป๋า|อะไร)?\s*(?:ที่)?(?:ถูกโฉลก|มงคล|กาลกิณี|นำโชค|เหมาะ|ควรใช้)|(?:เลี่ยง|ห้ามใช้|ไม่ถูกโฉลก).*สี|สีรถ|สีถูกโฉลก|สีมงคล|สีกาลกิณี|สีเสื้อ|สีนำโชค|เลขมงคล|เลขนำโชค|ทิศมงคล|เสริมดวง|ถูกโฉลก|lucky color|auspicious color|幸运色/i.test(rawQ)) {
    subDomain = 'lucky';
  } else if (/ซื้อบ้าน|เช่าบ้าน|คอนโด|ที่ดิน|ย้ายบ้าน|ย้ายหอ|ซื้อรถ|ออกรถ|ต่อเติม|ขายบ้าน|ขายที่|อสังหา|\bhouse\b|\bcondo\b|\bapartment\b|\bland\b|move out|relocate|buy a car|\bproperty\b|real estate|买房|租房|公寓|土地|搬家|买车|房产/i.test(rawQ)) {
    subDomain = 'property';
  } else if (/คดีความ|ฟ้องร้อง|ขึ้นศาล|ทนาย|กฎหมาย|ข้อพิพาท|เอกสารราชการ|สัญญาจ้าง|สัญญาเช่า|\blawsuit\b|\blegal\b|\bcourt\b|官司|法律/i.test(rawQ)) {
    subDomain = 'legal';
  } else if (/ต่างประเทศ|เที่ยวต่างประเทศ|ไปเที่ยว|เดินทางไกล|ทริป|วีซ่า|ย้ายประเทศ|เรียนต่อนอก|\btravel\b|\btrip\b|\babroad\b|\bvisa\b|出国|旅游|签证/i.test(rawQ)) {
    subDomain = 'travel';
  } else if (!/สัมภาษณ์งาน|สมัครงาน/.test(rawQ) && /เรียน|สอบ|ข้อสอบ|ติว|อ่านหนังสือ|เกรด|มหาลัย|คณะ|จบการศึกษา|วิทยานิพนธ์|ธีสิส|โปรเจกต์จบ|ใบประกอบ|ก\.พ\.|TCAS|IELTS|TOEIC|(?<!ลง|เงิน|ต้น|ระดม|เพิ่ม|ตั้ง)ทุน|สมัครเรียน|วิชา|\bstudy\b|\bexam\b|\bgrade\b|\buniversity\b|\bmajor\b|\bthesis\b|\bscholarship\b|学习|考试|大学|专业|成绩|留学/i.test(rawQ)) {
    subDomain = 'study';
  } else if (/สุขภาพ|ป่วย|โรค|หมอ|โรงพยาบาล|ผ่าตัด|รักษา|(?:น้อง)?(?:หมา|แมว|กระต่าย|นก|เต่า|สัตว์).{0,25}(?:ป่วย|ซึม|ไม่กินข้าว|เบื่ออาหาร|อาเจียน|ท้องเสีย|เจ็บ|อาการ|รักษา|คลินิก|สัตวแพทย์)|สัตว์เลี้ยง|สัตวแพทย์|หายดีไหม|จะหายไหม|นอนไม่หลับ|หลับยาก|ปวดหัว|ไมเกรน|ภูมิแพ้|ตรวจสุขภาพ|พักฟื้น|ออฟฟิศซินโดรม|แพนิก|ซึมเศร้า|พักผ่อน|ร่างกาย|หมดไฟ|\bhealth\b|\bsick\b|\billness\b|\bdoctor\b|\bhospital\b|\bsurgery\b|\brecover\b|\binsomnia\b|\banxiety\b|mental health|\bpet\b|健康|生病|医生|医院|手术|恢复|失眠|焦虑/i.test(rawQ)) {
    subDomain = 'health';
  } else if (/ครอบครัว|ที่บ้าน|ทางบ้าน|คนทางบ้าน|พ่อแม่|ญาติ|พี่น้อง|พี่ชาย|พี่สาว|น้องชาย|น้องสาว|ปู่ย่า|ตายาย|คุณตา|คุณยาย|คุณปู่|คุณย่า|ผู้ใหญ่ในบ้าน|คนในบ้าน|ลูกชาย|ลูกสาว|คุณแม่|คุณพ่อ|\bfamily\b|\bparents\b|\bmom\b|\bdad\b|\bmother\b|\bfather\b|\bsibling\b|\brelative\b|家庭|父母|爸妈|兄弟姐妹|亲戚/i.test(rawQ)) {
    subDomain = 'family';
  } else if (topic !== 'love' && topic !== 'work' && /เพื่อนสนิท|กลุ่มเพื่อน|เพื่อนร่วมห้อง|เพื่อนบ้าน|มิตรแท้|best friend|close friend|\bfriend(?:ship)?\b|朋友|闺蜜/i.test(rawQ)) {
    subDomain = 'social';
  }

  let intent = 'explain';
  const isAgeTiming = /อายุเท่าไร|อายุเท่าไหร่|ตอนอายุ|กี่ขวบ|ปีไหน|พ\.ศ\.ไหน|ค\.ศ\.ไหน|กี่ปีข้างหน้า|what age|at what age|how old|which year|几岁|多大年龄|哪一年/i.test(rawQ);
  const isDebtRepayOutcome = /คืน(?:เงิน|ของ)?|ยืมเงิน|หนี้สิน/.test(rawQ) && /(?:ไหม|มั้ย|ป่าว|เปล่า|ปล่าว)/.test(rawQ);
  const isSelfDirectedAsk = /(?:ตัวเอง|ตัวเรา|ฉันเอง|ผมเอง|เราเอง)\s*(?:ต้องการอะไร|หวังอะไร|อยากได้อะไร|มองหาอะไร)|(?:เรา|ฉัน|ผม)\s*ควรคาดหวังอะไร/.test(rawQ);
  const choiceLang = /[\u4E00-\u9FFF]/.test(rawQ) ? 'zh' : (/[a-zA-Z]{2,}/.test(rawQ) && !/[\u0E00-\u0E7F]/.test(rawQ)) ? 'en' : 'th';
  if (!isDebtRepayOutcome && !isSelfDirectedAsk && /คิดยังไง|รู้สึกยังไง|จริงใจ|จริงจัง|มองเรา|เขารู้สึก|กลับมาไหม|มีคนอื่นไหม|รักเรา|ชอบเรา|คิดถึง|มีใจ|นอกใจ|ซื่อสัตย์|ยังรัก.*?(?:ไหม|มั้ย|เปล่า|ป่าว)|ต้องการอะไร|หวังอะไร|คาดหวังอะไร|อยากได้อะไร|มองหาอะไร|(?:รัก|แคร์|คิด|หวัง|ต้องการ).{0,16}(?:จริง(?:ไหม|ป่าว|เปล่า|มั้ย)|อะไร)|ในใจเขา|ในสายตาเขา|how does he feel|how does she feel|feel about me|still love|come back|someone else|\bsincere\b|what does (?:he|she|they) want|怎么看我|他怎么想|她怎么想|喜欢我吗|还爱我吗|真心吗|想要什么|会不会回来|有别人吗/i.test(rawQ)) intent = 'other_person';
  else if (extractGenuineBinaryChoices(rawQ, choiceLang)) intent = 'decision';
  else if (isAgeTiming || /เมื่อไหร่|นานไหม|อีกนาน|นานแค่ไหน|นานมั้ย|กี่เดือน|กี่วัน|กี่สัปดาห์|กี่ปี|ช่วงไหน|เร็วๆ\s*(?:นี้|ไหม|มั้ย|ป่าว|เปล่า)|ตอนไหน|เดือนไหน|วันไหน|จะมาตอนไหน|จังหวะไหน|\bwhen\b|\bhow long\b|\bhow soon\b|\bwhich month\b|\bwhich week\b|什么时候|多久|几个月|几天|几周|哪个月/i.test(rawQ)) intent = 'timing';
  else if (/(?<!หาย|จะ|ขึ้น|ทำใจ|คุยกัน)ดี(?:ไหม|มั้ย|ป่าว)|ดีหรือเปล่า|ควรไหม|เอาไง|(?<!สีอะไร|อาชีพ)เลือก|ระหว่าง.*กับ|(?:ควร|จะ|อยาก)?ลาออก(?:ดี|ไหม|มั้ย|หรือ|ป่าว|เปล่า)|คุ้มไหม|คุ้มมั้ย|น่าทำไหม|น่าลองไหม|(?:ควร|จะ).*?ไปต่อ.*?(?:ดี|หรือ)|\bshould i\b|\bworth it\b|\bchoose\b|\bstay or go\b|\bquit\b|还是选|应该|好不好|值不值得|怎么选|要继续吗/i.test(rawQ)) intent = 'decision';
  else if (/ทำยังไง|ทำไง|แก้ยังไง|เริ่มยังไง|ควรทำ|แนะนำ|ทางออก|รับมือ|ต้องระวังอะไร|แก้ตรงไหน|ยังไงดี|วางตัว(?:ยังไง|อย่างไร)|เตรียมตัว|ปรับตรงไหน|ปรับอะไร|คุย.*?ยังไง|บอก.*?ยังไง|โฟกัส.*ก่อน|ใส่ใจ.*เป็นพิเศษ|how should i|what should i do|\badvice\b|\bfix\b|\bhandle\b|\bstart\b|怎么办|怎么做|怎么解决|建议|需要注意|如何应对/i.test(rawQ)) intent = 'action';
  else if (/ทำไม|เพราะอะไร|ติดอะไร|ติดตรงไหน|ติดขัดอะไร|เกิดจาก|สาเหตุ|อะไร(?:ฉุด|ขวาง|ทำให้)|ปมอยู่ที่|\bwhy\b|what is blocking|\breason\b|\bcause\b|为什么|原因|卡在哪里|怎么会这样/i.test(rawQ)) intent = 'why';
  else if (!/^(?:ช่วย)?ดูดวง(?:ให้หน่อย)?(?:ได้ไหม)?[?!.\s]*$/i.test(rawQ) && (isDebtRepayOutcome || /สำเร็จไหม|รอดไหม|รอดมั้ย|ได้ไหม|ได้มั้ย|สมหวังไหม|รุ่งหรือเสี่ยง|เสี่ยงไหม|ราบรื่นไหม|ราบรื่นมั้ย|หายดีไหม|จะหายไหม|ถูกหวย.*?(?:ไหม|มั้ย|ป่าว|เปล่า)|มีโอกาส.*?(?:ไหม|มั้ย|ป่าว|เปล่า|ปล่าว)|ได้หรือ(?:เปล่า|ป่าว|ปล่าว|ไม่|ยัง)|เป็นไปได้ไหม|จะ.*?(?:ได้ไหม|ได้มั้ย|ได้ป่าว|ได้หรือเปล่า|ได้หรือป่าว|ได้หรือปล่าว)|(?:จะได้|จะผ่าน|จะติด|จะรุ่ง|จะปัง|จะรอด|จะทัน|จะคุ้ม|จะสำเร็จ|จะสมหวัง|จะขายได้|จะขายออก|จะกู้ผ่าน|จะทัก|จะติดต่อ|จะตอบ|จะง้อ|จะคืนดี|จะได้ไป|จะเจอ|มีเกณฑ์).*?(?:ไหม|มั้ย|ป่าว|เปล่า|ปล่าว)|เก็บเงิน.*?(?:ไหม|มั้ย|ป่าว|เปล่า)|ปังไหม|เวิร์คไหม|ผ่านไหม|ติดไหม|ทันไหม|ดีขึ้นไหม|จะดีไหม|\bwill it work\b|\bwill i succeed\b|\bwill\s+(?:i|we|it|this|that|he|she|they)\b|\bchances?\b|\bpossible\b|\bachieve\b|\bpass\b|\bimprove\b|能成吗|顺利吗|有机会吗|做得到吗|实现吗|会变好吗|过得去吗/i.test(rawQ))) intent = 'outcome';

  const isGenericOpenPattern = /^(?:(?:ช่วย)?(?:ดูดวง(?:ให้หน่อย)?|ช่วยดู(?:ให้หน่อย)?)\s*(?:ช่วงนี้|ชีวิต|วันนี้)?.*?(?:เป็นไง|ยังไง)(?:บ้าง|มั่ง|นะ)?|ดูดวง(?:ให้หน่อย)?|ช่วยดู(?:ให้หน่อย)?|ช่วงนี้.*(?:เป็นไง|ยังไง)(?:บ้าง|มั่ง|นะ)?|ชีวิต.*(?:เป็นไง|ยังไง)(?:บ้าง|มั่ง|นะ)?|วันนี้.*(?:เป็นไง|ยังไง)(?:บ้าง|มั่ง)?|ทายให้หน่อย|ภาพรวมตอนนี้|today|how.?s my life|general reading|看运势|最近怎么样|看看总体)[?!.\s]*$/i.test(rawQ);
  const isBroadOpen = rawQ.length > 0 && !isEllipticalFollowUp
    && ((isGenericOpenPattern && (subDomain === 'general' || subDomain === 'self'))
      || (subDomain === 'general' && intent === 'explain' && rawQ.length <= 12 && !/(?:อะไร|ไหน|ใคร|เท่าไร|เท่าไหร่|what|which|who|怎么|什么)/i.test(rawQ)));

  return { topic, subDomain, intent, isBroadOpen, isElliptical: isEllipticalFollowUp, isAgeTiming };
}

export function scoreCardPolarity(card) {
  let base = 'balanced';
  if (card?.tone === 'warn') base = 'caution';
  else if (card?.tone === 'good') base = 'favorable';
  else if (card?.tone === 'neutral') base = 'balanced';
  else {
    const challenging = ['The Devil', 'The Tower', 'The Moon', 'The Hanged Man', 'Death', 'Three of Swords', 'Five of', 'Seven of', 'Eight of Swords', 'Nine of Swords', 'Ten of Swords', 'Ten of Wands'];
    const strongPositive = ['The Sun', 'The Star', 'The World', 'The Magician', 'The Chariot', 'Wheel of Fortune', 'Ace of', 'Three of Pentacles', 'Six of Wands', 'Nine of Pentacles', 'Ten of Cups', 'Ten of Pentacles', 'King of', 'Queen of'];
    if (challenging.some((k) => (card?.name || '').includes(k))) base = 'caution';
    else if (strongPositive.some((k) => (card?.name || '').includes(k))) base = 'favorable';
  }
  if (card?.reversed && base === 'favorable') {
    return 'balanced';
  }
  return base;
}

export function findMatchingNatalCard(state, topic, outcomeCard) {
  if (!state.natalCards || state.natalCards.length < 10) return null;
  if (topic === 'work') return state.natalCards[4];
  if (topic === 'money') return state.natalCards[5];
  if (topic === 'love') return state.natalCards[7];
  if (outcomeCard && outcomeCard.suit === state.natalCards[1].suit) return state.natalCards[1];
  return state.natalCards[9];
}

function computeSpreadScore(cards) {
  let score = 0;
  cards.forEach((c, idx) => {
    const w = idx === cards.length - 1 ? 1.5 : 1;
    const p = scoreCardPolarity(c);
    if (p === 'favorable') score += w;
    else if (p === 'caution') score -= w;
  });
  return score >= 1 ? 'favorable' : score < 0 ? 'caution' : 'balanced';
}

function estimateTimingFromCard(card, lang = 'th', options = {}) {
  const prof = getDecanTimingProfile(card, { lang, referenceDate: options?.referenceDate });
  if (prof?.windowText) return prof.windowText;
  const target = normalizeLang(lang);
  return target === 'en'
    ? 'becomes noticeably clearer over the next 1 to 2 months as you follow through.'
    : target === 'zh'
      ? '随着持续推进，大约 1 到 2 个月内就会越来越明朗。'
      : 'ค่อยๆ เห็นชัดภายใน 1-2 เดือนนี้ตามจังหวะที่คุยและลงมือทำ';
}

function selectRelevantNatalIndices(topic, intent, q) {
  if (intent === 'other_person' || /เจ้านาย|หัวหน้า|ลูกค้า|เพื่อนร่วมงาน|คนคุย|แฟน|เขา|เธอ|boss|manager|client|coworker|partner|ex\b|老板|上司|客户|同事|对方|他|她/i.test(q)) {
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

function pickFreshVariant(variants, seed = 0, recentTexts = []) {
  if (!Array.isArray(variants) || variants.length === 0) return '';
  const recentJoined = (recentTexts || []).join(' ');
  const len = variants.length;
  for (let offset = 0; offset < len; offset += 1) {
    const cand = variants[(Math.abs(seed) + offset) % len];
    const probe = String(cand || '').slice(0, 22).trim();
    if (!probe || !recentJoined.includes(probe)) {
      return cand;
    }
  }
  return variants[Math.abs(seed) % len];
}

function getRecentSatiTexts(state, limit = 2) {
  const hist = Array.isArray(state?.chatHistory) ? state.chatHistory : [];
  const scoped = typeof state?.deckResetAtIndex === 'number' ? hist.slice(state.deckResetAtIndex) : hist;
  return scoped
    .filter((h) => h && (h.role === 'sati' || ['สติ', 'Sati', '思谛'].includes(h.speaker)))
    .slice(-limit)
    .map((h) => String(h.text || ''));
}

function buildConnectedCardStory(refCards, topic, outcomeCard, outcomeTone, natalCard, nick, lang, turnSeed = 0, recentTexts = [], subDomain = '', qProfile = null) {
  const lbl = (c) => getLocalizedCardLabelInline(c, lang);
  const mean = (c) => getCardMeaningForTopic(c, topic, lang, subDomain);
  let story = '';

  if (refCards.length === 1) {
    const c0 = refCards[0];
    if (lang === 'en') {
      story = pickFreshVariant([
        `The card on the table is ${lbl(c0)} — ${mean(c0)}`,
        `${lbl(c0)} speaks straight to your point: ${mean(c0)}`,
        `Your draw lands squarely on ${lbl(c0)}, showing ${mean(c0)}`
      ], turnSeed, recentTexts);
    } else if (lang === 'zh') {
      story = pickFreshVariant([
        `眼下这张${lbl(c0)}说得很直白：${mean(c0)}`,
        `手头这张${lbl(c0)}点出核心：${mean(c0)}`,
        `抽出的${lbl(c0)}直接给出回应：${mean(c0)}`
      ], turnSeed, recentTexts);
    } else {
      story = pickFreshVariant([
        `ไพ่ที่หยิบขึ้นมาคือ ${lbl(c0)} ซึ่งสะท้อนเรื่องนี้ตรงๆ ว่า${mean(c0)}`,
        `ใบนี้จับได้ ${lbl(c0)} ที่เปิดมุมชัดว่า${mean(c0)}`,
        `หน้าไพ่ ${lbl(c0)} บอกตรงเป้าเรื่องนี้เลยว่า${mean(c0)}`
      ], turnSeed, recentTexts);
    }
  } else if (refCards.length === 2) {
    const [c0, c1] = refCards;
    const p0 = scoreCardPolarity(c0);
    const p1 = scoreCardPolarity(c1);
    if (lang === 'en') {
      if (p1 === 'caution' && p0 !== 'caution') story = `${lbl(c0)} starts on solid footing (${stripEnEnd(mean(c0))}), yet ${lbl(c1)} follows with a warning: ${mean(c1)}`;
      else if (p0 === 'caution' && p1 === 'favorable') story = `Though ${lbl(c0)} starts heavy (${stripEnEnd(mean(c0))}), ${lbl(c1)} opens the road clearly: ${mean(c1)}`;
      else story = `${lbl(c0)} sets the picture — ${mean(c0)} Right alongside it, ${lbl(c1)} confirms: ${mean(c1)}`;
    } else if (lang === 'zh') {
      if (p1 === 'caution' && p0 !== 'caution') story = `起手看${lbl(c0)}，${stripZhEnd(mean(c0))}；不过紧跟的${lbl(c1)}提醒要留神：${mean(c1)}`;
      else if (p0 === 'caution' && p1 === 'favorable') story = `虽然${lbl(c0)}起步吃力（${stripZhEnd(mean(c0))}），但后面的${lbl(c1)}把路拉开了：${mean(c1)}`;
      else story = `${lbl(c0)}点明眼下态势（${stripZhEnd(mean(c0))}），接着${lbl(c1)}进一步印证：${mean(c1)}`;
    } else {
      if (p1 === 'caution' && p0 !== 'caution') story = `เริ่มจาก ${lbl(c0)} ที่บอกว่า${mean(c0)} แต่มี ${lbl(c1)} ตามมาเตือนไว้ตรงๆ ว่า${mean(c1)}`;
      else if (p0 === 'caution' && p1 === 'favorable') story = `แม้จุดเริ่มต้น ${lbl(c0)} จะตึงตรงที่${mean(c0)} แต่ใบถัดมาอย่าง ${lbl(c1)} เปิดทางให้ชัดว่า${mean(c1)}`;
      else story = `จาก ${lbl(c0)} ที่ชี้ว่า${mean(c0)} แล้วต่อด้วย ${lbl(c1)} ซึ่งย้ำให้เห็นว่า${mean(c1)}`;
    }
  } else {
    const c0 = refCards[0];
    const c1 = refCards[1];
    const c2 = outcomeCard;
    const p1 = scoreCardPolarity(c1);
    const p2 = outcomeTone;
    if (lang === 'en') {
      if (p1 === 'favorable' && p2 === 'caution') {
        story = pickFreshVariant([
          `${lbl(c0)} sets the tone (${stripEnEnd(mean(c0))}). While ${lbl(c1)} tempts you to move fast (${stripEnEnd(mean(c1))}), ${lbl(c2)} cautions at the close: ${mean(c2)}`,
          `Opening with ${lbl(c0)} (${stripEnEnd(mean(c0))}) and active momentum from ${lbl(c1)} (${stripEnEnd(mean(c1))}), watch the closing check in ${lbl(c2)}: ${mean(c2)}`
        ], turnSeed, recentTexts);
      } else if (p1 === 'caution' && p2 === 'favorable') {
        story = pickFreshVariant([
          `${lbl(c0)} opens well (${stripEnEnd(mean(c0))}), and despite ${lbl(c1)} causing friction (${stripEnEnd(mean(c1))}), everything clears at ${lbl(c2)}: ${mean(c2)}`,
          `Right now ${lbl(c0)} points to ${stripEnEnd(mean(c0))}; once you handle the snag in ${lbl(c1)} (${stripEnEnd(mean(c1))}), ${lbl(c2)} brings relief: ${mean(c2)}`
        ], turnSeed, recentTexts);
      } else if (p2 === 'caution') {
        story = pickFreshVariant([
          `${lbl(c0)} shows where things sit (${stripEnEnd(mean(c0))}), and with ${lbl(c1)} (${stripEnEnd(mean(c1))}), ${lbl(c2)} flags caution: ${mean(c2)}`,
          `Between ${lbl(c0)} (${stripEnEnd(mean(c0))}) and ${lbl(c1)} (${stripEnEnd(mean(c1))}), the closing signal ${lbl(c2)} tells you plainly: ${mean(c2)}`
        ], turnSeed, recentTexts);
      } else {
        story = pickFreshVariant([
          `${lbl(c0)} shows the start (${stripEnEnd(mean(c0))}), ${lbl(c1)} shapes the turn (${stripEnEnd(mean(c1))}), leading into ${lbl(c2)}: ${mean(c2)}`,
          `Stepping from ${lbl(c0)} (${stripEnEnd(mean(c0))}) through ${lbl(c1)} (${stripEnEnd(mean(c1))}), the spread lands on ${lbl(c2)} — ${mean(c2)}`
        ], turnSeed, recentTexts);
      }
    } else if (lang === 'zh') {
      if (p1 === 'favorable' && p2 === 'caution') story = `眼下${lbl(c0)}反映${stripZhEnd(mean(c0))}；虽然${lbl(c1)}很让人想冲一把（${stripZhEnd(mean(c1))}），但收尾的${lbl(c2)}提醒：${mean(c2)}`;
      else if (p1 === 'caution' && p2 === 'favorable') story = `从${lbl(c0)}看，${stripZhEnd(mean(c0))}；哪怕中间夹着${lbl(c1)}的纠结（${stripZhEnd(mean(c1))}），最终仍会在${lbl(c2)}转晴：${mean(c2)}`;
      else if (p2 === 'caution') story = `${lbl(c0)}显示${stripZhEnd(mean(c0))}，加上${lbl(c1)}（${stripZhEnd(mean(c1))}），尾牌${lbl(c2)}提示谨慎：${mean(c2)}`;
      else story = `${lbl(c0)}点出起点（${stripZhEnd(mean(c0))}），中间由${lbl(c1)}承接（${stripZhEnd(mean(c1))}），最后落到${lbl(c2)}：${mean(c2)}`;
    } else {
      if (p1 === 'favorable' && p2 === 'caution') {
        story = pickFreshVariant([
          `ตอนนี้ ${lbl(c0)} บอกว่า${mean(c0)} แม้ ${lbl(c1)} จะเปิดมุมให้เห็นว่า${mean(c1)} แต่ปลายทางยังมี ${lbl(c2)} เตือนชัดว่า${mean(c2)}`,
          `ภาพรวมจาก ${lbl(c0)} คือ${mean(c0)} บวกจังหวะใน ${lbl(c1)} ที่ชี้ว่า${mean(c1)} ทว่าไพ่ปิด ${lbl(c2)} เบรกว่า${mean(c2)}`,
          `จังหวะนี้เปิดหัวด้วย ${lbl(c0)} ว่า${mean(c0)} โดยมี ${lbl(c1)} ดันมุมให้เห็นว่า${mean(c1)} ก่อน ${lbl(c2)} จะขีดเส้นเตือนตรงๆ ว่า${mean(c2)}`
        ], turnSeed, recentTexts);
      } else if (p1 === 'caution' && p2 === 'favorable') {
        story = pickFreshVariant([
          `ตอนนี้ ${lbl(c0)} ชี้ว่า${mean(c0)} แม้ตรงกลางยังมีปมจาก ${lbl(c1)} คือ${mean(c1)} ทว่าปลายทางเปิดโล่งที่ ${lbl(c2)} — ${mean(c2)}`,
          `เห็นชัดจาก ${lbl(c0)} ว่า${mean(c0)} ถึงจะต้องผ่านด่าน ${lbl(c1)} ตรงที่${mean(c1)} แต่สุดท้ายไปจบดีที่ ${lbl(c2)} คือ${mean(c2)}`,
          `จุดตั้งต้น ${lbl(c0)} บอกว่า${mean(c0)} ช่วงกลางติดขัดที่ ${lbl(c1)} เพราะ${mean(c1)} ก่อนคลี่คลายด้วย ${lbl(c2)} — ${mean(c2)}`
        ], turnSeed, recentTexts);
      } else if (p2 === 'caution') {
        story = pickFreshVariant([
          `จาก ${lbl(c0)} ตอนนี้ชี้ว่า${mean(c0)} ผสมกับ ${lbl(c1)} ที่บอกว่า${mean(c1)} ปลายทาง ${lbl(c2)} เลยเตือนไว้ว่า${mean(c2)}`,
          `หน้าไพ่ ${lbl(c0)} วางบริบทว่า${mean(c0)} ประกบกับ ${lbl(c1)} ซึ่งสะท้อนว่า${mean(c1)} ส่วนไพ่สรุป ${lbl(c2)} ทักตรงๆ ว่า${mean(c2)}`,
          `เมื่อดูคู่กันระหว่าง ${lbl(c0)} (${mean(c0)}) กับ ${lbl(c1)} (${mean(c1)}) เลยส่งมาถึงจุดที่ ${lbl(c2)} ย้ำว่า${mean(c2)}`
        ], turnSeed, recentTexts);
      } else {
        story = pickFreshVariant([
          `เริ่มจาก ${lbl(c0)} ที่เห็นว่า${mean(c0)} มี ${lbl(c1)} เชื่อมตรงกลางว่า${mean(c1)} ก่อนไปจบที่ ${lbl(c2)} — ${mean(c2)}`,
          `ไพ่เปิดเรื่องด้วย ${lbl(c0)} ชี้ว่า${mean(c0)} ตามด้วยแรงเสริมจาก ${lbl(c1)} ว่า${mean(c1)} และลงตัวที่ ${lbl(c2)} คือ${mean(c2)}`,
          `เส้นเรื่องรอบนี้ไล่จาก ${lbl(c0)} (${mean(c0)}) ผ่านตัวแปรสำคัญอย่าง ${lbl(c1)} (${mean(c1)}) ไปสู่บทสรุป ${lbl(c2)} — ${mean(c2)}`
        ], turnSeed, recentTexts);
      }
    }
  }

  if (natalCard && outcomeCard && natalCard.uid === outcomeCard.uid && refCards.length > 1) {
    if (lang === 'en') story += ` Notably, ${outcomeCard.name} echoes your natal chart — this lesson really matters right now.`;
    else if (lang === 'zh') story += ` 而且${getLocalizedCardShortName(outcomeCard, 'zh')}正好与你最初的本命牌重合，可见这是眼下关键课题。`;
    else story += ` อีกอย่างคือ ${outcomeCard.th} ซ้ำกับไพ่พื้นดวงตอนแรกของ${nick}พอดี แปลว่านี่คือบทเรียนหลักรอบนี้เลย`;
  }
  const revFocusIdx = outcomeCard?.reversed ? refCards.length - 1 : refCards.findIndex((c) => Boolean(c?.reversed));
  const revFocus = revFocusIdx >= 0 ? refCards[revFocusIdx] : null;
  if (revFocus) {
    const revNeighbors = [refCards[revFocusIdx - 1], refCards[revFocusIdx + 1]].filter(Boolean);
    const revDiag = diagnoseReversedCard(revFocus, {
      lang,
      posIndex: revFocusIdx,
      totalCards: refCards.length,
      neighborCards: revNeighbors,
      questionProfile: qProfile || { topic, subDomain }
    });
    const revNuance = revDiag?.constructiveReframe || getReversedEnergyNuance(revFocus, lang);
    if (revNuance) {
      if (lang === 'zh') story += `（逆位提示：${stripZhEnd(revNuance)}）`;
      else if (lang === 'en') story += ` (${stripEnEnd(revNuance)})`;
      else story += ` (${revNuance})`;
    }
  }
  return story;
}

const ELEM_I18N = {
  ไฟ: { th: 'ไฟ', en: 'Fire', zh: '火' },
  ดิน: { th: 'ดิน', en: 'Earth', zh: '土' },
  ลม: { th: 'ลม', en: 'Air', zh: '风' },
  น้ำ: { th: 'น้ำ', en: 'Water', zh: '水' }
};

function resolveElemKey(user) {
  const raw = user?.elemShort || '';
  if (ELEM_I18N[raw]) return raw;
  const full = user?.element || '';
  return Object.keys(ELEM_I18N).find((k) => full.includes(k)) || '';
}

function extractTopicFocusTokens(q, lang = 'th') {
  const s = String(q || '').toLowerCase();
  if (!s) return [];
  if (lang === 'th' && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('th', { granularity: 'word' });
    const stop = new Set(['ผม', 'ฉัน', 'เรา', 'คุณ', 'ไหม', 'มั้ย', 'หรือ', 'เปล่า', 'ป่าว', 'ปล่าว', 'กันแน่', 'ตอนนี้', 'ช่วงนี้', 'สรุป', 'ช่วย', 'หน่อย', 'ด้วย', 'ได้', 'จะ', 'คือ', 'อะไร', 'ยังไง', 'เลย', 'นะ', 'มาก', 'ครับ', 'ค่ะ']);
    return [...seg.segment(s)]
      .filter((x) => x.isWordLike && x.segment.length >= 2 && !stop.has(x.segment))
      .map((x) => x.segment);
  }
  return s.split(/\s+/).filter((w) => w.length >= 3);
}

function hasLexicalQuestionOverlap(q1, q2, lang = 'th') {
  const a = new Set(extractTopicFocusTokens(q1, lang));
  const b = new Set(extractTopicFocusTokens(q2, lang));
  if (a.size === 0 || b.size === 0) return false;
  let shared = 0;
  for (const t of a) {
    if (b.has(t)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return shared >= 2 || (union > 0 && shared / union >= 0.35);
}

function isRepeatedTopicIntent(state, currentQ, topic, intent) {
  const hist = Array.isArray(state?.chatHistory) ? state.chatHistory : [];
  if (!currentQ || topic === 'general') return false;
  const curNorm = String(currentQ || '').trim();
  if (/^(ขยายความต่อจากที่ถามไว้ว่า|Please expand further on:|请针对我刚才的问题继续深入讲讲：)/.test(curNorm)) {
    return false;
  }
  const scopedHist = typeof state?.deckResetAtIndex === 'number' ? hist.slice(state.deckResetAtIndex) : hist;
  const allUserMsgs = scopedHist.filter((h) => h && (h.role === 'user' || (!h.role && !['สติ', 'Sati', '思谛'].includes(h.speaker))));
  if (allUserMsgs[allUserMsgs.length - 1]?.isExpandAction) return false;
  const userMsgs = allUserMsgs.filter((h) => !h.isDrawAction && !h.isExpandAction);
  const prior = userMsgs.length > 0 && String(userMsgs[userMsgs.length - 1].text || '').trim() === curNorm
    ? userMsgs.slice(0, -1)
    : userMsgs;
  const lastPrev = prior[prior.length - 1];
  if (!lastPrev?.text) return false;
  const parsedPrev = detectTopicAndIntent(lastPrev.text, '');
  if (parsedPrev.topic !== topic || parsedPrev.intent !== intent) return false;
  // Require real semantic similarity (or shared relational target) so distinct work/life questions do not falsely accuse user
  if (/[\u0E00-\u0E7F]/.test(curNorm)) {
    const bothRomanticOther = topic === 'love' && intent === 'other_person' && /เขา|เธอ|แฟน|คนคุย/.test(curNorm) && /เขา|เธอ|แฟน|คนคุย/.test(lastPrev.text);
    return bothRomanticOther || hasLexicalQuestionOverlap(curNorm, lastPrev.text, 'th');
  }
  return curNorm.toLowerCase() === String(lastPrev.text || '').trim().toLowerCase() || hasLexicalQuestionOverlap(curNorm, lastPrev.text, 'en');
}

function buildSubtextHook(intent, topic, isRepeat, nick, lang) {
  const isPro = topic === 'work' || topic === 'money';
  if (isRepeat) {
    return {
      shortLead: lang === 'en'
        ? `Part of you still cares deeply here, ${nick}, and part wants clearer peace of mind — `
        : lang === 'zh'
          ? `你心里一边还牵挂着这件事，${nick}，另一边也想让自己真正安心——`
          : `ใจนึง${nick}ยังแคร์เรื่องนี้อยู่ และอีกใจนึงก็อยากให้ตัวเองสบายใจขึ้นนะ — `,
      deepSubtext: lang === 'en'
        ? 'Hidden Subtext: Part of you still holds care and hope here, and another part is ready for honest clarity that protects your peace.'
        : lang === 'zh'
          ? '潜台词洞察：心里一边还放不下这份在意，另一边也渴望看清真实方向，好让自己走得更踏实安心。'
          : `อ่านใจหลังคำถาม (Subtext): ใจนึง${nick}ยังให้ความสำคัญกับเรื่องนี้มาก และอีกใจนึงก็อยากได้ความชัดเจนเพื่อให้ตัวเองเดินต่อได้อย่างสบายใจขึ้น`
    };
  }

  const hooks = {
    other_person: isPro
      ? {
          shortLead: { th: 'อยากเช็กว่าแรงที่ลงไปมีคนเห็นค่าแค่ไหน — ', en: 'Checking whether your effort is truly valued — ', zh: '想确认自己的付出对方看没看在眼里——' },
          deep: { th: 'อ่านใจหลังคำถาม (Subtext): ต้องการความชัดเจนว่าอีกฝ่ายประเมินคุณค่าและผลงานของเราอย่างไร ก่อนตัดสินใจทุ่มแรงต่อ', en: 'Hidden Subtext: Checking how the other party genuinely values your contribution before committing more energy.', zh: '潜台词洞察：在继续加码付出之前，想看清对方究竟如何评估你的价值。' }
        }
      : {
          shortLead: { th: 'ลึกๆ กำลังผูกใจไว้กับท่าทีเขาอยู่เลย — ', en: 'Your peace is leaning on their next move — ', zh: '你心里正把底气系在对方的态度上——' },
          deep: { th: 'อ่านใจหลังคำถาม (Subtext): กำลังเอาคุณค่าและความมั่นคงทางใจไปผูกไว้กับการกระทำของอีกฝ่าย จึงต้องอ่านความจริงแล้วดึงโฟกัสกลับมาที่เราเองว่าจะมีความสุขจริงไหม', en: 'Hidden Subtext: Your emotional footing is tied to their reaction; read their stance plainly, then center back on whether that dynamic truly serves you.', zh: '潜台词洞察：不知不觉把自我价值绑在了对方回应上，看清对方真心后更要反问自己待在这样的关系里是否真正开心。' }
        },
    decision: {
      shortLead: { th: 'ใจนึงเอนไปทางเลือกหนึ่งแล้ว แค่กลัวพลาด — ', en: 'You lean one way already and weigh the cost — ', zh: '心里已有倾向，只是怕选错代价——' },
      deep: { th: 'อ่านใจหลังคำถาม (Subtext): มีทางที่อยากไปอยู่ในใจ แต่กลัวเสียโอกาสอีกฝั่งหรือกลัวต้องจ่ายราคาแพงทีหลัง', en: 'Hidden Subtext: Weighing an unspoken preference while guarding against hidden trade-offs.', zh: '潜台词洞察：内心已有偏向，真正纠结的是做决定后要承担的机会成本（Trade-off）。' }
    },
    timing: {
      shortLead: { th: 'ดูออกนะว่าเริ่มลุ้นอยากเห็นผลไวๆ — ', en: 'Waiting is wearing your patience thin — ', zh: '感觉得出你正等得焦急，想早见分晓——' },
      deep: { th: 'อ่านใจหลังคำถาม (Subtext): กำลังเริ่มหมดความอดทนจากการรอผล จึงต้องรู้จังหวะเวลาตามธาตุไพ่และสิ่งที่ควรทำระหว่างรอ', en: 'Hidden Subtext: Growing restless with uncertainty; needs both a realistic pace and something productive to focus on while waiting.', zh: '潜台词洞察：长期等待导致心里发急，既需要按牌面元素看节奏，更要知道等待期能主动抓稳什么。' }
    },
    outcome: topic === 'self'
      ? {
          shortLead: { th: 'กำลังชั่งใจว่าเส้นทางนี้ไปได้จริงไหม — ', en: 'Weighing whether this path truly holds — ', zh: '在衡量这条路究竟能不能走通——' },
          deep: { th: 'อ่านใจหลังคำถาม (Subtext): กำลังชั่งน้ำหนักความตั้งใจจริงกับความเป็นไปได้ในชีวิตจริง เพื่อตัดสินใจทุ่มสุดตัว', en: 'Hidden Subtext: Testing conviction against real-world feasibility before going all in.', zh: '潜台词洞察：在把重心和热情全压上去前，想听一次不掺水分的可行性验证。' }
        }
      : {
          shortLead: { th: 'อยากมั่นใจว่าเหนื่อยต่อแล้วคุ้มไหม — ', en: 'Checking if pushing on stays worth it — ', zh: '想确认继续拼下去值不值得——' },
          deep: { th: 'อ่านใจหลังคำถาม (Subtext): เริ่มรู้สึกเหนื่อยหรือเห็นสัญญาณติดขัด จึงอยากเช็กความคุ้มค่าและจุดคอขวดที่ต้องแก้ให้รอด', en: 'Hidden Subtext: Sensing friction or fatigue and checking whether this goal justifies more grit — plus what bottleneck must clear first.', zh: '潜台词洞察：已经感受到阻力和消耗，想确定回报是否值得坚持以及当下最该打通的卡点在哪。' }
        },
    why: {
      shortLead: { th: 'เจอจุดติดซ้ำจนอยากจับต้นชนปลายให้ขาด — ', en: 'Wanting the root cause clear now — ', zh: '想把反复卡住的根由理顺——' },
      deep: { th: 'อ่านใจหลังคำถาม (Subtext): รู้สึกว่าเรื่องสะดุดผิดปกติ อยากรู้ให้ชัดว่าเกิดจากสถานการณ์ภายนอกหรือนิสัยของเราเอง', en: 'Hidden Subtext: Looking past surface symptoms to see whether external blocks or internal habits are causing the loop.', zh: '潜台词洞察：不满足于表面安慰，想看清到底是外部卡点还是自身惯性把事情拖住了。' }
    },
    action: {
      shortLead: { th: 'ใจพร้อมขยับแล้ว แค่ไม่อยากเดินพลาด — ', en: 'Ready to act with a clean next move — ', zh: '准备出手了，只想避开踩坑——' },
      deep: { th: 'อ่านใจหลังคำถาม (Subtext): พร้อมจะลงมือแก้สถานการณ์แล้ว ต้องการทางออกที่เป็นรูปธรรมและคุมความเสี่ยงได้จริง', en: 'Hidden Subtext: Ready to act now — needs concrete leverage over vague comfort.', zh: '潜台词洞察：心态上已准备好行动，最需要的是能立刻落地的务实解法。' }
    },
    explain: {
      shortLead: { th: '', en: '', zh: '' },
      deep: { th: 'อ่านใจหลังคำถาม (Subtext): ต้องการภาพความจริงที่ชัดและตรงที่สุด เพื่อใช้จัดลำดับชีวิตต่อ', en: 'Hidden Subtext: Looking for an honest reality check on where things truly stand.', zh: '潜台词洞察：想听最不绕弯的局势研判，好重新校准下一步重心。' }
    }
  };
  const h = hooks[intent] || hooks.explain;
  return { shortLead: h.shortLead[lang] || '', deepSubtext: h.deep[lang] || '' };
}

function buildPsychMirrorClause(user, refCards, spreadTone, nick, lang, turnSeed = 0, recentTexts = []) {
  const names = (refCards || []).map((c) => c?.name || '');
  const hasAny = (keys) => names.some((n) => keys.some((k) => n.includes(k)));

  const hasAuth = hasAny(['King of', 'Queen of', 'The Emperor', 'The Magician', 'Strength', 'The Chariot', 'Justice']);
  const hasHeavy = hasAny(['The Hanged Man', 'Nine of Swords', 'Ten of Wands', 'Ten of Swords', 'Eight of Cups', 'Five of Pentacles', 'The Moon', 'Four of Pentacles', 'Eight of Swords']);
  if (hasAuth && hasHeavy) {
    const authCard = (refCards || []).find((c) => ['King of', 'Queen of', 'The Emperor', 'The Magician', 'Strength', 'The Chariot', 'Justice'].some((k) => (c?.name || '').includes(k)));
    const heavyCard = (refCards || []).find((c) => ['The Hanged Man', 'Nine of Swords', 'Ten of Wands', 'Ten of Swords', 'Eight of Cups', 'Five of Pentacles', 'The Moon', 'Four of Pentacles', 'Eight of Swords'].some((k) => (c?.name || '').includes(k)));
    const authLbl = authCard ? getLocalizedCardShortName(authCard, lang) : '';
    const heavyLbl = heavyCard ? getLocalizedCardShortName(heavyCard, lang) : '';
    return {
      short: lang === 'en'
        ? pickFreshVariant([
            `${authLbl} meets ${heavyLbl} here, ${nick} — your standards stay high while the current load exceeds one pace`,
            `Pairing ${authLbl} with ${heavyLbl} shows ${nick} holding tight control over mounting strain`
          ], turnSeed, recentTexts)
        : lang === 'zh'
          ? `${authLbl}碰上${heavyLbl}，说明${nick}一直在高标准硬撑眼前的超负荷压力`
          : pickFreshVariant([
              `หน้าไพ่ ${authLbl} ชนกับ ${heavyLbl} สะท้อนว่า${nick}กำลังคุมมาตรฐานสูงท่ามกลางภาระที่ตึงมือ`,
              `จังหวะที่ ${authLbl} ประกบ ${heavyLbl} ชี้ว่า${nick}กำลังประคองความรับผิดชอบเกินแรงคนเดียว`
            ], turnSeed, recentTexts),
      deep: lang === 'en'
        ? `Spread Contrast (${authLbl} + ${heavyLbl}): Authority posture collides with real bottleneck strain, showing where delegating or trimming load protects momentum.`
        : lang === 'zh'
          ? `牌面张力（${authLbl} 遇 ${heavyLbl}）：高掌控标准碰上实际负荷过重，提醒你先减负拆分再稳步推进。`
          : `กลไกปะทะบนหน้าไพ่ (${authLbl} + ${heavyLbl}): แรงคุมเกมมาตรฐานสูงชนกับภาระกดทับจริง สะท้อนจุดที่ควรแบ่งหรือตัดงานเกินตัวออกก่อน`
    };
  }

  const hasSplit = hasAny(['Two of Pentacles', 'Two of Swords', 'Seven of Cups', 'Eight of Cups', 'Death', 'The Lovers']);
  if (hasSplit) {
    return {
      short: lang === 'en'
        ? pickFreshVariant([
            `Part of you sees the old path draining you, and part still hates letting go of sunk effort`,
            `Half of you knows a shift is overdue, ${nick}, while the other half still protects what you’ve built`
          ], turnSeed, recentTexts)
        : lang === 'zh'
          ? `${nick}一边明白老路越来越耗神，另一边又舍不得过去投入的心血`
          : pickFreshVariant([
              `ใจนึง${nick}ก็รู้ว่าแบบเดิมเริ่มฝืน และอีกใจนึงก็ยังเสียดายเวลาที่ลงแรงมา`,
              `ในใจ${nick}ยังดึงกันอยู่ระหว่างความอยากเปลี่ยนให้โล่ง กับความเสียดายสิ่งที่ทุ่มมาแล้ว`,
              `ลึกๆ ${nick}เห็นชัดแล้วว่าต้องปรับทาง แค่ยังตัดใจจากต้นทุนที่ลงแรงไปไม่ได้ขาด`
            ], turnSeed, recentTexts),
      deep: lang === 'en'
        ? 'Two-Sided Reflection: Both halves of your hesitation are real — recognizing what drains you AND honoring what you already built helps you choose without self-blame.'
        : lang === 'zh'
          ? '深层心理对照（双面映照）：内心拉锯的两股情绪都真实存在——用“同时看见”代替自责，才能看清真正该舍弃或保留的部分。'
          : 'ภาพสะท้อนความลังเลสองด้าน: สองความรู้สึกในใจเดินคู่กันคือ ใจนึงเห็นชัดว่าต้องเปลี่ยน และอีกใจนึงเสียดายสิ่งที่สร้างมา เมื่อยอมรับทั้งสองฝั่งได้จึงจะตัดสินใจได้คมขึ้น'
    };
  }

  const elemKey = resolveElemKey(user);
  const elemLbl = ELEM_I18N[elemKey]?.[lang] || elemKey;
  const hasPause = refCards.some((c) => scoreCardPolarity(c) === 'caution')
    || hasAny(['The Hanged Man', 'Temperance', 'Four of Pentacles', 'The Hermit', 'Four of Swords', 'Seven of Pentacles']);

  if (elemKey && (elemKey === 'ไฟ' || elemKey === 'ลม') && hasPause) {
    return {
      short: lang === 'en'
        ? pickFreshVariant([
            `${elemLbl} temperament moves fast, yet cards urge checking details first`,
            `Your ${elemLbl} streak wants answers now, though holding one beat prevents a costly miss`
          ], turnSeed, recentTexts)
        : lang === 'zh'
          ? `你${elemLbl}象求快，但牌提示先核实再动`
          : pickFreshVariant([
              `ธาตุ${elemLbl}ของ${nick}คิดไว แต่รอบนี้ต้องชะลอเช็กก่อน`,
              `นิสัยธาตุ${elemLbl}ชอบตัดสินใจฉับไว แต่จังหวะนี้ช้าลงครึ่งก้าวจะได้เปรียบกว่า`,
              `พื้นดวงธาตุ${elemLbl}พาให้ใจร้อนอยากจบไว ลองตั้งหลักตรวจตัวแปรก่อนค่อยลุยนะ${nick}`
            ], turnSeed, recentTexts),
      deep: lang === 'en'
        ? `Natal vs Spread Contrast: Your ${elemLbl} birth temperament wants swift action, which collides directly with cards calling for deliberate restraint before committing.`
        : lang === 'zh'
          ? `命格元素对照（反差法则）：你本命带${elemLbl}象，遇事讲究效率与立刻推进，但当前牌阵要求反直觉地踩稳刹车、先核对风险再出手。`
          : `จุดปะทะธาตุกำเนิดกับหน้าไพ่: พื้นดวงธาตุ${elemLbl}ทำให้เป็นคนตัดสินใจไวและไม่ชอบรอนาน จึงต้องตั้งหลักหยุดตรวจสอบจุดเสี่ยงก่อนรีบขยับ`
    };
  }

  if (elemKey && (elemKey === 'ดิน' || elemKey === 'น้ำ') && hasPause) {
    return {
      short: lang === 'en'
        ? pickFreshVariant([
            `${elemLbl} depth stays cautious, just don’t stall too long`,
            `Your steady ${elemLbl} side protects you well, just watch out not to freeze in place`
          ], turnSeed, recentTexts)
        : lang === 'zh'
          ? `${elemLbl}象求稳，注意别顾虑过久错失时机`
          : pickFreshVariant([
              `ธาตุ${elemLbl}ทำให้คิดลึก แต่อย่าวนในเซฟโซนนานเกิน`,
              `พื้นดวงธาตุ${elemLbl}ของ${nick}รอบคอบอยู่แล้ว แค่ระวังความลังเลจะทำให้พลาดจังหวะ`,
              `ความเป็นธาตุ${elemLbl}ช่วยให้มองละเอียด ทว่าต้องกันตัวเองไม่ให้คิดซ้ำจนค้างเติ่ง`
            ], turnSeed, recentTexts),
      deep: lang === 'en'
        ? `Natal vs Spread Contrast: Your steady ${elemLbl} temperament values certainty, yet cards here warn against letting over-caution freeze a needed adjustment.`
        : lang === 'zh'
          ? `命格元素对照（反差法则）：${elemLbl}象让你重稳求妥，可这轮牌提醒别因思前想后太久而错过该调整的窗口。`
          : `จุดปะทะธาตุกำเนิดกับหน้าไพ่: พื้นดวงธาตุ${elemLbl}ช่วยให้มองลึกและรอบคอบ แต่จังหวะนี้มีแนวโน้มกังวลหรือกอดความคุ้นชินเดิมแน่นเกินไป`
    };
  }

  if (elemKey && spreadTone === 'favorable') {
    return {
      short: lang === 'en'
        ? pickFreshVariant([
            `Your ${elemLbl} nature syncs with this spread to turn intent into results`,
            `Your ${elemLbl} focus matches this opening — steady action converts cleanly here`
          ], turnSeed, recentTexts)
        : lang === 'zh'
          ? `本命${elemLbl}象正好顺应这组顺风牌`
          : pickFreshVariant([
              `พลังธาตุ${elemLbl}ของ${nick}หนุนให้ไพ่ชุดนี้เห็นผลไว`,
              `จังหวะธาตุ${elemLbl}เข้าขากับหน้าไพ่ชุดนี้พอดี ยิ่งทำจริงยิ่งต่อยอดไว`,
              `จุดแข็งธาตุ${elemLbl}ของ${nick}รับส่งกับไพ่ดีชุดนี้ตรงๆ ลงมือตามแผนได้เลย`
            ], turnSeed, recentTexts),
      deep: lang === 'en'
        ? `Personalized Anchoring: Your ${elemLbl} birth element aligns naturally with this supportive spread, turning clear intention into tangible momentum.`
        : lang === 'zh'
          ? `本命特质呼应：你本命的${elemLbl}象特质恰好乘上这组正能量牌阵，行动更容易落地成真实成果。`
          : `จุดยึดโยงเฉพาะบุคคล (Personalized Anchoring): พลังธาตุ${elemLbl}ตามวันเกิดเดินสอดคล้องกับหน้าไพ่ที่เปิดรับ ทำให้สิ่งที่ลงมือทำจริงเห็นผลชัดกว่าปกติ`
    };
  }

  return { short: '', deep: '' };
}

export function trimToCompleteClause(text, maxLen) {
  const limit = Number(maxLen) || 400;
  let clean = String(text || '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return '';

  // Strip trailing unclosed parenthetical fragment if present at input end
  clean = clean.replace(/\s*[\(\[（【][^)\]）】]*$/, '').replace(/[\s,;·•—\-]+$/, '').trim();
  if (clean.length <= limit) return clean;

  let slice = clean.slice(0, limit).replace(/\s*[\(\[（【][^)\]）】]*$/, '').trimEnd();
  if (!slice) return clean.slice(0, Math.max(0, limit)).trimEnd();

  const minFloor = Math.floor(slice.length * 0.45);
  let bestCut = -1;
  for (const delim of ['\n\n', '。', '！', '？', '. ', '! ', '? ', ')', '）', ' — ', '\n', ' ']) {
    const idx = slice.lastIndexOf(delim);
    if (idx >= minFloor) {
      const endPos = delim === ')' || delim === '）' || delim === '。' || delim === '！' || delim === '？'
        ? idx + delim.length
        : (delim === '. ' || delim === '! ' || delim === '? ')
          ? idx + 1
          : idx;
      if (endPos > bestCut) bestCut = endPos;
    }
  }
  const out = (bestCut > 0 ? slice.slice(0, bestCut) : slice)
    .replace(/[\s,;·•—\-]+$/, '')
    .trim();
  return out || slice.slice(0, Math.max(0, limit - 1)).trimEnd();
}

function sanitizeOfflineReply(rawText, lang = 'th') {
  if (!rawText) return '';
  const selfName = lang === 'en' ? 'Sati' : lang === 'zh' ? '思谛' : 'สติ';
  return String(rawText)
    .replace(/<\/?(?:question_focus|drawn_cards|divination_synthesis|background_context|answer_now)>/gi, '')
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\u20E3\uFE0F]/gu, '')
    .replace(/\*{1,3}([^*\n]+)\*{1,3}/g, '$1')
    .replace(/\*+/g, '')
    .replace(/\b(?:AI|Artificial\s+Intelligence|LLM|Gemini|ChatGPT|GPT|Bot|chatbot)\b|ปัญญาประดิษฐ์|เอไอ|บอท/gi, selfName)
    .replace(/\b(?:Jacques\s+Statement|Rainbow\s+Ruse|Barnum(?:\s+(?:effect|statement|clich[eé]s?))?|CBT)\b/gi, '')
    .replace(/\b(?:MI|ACT|OARS)\b/g, '')
    .replace(/\(\s*[,;/|·•\-]*\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildOfflineCrisisReply(lang, nick, mindfulPlan, options = {}) {
  const compass = String(mindfulPlan?.offlineCompassClause || '').trim();
  const isChat = Boolean(options?.isSameSpreadFollowUp);
  if (lang === 'en') {
    if (isChat) {
      const msg = `Please pause everything else right now, ${nick}. You don't have to carry this alone — reach out to someone you trust or call/text 988 or local emergency care right now.${compass ? ` ${compass}` : ''}`;
      return sanitizeOfflineReply(msg.length < 320 ? msg : msg.slice(0, 315).trimEnd(), lang);
    }
    const base = `I hear how heavy everything feels right now, ${nick}, and your safety matters far more than any card reading.\n\nNo card decides your life — please pause all pressure today and lean on real support around you.\n\nReach out to a trusted loved one, a doctor, or call/text 988 (or your local crisis line) right now, ${nick}.${compass ? ` ${compass}` : ''}`;
    const trimmed = base.length <= 420 ? base : base.replace(` ${compass}`, '');
    return sanitizeOfflineReply(trimmed, lang);
  }
  if (lang === 'zh') {
    if (isChat) {
      const msg = `现在请先停下所有压力，${nick}。你不用一个人硬扛，请立刻联系信任的亲友、医生或拨打心理危机援助热线（400-161-9995 / 12320）。${compass ? compass : ''}`;
      return sanitizeOfflineReply(msg.length < 320 ? msg : msg.slice(0, 315).trimEnd(), lang);
    }
    const base = `能感受到你此刻承受着很重的痛苦，${nick}——你的安全永远比任何解读都重要。\n\n牌面从不替你决定人生，眼下先给自己留出喘息与被接住的空间。\n\n今天请暂停所有重大决定，立刻联系信任的家人朋友、专业医生，或拨打心理援助热线（400-161-9995），你不需要独自撑过去。${compass ? ` ${compass}` : ''}`;
    const trimmed = base.length <= 420 ? base : base.replace(` ${compass}`, '');
    return sanitizeOfflineReply(trimmed, lang);
  }
  if (isChat) {
    const msg = `หยุดพักทุกเรื่องตรงหน้าก่อนนะ${nick} ตอนนี้ใจแบกหนักเกินรับคนเดียวแล้ว ติดต่อคนใกล้ตัวที่ไว้ใจหรือโทรสายด่วนสุขภาพจิต 1323 (ฟรี 24 ชม.) ทันทีเลยนะ${compass ? ` ${compass}` : ''}`;
    return sanitizeOfflineReply(msg.length < 320 ? msg : msg.slice(0, 315).trimEnd(), lang);
  }
  const base = `ตอนนี้ใจของ${nick}กำลังเจ็บและแบกไว้หนักเกินรับคนเดียวแล้วนะ สติขอให้ความปลอดภัยของ${nick}มาก่อนคำทำนายทุกอย่าง\n\nไพ่ไม่ได้ตัดสินชีวิต แค่สะท้อนว่าข้างในล้ามากจนสมควรมีคนช่วยประคอง\n\nตอนนี้หยุดทุกเรื่องก่อน แล้วทักหาคนในบ้าน เพื่อนที่ไว้ใจ แพทย์ หรือโทรสายด่วนสุขภาพจิต 1323 ได้ตลอด 24 ชม.เลยนะ${compass ? ` ${compass}` : ''}`;
  const trimmed = base.length <= 420 ? base : base.replace(` ${compass}`, '');
  return sanitizeOfflineReply(trimmed, lang);
}

function assembleBalancedReply(verdict, cardStory, actionAdvice, subtext, psychMirror, fallbackPrefix, isRepeat, lang, extra = '') {
  const opts = typeof extra === 'string' ? { thaiAstroCue: extra } : (extra && typeof extra === 'object' ? extra : {});
  const sep = lang === 'zh' ? '——' : ' — ';
  const shortLead = subtext?.shortLead || '';
  const p1Full = shortLead ? `${shortLead}${verdict}` : '';
  const recentJoined = Array.isArray(opts.recentTexts) ? opts.recentTexts.join(' ') : '';
  const pickFresh = (s) => {
    const clean = String(s || '').trim();
    if (!clean) return '';
    return recentJoined && recentJoined.includes(clean.slice(0, 22)) ? '' : clean;
  };
  const thaksaCue = pickFresh(opts.thaiAstroCue);
  const sevenCue = pickFresh(opts.thai7N9BClause);
  const quintCue = pickFresh(opts.quintClause);
  const compassCue = String(opts.compassClause || '').trim();
  const baseMirror = psychMirror?.short || '';

  const divPair = [sevenCue, quintCue].filter(Boolean).join(' · ');
  const p2Both = divPair ? `${cardStory} (${divPair})` : cardStory;
  const primaryDiv = sevenCue || quintCue || thaksaCue;
  const altDiv = quintCue || thaksaCue;
  const p2One = primaryDiv ? `${cardStory} (${primaryDiv})` : cardStory;
  const p2Alt = altDiv ? `${cardStory} (${altDiv})` : cardStory;

  const p3MirrorCompass = baseMirror && compassCue
    ? `${baseMirror}${sep}${compassCue}${sep}${actionAdvice}`
    : (baseMirror
        ? `${baseMirror}${sep}${actionAdvice}`
        : (compassCue ? `${compassCue}${sep}${actionAdvice}` : `${fallbackPrefix}${actionAdvice}`));
  const p3PreserveElement = (baseMirror && /ธาตุ|temperament|象/.test(baseMirror))
    ? `${baseMirror}${sep}${actionAdvice}`
    : (compassCue
        ? `${compassCue}${sep}${actionAdvice}`
        : (baseMirror ? `${baseMirror}${sep}${actionAdvice}` : `${fallbackPrefix}${actionAdvice}`));
  const p3MirrorOnly = baseMirror ? `${baseMirror}${sep}${actionAdvice}` : `${fallbackPrefix}${actionAdvice}`;
  const p3CompassOnly = compassCue ? `${compassCue}${sep}${actionAdvice}` : `${fallbackPrefix}${actionAdvice}`;
  const p3Fallback = `${fallbackPrefix}${actionAdvice}`;

  const candidates = [];
  if (isRepeat && p1Full) {
    candidates.push(
      `${p1Full}\n\n${p2Both}\n\n${p3MirrorCompass}`,
      `${p1Full}\n\n${p2One}\n\n${p3MirrorCompass}`,
      `${p1Full}\n\n${p2Alt}\n\n${p3MirrorCompass}`,
      `${p1Full}\n\n${cardStory}\n\n${p3MirrorCompass}`,
      `${p1Full}\n\n${p2One}\n\n${p3PreserveElement}`,
      `${p1Full}\n\n${cardStory}\n\n${p3PreserveElement}`,
      `${p1Full}\n\n${cardStory}\n\n${p3CompassOnly}`,
      `${p1Full}\n\n${cardStory}\n\n${p3Fallback}`,
      `${p1Full}\n\n${cardStory}\n\n${actionAdvice}`
    );
  }
  if (p1Full) {
    candidates.push(
      `${p1Full}\n\n${p2Both}\n\n${p3MirrorCompass}`,
      `${p1Full}\n\n${p2One}\n\n${p3MirrorCompass}`
    );
  }
  candidates.push(
    `${verdict}\n\n${p2Both}\n\n${p3MirrorCompass}`,
    `${verdict}\n\n${p2One}\n\n${p3MirrorCompass}`,
    `${verdict}\n\n${p2Alt}\n\n${p3MirrorCompass}`,
    `${verdict}\n\n${cardStory}\n\n${p3MirrorCompass}`,
    `${verdict}\n\n${p2One}\n\n${p3PreserveElement}`,
    `${verdict}\n\n${p2Alt}\n\n${p3PreserveElement}`,
    `${verdict}\n\n${cardStory}\n\n${p3PreserveElement}`,
    `${verdict}\n\n${cardStory}\n\n${p3CompassOnly}`,
    `${verdict}\n\n${cardStory}\n\n${p3MirrorOnly}`,
    `${verdict}\n\n${cardStory}\n\n${p3Fallback}`,
    `${verdict}\n\n${cardStory}\n\n${actionAdvice}`
  );

  for (const raw of candidates) {
    const clean = sanitizeOfflineReply(raw, lang);
    if (clean.length <= 544) return clean;
  }

  const avail = Math.max(60, 545 - verdict.length - actionAdvice.length - 4);
  const clippedStory = cardStory.length > avail ? trimToCompleteClause(cardStory, avail) : cardStory;
  const finalStr = sanitizeOfflineReply(`${verdict}\n\n${clippedStory}\n\n${actionAdvice}`, lang);
  return finalStr.length < 550 ? finalStr : trimToCompleteClause(finalStr, 548);
}

function stripCardPhrasesForChat(text) {
  return String(text || '')
    .replace(/(?:ผ่านไพ่ชุดนี้|ในไพ่ชุดนี้|จากหน้าไพ่ชุดนี้)/g, 'จากจังหวะตรงนี้')
    .replace(/\s+/g, ' ')
    .trim();
}

function assembleFollowUpReply(verdict, cardStory, actionAdvice, keyWarnCard, refCards, q, topic, subDomain, intent, options, lang, nick, extra = {}) {
  const depth = Number(options?.sameSpreadFollowUpDepth) || 1;
  const asksCard = /(ไพ่ใบไหน|ใบไหนบอก|ใบไหนชี้|ดูจากใบไหน|ไพ่ชื่อ|which card|what card|name the card|哪张牌)/i.test(String(q || ''));
  const nuanceRaw = getCardMeaningForTopic(keyWarnCard, topic, lang, subDomain)
    || getLocalizedCardData(keyWarnCard, lang)?.core
    || '';
  const cleanNuance = String(nuanceRaw || '').replace(/\s+/g, ' ').trim();
  const compassCue = String(extra?.compassClause || '').replace(/[.。]+$/, '').trim();
  const sevenCue = String(extra?.thai7N9BClause || '').replace(/[.。]+$/, '').trim();
  const quintCue = String(extra?.quintClause || '').replace(/[.。]+$/, '').trim();

  if (options?.isSameSpreadFollowUp) {
    const baseVerdict = stripCardPhrasesForChat(verdict).replace(/[.。]+$/, '').trim();
    const parts = [baseVerdict];

    if (cleanNuance && !baseVerdict.includes(cleanNuance.slice(0, 18))) {
      const cardTag = asksCard && keyWarnCard?.name
        ? (lang === 'en' ? `(${keyWarnCard.name}) ` : lang === 'zh' ? `（${keyWarnCard.name}）` : `(ตัวชี้หลักคือ ${keyWarnCard.name}) `)
        : '';
      const nuancePrefix = lang === 'en' ? '' : lang === 'zh' ? '' : 'ตรงจุดนี้เห็นชัดว่า';
      parts.push(`${cardTag}${nuancePrefix}${cleanNuance}`.replace(/^[.。\s]+|[.。\s]+$/g, ''));
    } else if (asksCard && keyWarnCard?.name) {
      parts.push(
        lang === 'en'
          ? `Key card here is ${keyWarnCard.name}.`
          : lang === 'zh'
            ? `最关键指向这张的是 ${keyWarnCard.name}。`
            : `ใบที่ชี้จุดนี้ตรงสุดคือ ${keyWarnCard.name}`
      );
    }

    if (intent === 'action' && actionAdvice) {
      parts.push(String(actionAdvice).replace(/[.。]+$/, '').trim());
    }

    const nudgePart = depth >= 3
      ? (lang === 'en'
          ? `If you want to zoom in deeper than this spread covers, you can draw 1-3 extra cards ${nick}.`
          : lang === 'zh'
            ? `如果想往当前牌面之外再追深一点，随时补抽 1 到 3 张牌就行。`
            : `ถ้าอยากเจาะมุมย่อยที่ลึกกว่าไพ่ชุดเดิม กดจั่วเพิ่ม 1-3 ใบได้นะ${nick}`)
      : '';

    const sep = lang === 'zh' ? '。' : lang === 'en' ? '. ' : ' ';
    const formatOnePara = (list) => sanitizeOfflineReply(
      list.filter(Boolean).join(sep).replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim(),
      lang
    );

    const candidateLists = [];
    if (compassCue) {
      candidateLists.push([...parts, compassCue, nudgePart]);
      if (parts.length > 1) {
        candidateLists.push([parts[0], compassCue, nudgePart]);
      }
    }
    if (sevenCue && !asksCard) {
      candidateLists.push([...parts, sevenCue, nudgePart]);
    }
    candidateLists.push([...parts, nudgePart]);

    for (const list of candidateLists) {
      const text = formatOnePara(list);
      if (text.length <= 315) return text;
    }

    let onePara = formatOnePara([...parts, nudgePart]);
    if (onePara.length > 315) {
      if (nudgePart) {
        const trimmedCore = formatOnePara([parts[0], nudgePart]);
        if (trimmedCore.length <= 315) return trimmedCore;
      }
      onePara = trimToCompleteClause(onePara, 315);
    }
    return onePara;
  }

  // expand_draw mode: concise 1-2 short paragraphs focusing directly on the new card(s)
  const cleanVerdict = String(verdict || '').trim();
  const cleanStory = String(cardStory || '').trim();
  const cleanAdvice = String(actionAdvice || '').trim();
  const bodyP2Base = cleanAdvice && intent === 'action' && cleanStory.length + cleanAdvice.length < 260
    ? `${cleanStory} ${cleanAdvice}`
    : cleanStory;

  const p2Options = [
    [bodyP2Base, quintCue, compassCue].filter(Boolean).join(' '),
    [bodyP2Base, sevenCue, compassCue].filter(Boolean).join(' '),
    [bodyP2Base, compassCue].filter(Boolean).join(' '),
    [bodyP2Base, quintCue].filter(Boolean).join(' '),
    bodyP2Base
  ].filter(Boolean);

  for (const p2 of p2Options) {
    const candidate = sanitizeOfflineReply(p2 ? `${cleanVerdict}\n\n${p2}` : cleanVerdict, lang);
    if (candidate.length <= 418) return candidate;
  }

  let twoPara = sanitizeOfflineReply(bodyP2Base ? `${cleanVerdict}\n\n${bodyP2Base}` : cleanVerdict, lang);
  if (twoPara.length > 418) {
    const budget = Math.max(80, 414 - cleanVerdict.length - 4);
    const trimmedStory = cleanStory.length > budget ? trimToCompleteClause(cleanStory, budget) : cleanStory;
    twoPara = sanitizeOfflineReply(trimmedStory ? `${cleanVerdict}\n\n${trimmedStory}` : cleanVerdict, lang);
  }
  return twoPara.length <= 418 ? twoPara : trimToCompleteClause(twoPara, 418);
}

function buildOfflineSelfRoastVerdict(lang, nick, outcomeCard, refCards, userProfile = {}, turnSeed = 0) {
  const revCount = (Array.isArray(refCards) ? refCards : []).filter((c) => Boolean(c?.reversed)).length;
  const suits = (Array.isArray(refCards) ? refCards : []).map((c) => c?.suit).filter(Boolean);
  const hasCups = suits.includes('Cups');
  const hasWands = suits.includes('Wands');
  const hasSwords = suits.includes('Swords');
  const hasPent = suits.includes('Pentacles');
  const elem = String(userProfile?.elemShort || '').trim();
  const isRevOutcome = Boolean(outcomeCard?.reversed);

  if (lang === 'en') {
    if (isRevOutcome || revCount >= 2) {
      return `Honestly, ${nick}, you act like you have everything handled on the outside, while stubbornly avoiding the one messy truth these cards keep pointing at.`;
    }
    if (hasSwords && hasWands) {
      return `Between your sharp tongue and restless impatience, ${nick}, half your stress comes from trying to prove you’re right instead of choosing peace.`;
    }
    return `You’re plenty capable, ${nick}, but your biggest blind spot is talking yourself into overthinking instead of owning what you actually want.`;
  }
  if (lang === 'zh') {
    if (isRevOutcome || revCount >= 2) {
      return `说句扎心的实话，${nick}——你嘴上总说没事还能扛，其实最擅长把真正卡心里的委屈死死咽回去。`;
    }
    if (hasSwords && hasWands) {
      return `直白讲一句，${nick}——你一半的内耗都来自嘴硬心急，明明自己也在意却偏要装作看得很开。`;
    }
    return `你能力不差，${nick}，但最明显的盲点就是想得太精、行动前自己先设一堆限制，反倒耽误了自己。`;
  }
  if ((hasCups && hasWands && revCount >= 1) || (isRevOutcome && hasCups)) {
    return `พูดตรงๆ แบบเพื่อนเลยนะ${nick} — ภายนอกดูใจเย็นและยอมเข้าใจทุกคนเก่ง แต่พอเหนื่อยสะสมทีไรมักเก็บเงียบจนปรี๊ดหรือปิดประตูใส่คนรอบตัวแบบไม่บอกเหตุผล`;
  }
  if (revCount >= 2 || isRevOutcome) {
    return elem
      ? `เอาตรงๆ ไม่อ้อมเลยนะ${nick} — จุดบอดของคนธาตุ${elem}หน้าไพ่ชุดนี้คือมั่นใจในมาตรฐานตัวเองสูงเกินไปจนบางทีเผลอดื้อเงียบและปฏิเสธคำเตือนที่หวังดี`
      : `เอาตรงๆ เลยนะ${nick} — ปากบอกอยากเดินหน้าและคุมทุกอย่างได้ แต่ในใจยังแอบผูกปมเก่าไว้แน่นจนทำตัวเองเหนื่อยซ้ำจุดเดิม`;
  }
  if (hasSwords && hasWands) {
    return `ทักตรงๆ แบบเพื่อนเลยนะ${nick} — คิดไวพูดตรงแถมใจร้อนจนบางครั้งชนะเหตุผลได้หมด แต่แพ้ตรงที่เก็บคำพูดตัวเองไม่ทันก่อนคนข้างๆ จะเหนื่อยตาม`;
  }
  if (hasPent) {
    return `พูดแบบแทงใจเลยนะ${nick} — เก่งเรื่องคิดคำนวณความคุ้มค่าและวางแผนยาว แต่ข้อเสียคือคิดนานจนเสียจังหวะและหวงพื้นที่ปลอดภัยเกินพอดี`;
  }
  const pool = [
    `บอกตรงๆ แบบเพื่อนสนิทเลยนะ${nick} — ดูเหมือนคนนิ่งคุมเกมเก่ง แต่ความจริงแคร์สายตาและคำตัดสินคนอื่นมากกว่าที่ปากตัวเองยอมรับเยอะ`,
    `พูดตรงๆ เลยนะ${nick} — ความเก่งของตัวเองมีอยู่แล้ว แต่ชอบเอาเวลาครึ่งหนึ่งไปลังเลกับเรื่องที่ยังมาไม่ถึงแทนที่จะลงมือให้จบๆ`
  ];
  return pool[Math.abs(Math.trunc(Number(turnSeed) || 0)) % pool.length];
}

export function synthesizeDeepReply(state, question, cards, options = {}) {
  const lang = normalizeLang(state.lang);
  const nick = state.user.nickname || (lang === 'en' ? 'my friend' : lang === 'zh' ? '朋友' : 'เพื่อน');
  const q = (question || '').trim();
  const recentTexts = getRecentSatiTexts(state, 2);
  const turnSeed = (Array.isArray(state?.chatHistory) ? state.chatHistory.length : 0) + (Number(state?.deckNumber) || 1);
  const { topic, subDomain, intent, isBroadOpen, isAgeTiming } = detectTopicAndIntent(q, state.lastTopic);
  const qProfile = { topic, subDomain, intent, isBroadOpen, isAgeTiming, rawQuestion: q };
  const isRepeat = isRepeatedTopicIntent(state, q, topic, intent);
  state.lastTopic = topic;

  let refCards = cards && cards.length > 0 ? hydrateDeckCards(cards) : (state.natalCards.length > 0 ? hydrateDeckCards(state.natalCards.slice(0, 3)) : []);
  const bkkNow = getBangkokCalendarParts(options?.referenceDate ?? new Date());
  if (
    options?.referenceDate != null
    && state?.user
    && (state.user.day || state.user.birthDay || state.user.birthdate || state.user.birthDate)
    && (
      !state.user.annualThaksa
      || state.user.annualThaksa.referenceDateISO !== bkkNow.isoDate
      || typeof state.user.age !== 'number'
      || state.user.age !== state.user.annualThaksa?.ageCompleted
    )
  ) {
    computeNatalProfile(state.user, bkkNow.isoDate);
  }
  const readingMode = options?.isSameSpreadFollowUp
    ? 'same_spread_chat'
    : (options?.isExpandFollowUp ? 'expand_draw' : 'main_spread');
  const rawHist = Array.isArray(state?.chatHistory) ? state.chatHistory : [];
  const scopedHist = typeof state?.deckResetAtIndex === 'number' ? rawHist.slice(state.deckResetAtIndex) : rawHist;
  const filteredHist = scopedHist.filter((h) => h && !h.isDrawAction && !h.isExpandAction);
  const isUserEntry = (h) => h?.role === 'user' || (!h?.role && !['สติ', 'Sati', '思谛'].includes(h?.speaker));
  const lastHist = filteredHist[filteredHist.length - 1];
  const lastIsCurrentQ = Boolean(lastHist && isUserEntry(lastHist) && String(lastHist.text || '').trim() === q);
  const priorHistForPsych = (lastIsCurrentQ ? filteredHist.slice(0, -1) : filteredHist).map((h) => ({
    ...h,
    role: isUserEntry(h) ? 'user' : 'sati'
  }));
  const isFirstTurn = readingMode === 'main_spread'
    && !priorHistForPsych.some((h) => h.role === 'user')
    && (Number(state?.deckNumber) || 1) <= 1;

  if (Boolean(options?.isFuture10) && refCards.length === 10 && !options?.isSameSpreadFollowUp) {
    const isFutureHorizonQ = !q
      || /(?:อนาคต|ปีหน้า|เดือนหน้า|ระยะยาว|1-2\s*ปี|ข้างหน้า|ต่อไป|ภาพใหญ่.*ปี|future|next\s+year|long[\s-]?term|horizon|roadmap|trajectory|未来|明年|长远|走势)/i.test(q)
      || qProfile.intent === 'timing'
      || qProfile.isAgeTiming;
    const fPos = isFutureHorizonQ ? getLocalizedFuture10Positions(lang) : getLocalizedCelticPositions(lang);
    const futureThaksa = computeUpcomingThaksaWindows(state.user, state.user?.annualThaksa || null, qProfile, {
      lang,
      referenceDate: bkkNow.isoDate
    });
    const transits10 = computeSiderealPlanetaryTransits(state.user, bkkNow.isoDate, { lang });
    const futurePlan = buildMindfulCommunicationPlan(q, refCards, state.user, {
      annualThaksa: state.user?.annualThaksa || null,
      siderealTransits: transits10
    }, {
      lang,
      history: priorHistForPsych,
      questionProfile: qProfile,
      readingMode: 'main_spread',
      isFuture10: true,
      isFirstTurn,
      isRepeat,
      recentTexts,
      turnSeed
    });
    if (futurePlan.crisisFlag) {
      return buildOfflineCrisisReply(lang, nick, futurePlan, options);
    }
    const cardLbl = (c) => getLocalizedCardLabelInline(c, lang);
    const cardData = (c) => getLocalizedCardData(c, lang);
    const cNow = refCards[0];
    const cCross = refCards[1];
    const cRoot = refCards[2];
    const c36 = refCards[4];
    const c612 = refCards[5];
    const cStance = refCards[6];
    const cEnv = refCards[7];
    const cOut = refCards[9];
    const futureLine = futureThaksa?.shortOfflineClause || '';
    const transitNote = transits10?.shortOfflineClause || '';
    const outTone = scoreCardPolarity(cOut);
    if (!isFutureHorizonQ) {
      if (lang === 'en') {
        const p1 = `Zooming into the full 10-card macro picture on "${q}", ${nick}, the heart of the matter sits on ${cardLbl(cNow)} crossing ${cardLbl(cCross)} (${fPos[1]}).`;
        const p2 = `Beneath the surface, ${cardLbl(cRoot)} (${cardData(cRoot).core}) drives your deeper motive while ${cardLbl(cEnv)} shows how people and outside conditions are pushing on this situation.`;
        const p3 = `Your leverage point is adjusting your stance through ${cardLbl(cStance)} so the near turn (${cardLbl(c612)}) works in your favor instead of draining energy.`;
        const p4 = `The macro landing card ${cardLbl(cOut)} points ${outTone === 'caution' ? 'to a risk you need to close early' : 'toward a solid, lasting breakthrough'} — ${cardData(cOut).advice}`;
        return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
      }
      if (lang === 'zh') {
        const p1 = `用 10 张深度全景来拆解“${q}”，${nick}，核心局面落在 ${cardLbl(cNow)} 与 ${cardLbl(cCross)} 的正面角力。`;
        const p2 = `表象之下，${cardLbl(cRoot)}（${cardData(cRoot).core}）是真正的深层驱动，而 ${cardLbl(cEnv)} 揭示了周围人与外部环境正在施加的实际推力。`;
        const p3 = `破局关键在于以 ${cardLbl(cStance)} 调整自身姿态，接住 ${cardLbl(c612)} 带来的近期转机。`;
        const p4 = `大局最终落点在 ${cardLbl(cOut)}——${outTone === 'caution' ? '提醒你尽早堵住隐患' : '长线格局稳健向好'}，当下关键：${cardData(cOut).advice}`;
        return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
      }
      const p1 = `ผ่าภาพใหญ่แบบเจาะลึก 10 ใบในเรื่อง "${q}" นะ${nick} — แก่นเรื่องตอนนี้ตั้งอยู่บน ${cardLbl(cNow)} โดยมีแรงต้านหรือจุดตัดสำคัญที่ ${cardLbl(cCross)} (${fPos[1]})`;
      const p2 = `ลึกลงไปใต้ผิวน้ำ มีรากฐานจาก ${cardLbl(cRoot)} (${cardData(cRoot).core}) คอยขับเคลื่อนอยู่ ขณะที่ฝั่งคนรอบข้างและปัจจัยภายนอกสะท้อนผ่าน ${cardLbl(cEnv)} ซึ่งเป็นตัวแปรที่มองข้ามไม่ได้`;
      const p3 = `จุดพลิกเกมอยู่ในมือของ${nick}เอง ผ่านการปรับท่าทีแบบ ${cardLbl(cStance)} เพื่อรับจังหวะเปลี่ยนระยะใกล้ที่ ${cardLbl(c612)}`;
      const p4 = `บทสรุปภาพใหญ่ตกที่ ${cardLbl(cOut)} ${outTone === 'caution' ? 'ซึ่งเตือนชัดให้รีบปิดช่องโหว่ก่อนบานปลาย' : 'ที่เปิดทางเติบโตได้มั่นคงและชัดเจนในระยะยาว'} — ${cardData(cOut).advice}`;
      return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
    }
    if (lang === 'en') {
      const p1 = `Looking deep and far ahead (1–2+ years) on "${q || 'your path'}", ${nick}, your anchor sits on ${cardLbl(cNow)} crossing ${cardLbl(cCross)} (${fPos[1]}).`;
      const p2 = `Beneath the surface, ${cardLbl(cRoot)} shapes your deeper foundation while ${cardLbl(c36)} (${cardData(c36).core}) forms the 3–6 month shift, pivoting into months 6–12 via ${cardLbl(c612)}.`;
      const p3 = `With ${cardLbl(cEnv)} showing outside allies and pressure, adjusting through ${cardLbl(cStance)} determines how cleanly you cross the turning point.${futureLine ? ` ${futureLine}.` : ''}${transitNote ? ` ${transitNote}.` : ''}`;
      const p4 = `Your 1–2+ year landing point in ${cardLbl(cOut)} points ${outTone === 'caution' ? 'to a clear need for disciplined pacing' : 'toward durable growth'} — ${cardData(cOut).advice}`;
      return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
    }
    if (lang === 'zh') {
      const p1 = `以 10 张深度全景放眼未来 1 至 2 年以上，${nick}，眼下局面的核心立足于 ${cardLbl(cNow)} 与 ${cardLbl(cCross)} 的正面考验。`;
      const p2 = `深层根基由 ${cardLbl(cRoot)} 托底，第 3–6 个月将由 ${cardLbl(c36)} 带出节奏（${cardData(c36).core}），到第 6–12 个月迎来 ${cardLbl(c612)} 的关键转折。`;
      const p3 = `结合外部环境 ${cardLbl(cEnv)}，若能以 ${cardLbl(cStance)} 调整姿态，长线盘面会稳步向你倾斜。${futureLine ? ` ${futureLine}。` : ''}${transitNote ? ` ${transitNote}。` : ''}`;
      const p4 = `1 至 2 年以上的长远落点收在 ${cardLbl(cOut)}——${outTone === 'caution' ? '提醒你早做风险预案' : '长线回馈扎实可期'}，当下关键：${cardData(cOut).advice}`;
      return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
    }
    const p1 = `เจาะลึกภาพใหญ่และมองไกลล่วงหน้า 1–2 ปีขึ้นไปนะ${nick} — จุดตั้งต้นของเรื่องนี้วางอยู่บน ${cardLbl(cNow)} โดยมีแรงปะทะหลักที่ ${cardLbl(cCross)} (${fPos[1]})`;
    const p2 = `รากฐานลึกๆ มาจาก ${cardLbl(cRoot)} ก่อนที่ช่วง 3–6 เดือนข้างหน้าเกมจะเริ่มก่อตัวผ่าน ${cardLbl(c36)} (${cardData(c36).core}) แล้วเข้าจุดเปลี่ยนสำคัญในเดือนที่ 6–12 ที่ ${cardLbl(c612)}`;
    const p3 = `เมื่อชั่งร่วมกับปัจจัยคนรอบข้าง (${cardLbl(cEnv)}) กุญแจคุมเกมระยะยาวคือการปรับท่าทีแบบ ${cardLbl(cStance)}${futureLine ? ` (${futureLine})` : ''}${transitNote ? ` · ${transitNote}` : ''}`;
    const p4 = `ปลายทาง 1–2 ปีขึ้นไปตกที่ ${cardLbl(cOut)} ${outTone === 'caution' ? 'ซึ่งเตือนชัดให้วางแผนปิดความเสี่ยงแต่เนิ่นๆ' : 'ที่เปิดทางเติบโตได้มั่นคงจริงถ้ายืนระยะถึง'} — ${cardData(cOut).advice}`;
    return sanitizeOfflineReply(`${p1}\n\n${p2}\n\n${p3}\n\n${p4}`, lang);
  }
  if (refCards.length === 10) {
    const pickIdx = selectRelevantNatalIndices(topic, intent, q);
    refCards = pickIdx.map((i) => refCards[i]);
  }

  const outcomeCard = refCards[refCards.length - 1];
  const spreadTone = computeSpreadScore(refCards);
  const outcomeTone = scoreCardPolarity(outcomeCard);
  const natalCard = findMatchingNatalCard(state, topic, outcomeCard);
  const keyWarnCard = (intent === 'outcome' && outcomeTone !== 'caution')
    ? outcomeCard
    : (refCards.find((c) => scoreCardPolarity(c) === 'caution') || outcomeCard);
  const rawActionAdvice = getLocalizedCardData(keyWarnCard, lang).advice || getLocalizedCardData(outcomeCard, lang).advice;
  const calibList = Array.isArray(state?.calibrationFeedback) ? state.calibrationFeedback : [];
  const latestInacc = [...calibList].reverse().find((c) => c && c.verdict === 'inaccurate' && String(c.note || '').trim());
  const latestAcc = [...calibList].reverse().find((c) => c && c.verdict === 'accurate');
  const activeCalib = latestInacc || latestAcc || null;
  let calibClause = '';
  if (activeCalib) {
    const cleanNote = String(activeCalib.note || activeCalib.question || '')
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\u20E3\uFE0F]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    if (activeCalib.verdict === 'inaccurate' && cleanNote) {
      calibClause = lang === 'en'
        ? ` (Adjusted for: ${cleanNote})`
        : lang === 'zh'
          ? `（已结合你补充的“${cleanNote}”调整）`
          : ` (ปรับตามบริบท: ${cleanNote})`;
    } else if (activeCalib.verdict === 'accurate') {
      calibClause = lang === 'en'
        ? ` (Aligned with your confirmed point${cleanNote ? `: ${cleanNote}` : ''})`
        : lang === 'zh'
          ? `（延续你确认吻合的重点${cleanNote ? `：${cleanNote}` : ''}）`
          : ` (ต่อยอดจุดที่ยืนยันว่าตรง${cleanNote ? `: ${cleanNote}` : ''})`;
    }
  }
  const actionAdvice = calibClause ? `${rawActionAdvice}${calibClause}` : rawActionAdvice;
  const subtext = buildSubtextHook(intent, topic, isRepeat, nick, lang);
  const psychMirror = buildPsychMirrorClause(state.user, refCards, spreadTone, nick, lang, turnSeed, recentTexts);
  const thaksaFocus = selectDomainThaksaFocus(
    state.user,
    state.user?.annualThaksa || null,
    qProfile,
    { lang, cards: refCards, isNatal10: cards?.length === 10 }
  );
  const thai7N9B = computeThai7Number9Base(
    state.user,
    qProfile,
    { lang, annualThaksa: state.user?.annualThaksa || null, cards: refCards }
  );
  const quintessence = computeTarotQuintessence(refCards, { lang, questionProfile: qProfile });
  const mindfulPlan = buildMindfulCommunicationPlan(
    q,
    refCards,
    state.user,
    {
      annualThaksa: state.user?.annualThaksa || null,
      domainThaksa: thaksaFocus,
      thai7N9B,
      quintessence
    },
    {
      lang,
      history: priorHistForPsych,
      questionProfile: qProfile,
      readingMode,
      isNatal10: cards?.length === 10,
      isFirstTurn,
      isRepeat,
      recentTexts,
      turnSeed
    }
  );
  if (mindfulPlan.crisisFlag) {
    return buildOfflineCrisisReply(lang, nick, mindfulPlan, options);
  }
  const isSelfRoast = Boolean(mindfulPlan?.isSelfRoast);

  const upcomingThaksa = (isAgeTiming || intent === 'timing')
    ? computeUpcomingThaksaWindows(state.user, state.user?.annualThaksa || null, qProfile, { lang })
    : null;
  const rawThaiCue = thaksaFocus?.shortOfflineClause || '';
  const thaiAstroCue = rawThaiCue && !recentTexts.join(' ').includes(rawThaiCue.slice(0, 22)) ? rawThaiCue : '';
  const thai7N9BClause = thai7N9B?.available ? (thai7N9B.shortOfflineClause || '') : '';
  const quintClause = quintessence?.shortOfflineClause || '';
  const compassClause = mindfulPlan?.offlineCompassClause || '';
  const isContactReturnQ = topic === 'love' && /(?:ทักมา|ทักกลับ|ทักไป|ติดต่อมา|ติดต่อกลับ|ตอบกลับ|ตอบแชท|ตอบไลน์|กลับมา|ง้อ|คืนดี|reconcil|text\s*(?:me|back)|reach out|contact|come back|联系|复合|回来)/i.test(q);

  if (lang === 'en' || lang === 'zh') {
    const isEn = lang === 'en';
    const pair = intent === 'decision' ? extractGenuineBinaryChoices(q, lang) : null;

    let verdict = '';
    if (isSelfRoast) {
      verdict = buildOfflineSelfRoastVerdict(lang, nick, outcomeCard, refCards, state.user, turnSeed);
    } else if (pair) {
      const [optA, optB] = pair;
      const warnCount = refCards.filter((c) => scoreCardPolarity(c) === 'caution').length;
      if (spreadTone === 'favorable' && warnCount === 0 && outcomeTone !== 'caution') {
        verdict = isEn
          ? `Between "${optA}" and "${optB}", go with "${optA}", ${nick} — the spread clearly leans that way.`
          : `在“${optA}”和“${optB}”之间，直接选“${optA}”，${nick}——这组牌明显更支持这边。`;
      } else if (spreadTone === 'caution' || warnCount >= Math.ceil(refCards.length / 2)) {
        verdict = isEn
          ? `Between "${optA}" and "${optB}", hold off on rushing into "${optA}", ${nick} — staying grounded with "${optB}" is much safer right now.`
          : `在“${optA}”和“${optB}”之间，先别急着冲向“${optA}”，${nick}——眼下先守住“${optB}”稳妥得多。`;
      } else {
        verdict = isEn
          ? `Between "${optA}" and "${optB}", it’s still close, ${nick} — verify concrete conditions for "${optA}" before letting go of "${optB}".`
          : `在“${optA}”和“${optB}”之间眼下势均力敌，${nick}——先把“${optA}”的条件核对稳，再决定要不要放手“${optB}”。`;
      }
    } else if (intent === 'decision') {
      verdict = (spreadTone === 'caution' || outcomeTone === 'caution')
        ? (isEn ? `Honestly, ${nick}, hold off for now — pushing hard right here carries too much blind risk.` : `说实在的，${nick}，眼下还不宜硬冲，先稳一拍更安全。`)
        : (spreadTone === 'favorable')
          ? (isEn ? `Yes, go for it, ${nick} — the cards give you more backing than risk here.` : `可以去推进，${nick}——这组牌给你的支撑远大于风险。`)
          : (isEn ? `You can move forward, ${nick}, just lock down clear boundaries before committing fully.` : `这件事能做，${nick}，先把防踩坑的边界和条件立清楚就行。`);
    } else if (isContactReturnQ && (intent === 'outcome' || intent === 'other_person')) {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? (isEn ? `There is a real opening for renewed contact, ${nick} — the tie still holds warmth once the air feels safe.` : `对方主动联系或回头聊开的几率偏高，${nick}——心里仍有牵挂，只是在等氛围平稳。`)
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? (isEn ? `Contact looks quiet for now, ${nick} — lingering tension keeps their guard up, so do not force a chase.` : `近期主动联系或回头的信号偏弱，${nick}——对方防备和心结未散，先别急着追问。`)
          : (isEn ? `Contact sits fifty-fifty right now, ${nick} — calm space gives them room to reach out without pressure.` : `目前联系或回头的几率一半一半，${nick}——先留出轻松不施压的空间更有机会开口。`);
    } else if (intent === 'other_person') {
      const midWarn = refCards.find((c) => scoreCardPolarity(c) === 'caution');
      const isFamilyTopic = subDomain === 'family' || /family|parent|mom|dad|家庭|父母|爸妈/i.test(q);
      const isSocialTopic = !isFamilyTopic && subDomain === 'social';
      const isProTopic = !isFamilyTopic && !isSocialTopic && (topic === 'work' || topic === 'money' || /boss|manager|client|coworker|team|partner|老板|上司|客户|同事/i.test(q));
      if (isFamilyTopic) {
        verdict = (outcomeTone === 'caution' || spreadTone === 'caution')
          ? (isEn ? `From your family’s side, ${nick}, worry about your stability makes them cautious rather than cold.` : `家人这边其实多半是担心你走偏或扛太重，${nick}，并不是刻意否定你。`)
          : (isEn ? `Your close circle wants to see your plan stay steady, ${nick}, and warms up quickly once reassured.` : `家里人整体希望你稳妥顺遂，${nick}，把你的把握讲清楚就能得到支持。`);
      } else if (isSocialTopic) {
        verdict = (outcomeTone === 'caution' || spreadTone === 'caution')
          ? (isEn ? `Honestly, ${nick}, this friend holds quiet reservations or competition underneath — keep clear personal boundaries.` : `坦白说，${nick}，这位朋友私下态度还有保留或顾忌，先守好自己的边界。`)
          : (isEn ? `Your friend appears genuine, ${nick}, with steady goodwill shown through real actions rather than empty talk.` : `这位朋友对你的心意整体算真诚，${nick}，看实际行动比听客套话更准。`);
      } else if (isProTopic) {
        if (outcomeTone === 'caution' || spreadTone === 'caution') {
          verdict = isEn ? `To be candid, ${nick}, they still hold real reservations and aren’t ready to sign off blindly.` : `坦白跟你说，${nick}，对方眼下心里还有顾虑与保留，暂时还没打算彻底点头。`;
        } else if (spreadTone === 'favorable' && outcomeTone === 'favorable') {
          verdict = midWarn
            ? (isEn ? `Overall they appreciate your work, ${nick}, though one lingering question keeps them from full commitment yet.` : `整体上对方认可你的能力，${nick}，只是还有一小块疑虑没解开才没彻底松口。`)
            : (isEn ? `They view your work favorably and are open to backing you directly, ${nick}.` : `对方整体很认可你这边，也愿意直接配合推进，${nick}。`);
        } else {
          verdict = isEn ? `Right now they’re watching your concrete follow-through closely before taking a firm stance, ${nick}.` : `对方目前还在观望你的实际表现和条件，${nick}——既没否定，也还没完全拍板。`;
        }
      } else if (outcomeTone === 'caution' || spreadTone === 'caution') {
        verdict = isEn ? `To be candid, ${nick}, they still keep their guard up and aren’t ready to open up all the way.` : `直白跟你说，${nick}，对方心里还筑着防备或有顾虑，暂时没法完全敞开。`;
      } else if (spreadTone === 'favorable' && outcomeTone === 'favorable') {
        verdict = midWarn
          ? (isEn ? `They genuinely care about you, ${nick}, though one quiet worry makes them hesitate at times.` : `对方心里确实有你，${nick}，只是卡在某个隐忧上才显得时快时慢。`)
          : (isEn ? `They’re sincere about you and want things between you to grow openly, ${nick}.` : `对方对你很真诚，心意也愿意坦荡向你靠近，${nick}。`);
      } else {
        verdict = isEn ? `Right now they’re testing the waters quietly, ${nick} — neither pulling away nor diving all in yet.` : `对方目前处于观望权衡，${nick}——既没抽离，也还没打算全情投入。`;
      }
    } else if (intent === 'outcome') {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? (isEn ? `Your odds look genuinely strong here, ${nick} — the momentum leans in your favor.` : `这件事成算很高，${nick}——整体势头站在你这边。`)
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? (isEn ? `Keeping the exact same approach is likely to hit friction, ${nick} — something needs adjusting first.` : `如果还按老路硬推很容易卡住，${nick}——必须先把卡点理顺。`)
          : (isEn ? `It’s fifty-fifty right now, ${nick}, and consistent follow-through decides how it lands.` : `眼下五五开，${nick}，最后能不能成主要看你能不能稳稳跟进到底。`);
    } else if (intent === 'timing') {
      if (isAgeTiming && upcomingThaksa?.shortOfflineClause) {
        verdict = isEn
          ? `${upcomingThaksa.shortOfflineClause}, ${nick} — and the card rhythm adds ${estimateTimingFromCard(outcomeCard, 'en')}`
          : `${upcomingThaksa.shortOfflineClause}，${nick}——同时牌面提示${estimateTimingFromCard(outcomeCard, 'zh')}`;
      } else {
        verdict = isEn
          ? `On timing, ${nick}: ${estimateTimingFromCard(outcomeCard, 'en')}`
          : `时间上看，${nick}：${estimateTimingFromCard(outcomeCard, 'zh')}`;
      }
    } else if (intent === 'why') {
      verdict = isEn
        ? `If you’re wondering why this keeps snagging, ${nick}, the spread puts its finger right on it.`
        : `如果你想知道这件事究竟卡在哪里，${nick}，这几张牌把根由点得很明。`;
    } else if (intent === 'action') {
      verdict = isEn
        ? `If you’re looking for the cleanest way to handle this next, ${nick}, look at how these cards connect.`
        : `要是问接下来怎么应对最实在，${nick}，这几张牌已经把路数排出来了。`;
    } else {
      const explainTone = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? 'favorable'
        : (spreadTone === 'caution' || outcomeTone === 'caution') ? 'caution' : 'balanced';
      const explainMap = isEn
        ? {
            study: {
              favorable: `On your study or exam path right now, ${nick}, clarity and focus are clicking into place.`,
              caution: `On your studies right now, ${nick}, tighten weak spots and double-check deadlines before resting easy.`,
              balanced: `For your study focus now, ${nick}, consistent review beats last-minute cramming.`
            },
            health: {
              favorable: `On vitality and recovery now, ${nick}, steady energy is returning if you protect your sleep.`,
              caution: `For your health right now, ${nick}, rest is overdue — slow down and consult a doctor for lingering symptoms.`,
              balanced: `For your body and mind now, ${nick}, clean daily rhythm restores balance faster than pushing through.`
            },
            family: {
              favorable: `Inside your family circle right now, ${nick}, warmth and mutual support come cleanly through plain talk.`,
              caution: `At home right now, ${nick}, unspoken worries may spark friction — listen gently without absorbing every burden.`,
              balanced: `With family right now, ${nick}, calm boundaries keep care from turning into pressure.`
            },
            property: {
              favorable: `On housing, property, or relocation right now, ${nick}, timing opens for finding a fitting place cleanly.`,
              caution: `For property or moving plans now, ${nick}, inspect contracts, hidden costs, and location limits before signing.`,
              balanced: `On home or vehicle plans now, ${nick}, compare practical options calmly before locking in.`
            },
            lucky: {
              favorable: `${getThaksaColorGuidance(state.user?.dayName, 'en') || `Auspicious energy aligns smoothly for you right now, ${nick}.`}`,
              caution: `${getThaksaColorGuidance(state.user?.dayName, 'en') || `Avoid clashing hues and stay deliberate before locking in luck choices, ${nick}.`}`,
              balanced: `${getThaksaColorGuidance(state.user?.dayName, 'en') || `Steady grounded choices carry the cleanest luck right now, ${nick}.`}`
            },
            travel: {
              favorable: `For your travel or overseas plans, ${nick}, timing opens smoothly once schedules and documents are locked in early.`,
              caution: `On travel plans now, ${nick}, double-check bookings, budget buffer, and itinerary timings before locking everything down.`,
              balanced: `Your trip looks workable, ${nick} — clear logistics and early prep decide how smoothly it flows.`
            },
            legal: {
              favorable: `On this legal or formal document matter, ${nick}, clarity leans toward settling in your favor once records stay organized.`,
              caution: `On this document or legal dispute, ${nick}, verify every clause in writing before signing or confronting anyone.`,
              balanced: `For this legal or paperwork issue, ${nick}, steady documentation and calm verification carry the strongest leverage.`
            },
            social: {
              favorable: `Around your close friends right now, ${nick}, sincere support shows up clearly through people who respect your boundaries.`,
              caution: `Watch friendship boundaries right now, ${nick} — quiet envy or guarded talk calls for keeping personal plans private.`,
              balanced: `In your social circle now, ${nick}, let actions over time prove who truly backs you.`
            },
            work: {
              favorable: `Looking at your work path right now, ${nick}, things are opening up cleanly in your favor.`,
              caution: `On work right now, ${nick}, pause to verify all facts and details before making any big jump.`,
              balanced: `On work right now, ${nick}, steady pacing and clear priorities will carry you furthest.`
            },
            money: {
              favorable: `On finances right now, ${nick}, cash flow and practical opportunities are moving in your favor.`,
              caution: `Looking at your money flow, ${nick}, tighten your numbers and hold back from risky moves right now.`,
              balanced: `With finances right now, ${nick}, balance and disciplined tracking matter more than speed.`
            },
            love: {
              favorable: `In love right now, ${nick}, warmth and honest openness are building naturally between you.`,
              caution: `In your love life right now, ${nick}, lingering doubts need calm clarity before reacting.`,
              balanced: `In relationships right now, ${nick}, gentle patience and honest listening keep things steady.`
            },
            self: {
              favorable: `Looking at your personal balance right now, ${nick}, your energy is steady and supportive.`,
              caution: `For your personal life and close circle right now, ${nick}, protect your peace before absorbing extra stress.`,
              balanced: `For your personal rhythm right now, ${nick}, small intentional boundaries restore clarity fast.`
            },
            general: {
              favorable: `Looking at what’s unfolding, ${nick}, momentum is opening up clearly on your side.`,
              caution: `Looking closely at these cards, ${nick}, take this as a cue to slow down and verify reality before pushing.`,
              balanced: `Looking at what’s unfolding, ${nick}, this is a turning stretch where calm pacing makes the difference.`
            }
          }
        : {
            study: {
              favorable: `看你近期的学业或考试走势，${nick}，思路清晰、掌握度正在稳步拉高。`,
              caution: `学业和考核方面目前有疏漏提醒，${nick}，把薄弱板块和截止细节再核对一遍才稳。`,
              balanced: `眼下学习需要稳扎稳打，${nick}，保持规律节奏比临时抱佛脚更有把握。`
            },
            health: {
              favorable: `从身心恢复来看，${nick}，只要守住作息和饮水睡眠，精力会明显回升。`,
              caution: `健康信号在提醒你歇一拍了，${nick}，长期累或身体有不适记得去正规检查，别硬撑。`,
              balanced: `目前体质和情绪重在调养，${nick}，规律作息就是眼下最好的修复。`
            },
            family: {
              favorable: `家里最近气场温和顺畅，${nick}，坦诚多聊几句就能拿到实在的支持。`,
              caution: `家人之间最近容易因各自憋着担心而误会，${nick}，耐心沟通但别把所有压力全往自己身上揽。`,
              balanced: `与家人相处重在分寸感，${nick}，既表达关心也留出彼此空间会轻松很多。`
            },
            property: {
              favorable: `看你买房、租房或搬迁置业一事，${nick}，近期有望遇到条件合心意的选项。`,
              caution: `置业、签租或买车前务必看清合同和隐性开销，${nick}，别因急着定下来忽略硬伤。`,
              balanced: `居住或大宗资产安排宜货比三家，${nick}，把预算和通勤条件摆平再签字。`
            },
            lucky: {
              favorable: `${getThaksaColorGuidance(state.user?.dayName, 'zh') || `当前吉运与你本命气场相合，${nick}。`}`,
              caution: `${getThaksaColorGuidance(state.user?.dayName, 'zh') || `近期选色或改运宜避开冲突元素，${nick}。`}`,
              balanced: `${getThaksaColorGuidance(state.user?.dayName, 'zh') || `稳健搭配吉色能帮你更好地借势开运，${nick}。`}`
            },
            travel: {
              favorable: `看你出国或远行安排，${nick}，只要提前确认行程与证件，整体顺畅可期。`,
              caution: `近期出行或涉外安排要多核对签证、预算与时间表，${nick}，别临时仓促改线。`,
              balanced: `远行计划有推进空间，${nick}，把备用方案和花销算稳就能放心出发。`
            },
            legal: {
              favorable: `法律、合同或手续纠纷方面，${nick}，只要证据与条款齐备，整体正在朝妥善收尾推进。`,
              caution: `涉及官司、签约或公文往来时，${nick}，务必把所有条款与凭证写实留底，切忌口头轻信。`,
              balanced: `眼下纠纷或文件事宜拼的是冷静与证据链，${nick}，按程序一步步核实最稳妥。`
            },
            social: {
              favorable: `看你身边朋友与人际圈，${nick}，真正靠谱的人愿意在关键时刻出面挺你。`,
              caution: `社交与友情方面近期留意边界感，${nick}，未定下来的计划先别全盘透底。`,
              balanced: `看清身边朋友谁真心、谁客套，重点看事发时的实际行动而非嘴上表态，${nick}。`
            },
            work: {
              favorable: `看你接下来的事业走势，${nick}，整体正在往明朗顺畅的方向打开。`,
              caution: `从你接下来的工作来看，${nick}，眼下先慢半拍把信息和细节核实清，别急着拍大事。`,
              balanced: `眼下事业正处在换挡期，${nick}，稳住重心、分清主次就能带出好结果。`
            },
            money: {
              favorable: `看你眼下的财运走向，${nick}，资金流和实际进账机会都在往好转。`,
              caution: `财务方面目前得盯紧细节，${nick}，看不透条件前先守好现金、别急着加注。`,
              balanced: `眼下财运需要稳妥配比，${nick}，先把收支守稳再考虑扩张。`
            },
            love: {
              favorable: `看这段感情当前的动向，${nick}，坦诚与温暖正在把距离自然拉近。`,
              caution: `感情眼下还有些没摊开的顾虑，${nick}，先别在心不稳的时候急着下结论。`,
              balanced: `感情上正处于慢慢磨合的阶段，${nick}，放柔步调比急于讨答案更有用。`
            },
            self: {
              favorable: `看你自身与家宅近况，${nick}，气场顺畅且能稳稳顾好重心。`,
              caution: `从你个人状态和身边关系来看，${nick}，先顾好心力边界再帮别人扛事。`,
              balanced: `眼下个人生活与情绪都在调整期，${nick}，先留点喘息空间反而走得更稳。`
            },
            general: {
              favorable: `从目前这组牌来看，${nick}，整体走势正在顺畅打开。`,
              caution: `从桌面这组牌来看，${nick}，眼下有明显需要停一拍、看清事实再行动的提醒。`,
              balanced: `从目前这组牌来看，${nick}，眼下需要稳住分寸、慢慢调整好节奏。`
            }
          };
      verdict = (explainMap[subDomain] || explainMap[topic] || explainMap.general)[explainTone];
      if (isBroadOpen) {
        verdict += isEn ? ' Tell me which area weighs most right now so we can zoom in.' : ' 告诉我眼下最牵挂工作、感情还是哪块，我们继续往深了看。';
      }
    }

    const cardStory = buildConnectedCardStory(refCards, topic, outcomeCard, outcomeTone, natalCard, nick, lang, turnSeed, recentTexts, subDomain, qProfile);
    const fallbackPrefix = isEn
      ? pickFreshVariant([`My honest advice right now, ${nick} — `, `One grounded step now, ${nick} — `], turnSeed, recentTexts)
      : pickFreshVariant([`眼下最实在的提醒，${nick}——`, `当下最稳的落脚点，${nick}——`], turnSeed, recentTexts);

    if (options?.isSameSpreadFollowUp || options?.isExpandFollowUp) {
      return assembleFollowUpReply(
        verdict,
        cardStory,
        actionAdvice,
        keyWarnCard,
        refCards,
        q,
        topic,
        subDomain,
        intent,
        options,
        lang,
        nick,
        { thai7N9BClause, quintClause, compassClause }
      );
    }

    return assembleBalancedReply(
      verdict,
      cardStory,
      actionAdvice,
      isAgeTiming ? { shortLead: '', deepSubtext: '' } : subtext,
      isAgeTiming ? { short: '', deep: '' } : psychMirror,
      fallbackPrefix,
      isAgeTiming ? false : isRepeat,
      lang,
      {
        thaiAstroCue: isAgeTiming ? '' : thaiAstroCue,
        thai7N9BClause,
        quintClause,
        compassClause,
        recentTexts,
        isAgeTiming
      }
    );
  }

  // Warm, direct, natural Thai tarot conversation (zero bullet dumps or duplicated meanings)
  let verdict = '';
  const pairTh = intent === 'decision' ? extractGenuineBinaryChoices(q, 'th') : null;

  if (isSelfRoast) {
    verdict = buildOfflineSelfRoastVerdict('th', nick, outcomeCard, refCards, state.user, turnSeed);
  } else if (pairTh) {
    const [optA, optB] = pairTh;
    const warnCount = refCards.filter((c) => scoreCardPolarity(c) === 'caution').length;

    if (spreadTone === 'favorable' && warnCount === 0 && outcomeTone !== 'caution') {
      verdict = `ระหว่าง "${optA}" กับ "${optB}" — เลือก "${optA}" ได้เลยนะ${nick} ไพ่เทน้ำหนักมาทางฝั่งนี้ชัดกว่า`;
    } else if (spreadTone === 'caution' || warnCount >= Math.ceil(refCards.length / 2)) {
      verdict = `ระหว่าง "${optA}" กับ "${optB}" — อย่าเพิ่งรีบไปทาง "${optA}" นะ${nick} เซฟตัวเองที่ "${optB}" ก่อนชัวร์กว่า`;
    } else {
      verdict = `ระหว่าง "${optA}" กับ "${optB}" ตอนนี้น้ำหนักยังสูสีกันอยู่${nick} เช็กเงื่อนไขของ "${optA}" ให้ชัวร์ก่อนค่อยขยับจาก "${optB}"`;
    }
  } else if (intent === 'decision') {
    verdict = (spreadTone === 'caution' || outcomeTone === 'caution')
      ? `ถ้าถามตอนนี้เลย สติมองว่ายังไม่ควรรีบลุยนะ${nick} ชะลอจังหวะไว้ก่อนจะปลอดภัยกว่า`
      : (spreadTone === 'favorable')
        ? `ลุยได้เลยนะ${nick} หน้าไพ่ชุดนี้เปิดทางให้มากกว่าความเสี่ยงแล้ว`
        : `ทำได้อยู่นะ${nick} แต่ต้องวางเงื่อนไขกันพลาดให้รัดกุมก่อนค่อยขยับ`;
  } else if (isContactReturnQ && (intent === 'outcome' || intent === 'other_person')) {
    verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
      ? `มีเกณฑ์ได้ทักทายหรือวนกลับมาคุยกันนะ${nick} ใจเขายังมีสายใยอยู่แต่รอจังหวะที่บรรยากาศนิ่งพอ`
      : (spreadTone === 'caution' || outcomeTone === 'caution')
        ? `ช่วงนี้โอกาสทักกลับมายังชะลออยู่นะ${nick} เขายังติดกำแพงหรือปมในใจ อย่าเพิ่งเร่งรุกตอนนี้`
        : `โอกาสติดต่อกลับมายังครึ่งๆ นะ${nick} อยู่ที่การเว้นระยะให้สบายใจโดยไม่กดดันให้อีกฝ่ายตั้งการ์ด`;
  } else if (intent === 'other_person') {
    const midWarn = refCards.find((c) => scoreCardPolarity(c) === 'caution');
    const isFamilyTopic = subDomain === 'family' || /ครอบครัว|ที่บ้าน|ทางบ้าน|พ่อแม่|แม่|พ่อ|ญาติ|พี่น้อง/.test(q);
    const isSocialTopic = !isFamilyTopic && subDomain === 'social';
    const isProTopic = !isFamilyTopic && !isSocialTopic && (topic === 'work' || topic === 'money' || /เจ้านาย|หัวหน้า|ลูกค้า|เพื่อนร่วมงาน|ทีม|หุ้นส่วน|บริษัท|ผู้ใหญ่/.test(q));
    if (isFamilyTopic) {
      verdict = (outcomeTone === 'caution' || spreadTone === 'caution')
        ? `มุมของคนในบ้านตอนนี้คือเป็นห่วงและกังวลแทน${nick}มากกว่าจะไม่พอใจนะ แค่สื่อสารให้ชัดขึ้น`
        : `ฝั่งครอบครัวเปิดรับและพร้อมสนับสนุนอยู่แล้วนะ${nick} แค่เล่าความตั้งใจให้เห็นภาพตรงกัน`;
    } else if (isSocialTopic) {
      verdict = (outcomeTone === 'caution' || spreadTone === 'caution')
        ? `พูดกันตามตรงนะ${nick} เพื่อนคนนี้ยังมีมุมกั๊กหรือแอบเปรียบเทียบอยู่บ้าง อย่าเพิ่งเปิดหมดหน้าตัก`
        : `ฝั่งเพื่อนคนนี้มีความจริงใจให้${nick}อยู่นะ ดูได้จากการกระทำที่ช่วยซัพพอร์ตจริงมากกว่าคำพูด`;
    } else if (isProTopic) {
      if (outcomeTone === 'caution' || spreadTone === 'caution') {
        verdict = `พูดกันตามตรงนะ${nick} ฝั่งนั้นยังมีจุดที่ติดใจหรือกังวลค้างอยู่ เลยยังไม่วางใจเต็มร้อย`;
      } else if (spreadTone === 'favorable' && outcomeTone === 'favorable') {
        verdict = midWarn
          ? `โดยรวมเขายอมรับผลงานของ${nick}อยู่นะ แค่ยังมีจุดที่อยากเห็นชัดขึ้นอีกนิดเลยยังไม่เทเต็มร้อย`
          : `เขามองในแง่ดีและเปิดรับทางฝั่ง${nick}ชัดเจน คุยเจรจากันตรงๆ ได้เลย`;
      } else {
        verdict = `ตอนนี้เขายังรอดูผลงานและประเมินเงื่อนไขอยู่นะ${nick} ไม่ได้ปฏิเสธแต่ก็ยังไม่เทคะแนนให้เต็มตัว`;
      }
    } else if (outcomeTone === 'caution' || spreadTone === 'caution') {
      verdict = `พูดกันตามตรงนะ${nick} ตอนนี้เขายังมีกำแพงและความกังวลซ่อนอยู่ในใจ ยังไม่พร้อมเปิดเต็มร้อย`;
    } else if (spreadTone === 'favorable' && outcomeTone === 'favorable') {
      verdict = midWarn
        ? `เขามีใจและรู้สึกดีกับ${nick}จริง แค่ยังมีเรื่องกังวลติดใจอยู่หน่อยเลยดูไม่สุดในบางจังหวะ`
        : `เขาจริงใจและรู้สึกดีกับ${nick}ชัดเจน เปิดใจอยากพัฒนาความสัมพันธ์ตรงๆ เลย`;
    } else {
      verdict = `ตอนนี้เขายังรอดูท่าทีและชั่งใจอยู่${nick} ไม่ได้ตัดใจแต่ก็ยังไม่พุ่งเข้ามาเต็มตัว`;
    }
  } else if (intent === 'outcome') {
    if (subDomain === 'study') {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? `เรื่องเรียนหรือการสอบรอบนี้มีเกณฑ์ผ่านตามเป้าสูงเลยนะ${nick} แนวโน้มเข้าทางความตั้งใจที่เตรียมมา`
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? `ถ้าทวนแบบเดิมยังเสี่ยงสะดุดจุดพลาดนะ${nick} รีบอุดเนื้อหาที่ยังไม่แม่นก่อนสอบ`
          : `โอกาสสอบผ่านยังกึ่งๆ 50/50 นะ${nick} อยู่ที่การเก็บรายละเอียดและทำโจทย์สม่ำเสมอ`;
    } else if (subDomain === 'family') {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? `เรื่องในบ้านมีเกณฑ์ลงตัวและคุยกันเข้าใจง่ายขึ้นเลยนะ${nick}`
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? `เรื่องในครอบครัวตอนนี้ยังติดความกังวลกันอยู่บ้างนะ${nick} ค่อยๆ คุยให้เห็นเจตนาตรงกันก่อน`
          : `เรื่องในบ้านยังพอตกลงกันได้นะ${nick} อยู่ที่จังหวะรับฟังกันด้วยความใจเย็น`;
    } else if (subDomain === 'health') {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? `แนวโน้มการฟื้นตัวดีขึ้นนะ${nick} มีเกณฑ์ค่อยๆ ทุเลาและกลับมาแข็งแรงขึ้นหากดูแลต่อเนื่องควบคู่การรักษา`
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? `อาการยังต้องเฝ้าดูใกล้ชิดนะ${nick} รีบปรึกษาหมอหรือสัตวแพทย์เช็กให้ชัวร์ก่อน อย่าปล่อยทิ้งไว้`
          : `อาการจะค่อยๆ ทรงตัวและดีขึ้นทีละนิดนะ${nick} สำคัญสุดคือการพักฟื้นและดูแลตามอาการสม่ำเสมอ`;
    } else if (subDomain === 'travel') {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? `ทริปหรือเกณฑ์เดินทางรอบนี้มีโอกาสได้ไปสูงเลยนะ${nick} จังหวะเปิดทางให้เคลื่อนตัวได้คล่อง`
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? `เกณฑ์เดินทางตอนนี้ยังมีจุดติดขัดเรื่องงบ เวลา หรือเอกสารอยู่นะ${nick} ต้องเคลียร์จุดนี้ก่อนค่อยจอง`
          : `โอกาสเดินทางยังก้ำกึ่ง 50/50 นะ${nick} ขึ้นกับการจัดตารางและงบสำรองให้ลงตัวจริง`;
    } else {
      verdict = (spreadTone === 'favorable' && outcomeTone !== 'caution')
        ? `มีโอกาสสำเร็จสูงเลยนะ${nick} จังหวะเปิดรับความตั้งใจของ${nick}อยู่แล้ว`
        : (spreadTone === 'caution' || outcomeTone === 'caution')
          ? `ถ้าใช้วิธีเดิมมีเกณฑ์สะดุดสูงนะ${nick} ต้องแก้จุดที่ไพ่เตือนก่อนถึงจะผ่าน`
          : `โอกาสยังออก 50/50 นะ${nick} อยู่ที่ความสม่ำเสมอและการคุมจังหวะของ${nick}เอง`;
    }
  } else if (intent === 'timing') {
    if (isAgeTiming && upcomingThaksa?.shortOfflineClause) {
      verdict = `จังหวะหลักของ${nick}คือ${upcomingThaksa.shortOfflineClause} โดยหน้าไพ่ตอนนี้เสริมสัญญาณ ${estimateTimingFromCard(outcomeCard, 'th')}`;
    } else {
      verdict = `เรื่องจังหวะเวลาที่${nick}ถาม: ${estimateTimingFromCard(outcomeCard, 'th')}`;
    }
  } else if (intent === 'why') {
    verdict = pickFreshVariant([
      `ถ้าถามว่าเรื่องนี้ติดอยู่ตรงไหน ปมสำคัญสะท้อนชัดผ่านไพ่ชุดนี้เลยนะ${nick}`,
      `ต้นตอที่ทำให้เรื่องนี้ค้างคา โผล่ชัดอยู่ในหน้าไพ่รอบนี้เลยนะ${nick}`,
      `จุดที่สะดุดจริงไม่ได้อยู่ที่โชค แต่อยู่ตรงรายละเอียดในไพ่ชุดนี้แหละ${nick}`
    ], turnSeed, recentTexts);
  } else if (intent === 'action') {
    if (subDomain === 'family') {
      verdict = `เรื่องคุยกับที่บ้านรอบนี้ ค่อยๆ เปิดใจแบบรับฟังความห่วงใยก่อนนะ${nick} แล้วค่อยวางแผนให้เห็นเป็นรูปธรรม`;
    } else {
      verdict = pickFreshVariant([
        `ถ้าถามว่าควรขยับยังไงต่อดี ลองดูมุมจากหน้าไพ่ที่เปิดมาตรงนี้เลยนะ${nick}`,
        `แนวทางรับมือที่คุมความเสี่ยงได้จริงตอนนี้ เปิดชัดผ่านไพ่ชุดนี้แล้วนะ${nick}`,
        `วิธีเดินต่อให้ไม่เสียเปรียบในจังหวะนี้ ไพ่ชี้หมุดไว้ตรงๆ เลย${nick}`
      ], turnSeed, recentTexts);
    }
  } else {
    const explainTone = (spreadTone === 'favorable' && outcomeTone !== 'caution')
      ? 'favorable'
      : (spreadTone === 'caution' || outcomeTone === 'caution') ? 'caution' : 'balanced';
    const explainTh = {
      study: {
        favorable: `เรื่องเรียนหรือการสอบช่วงนี้หัวแล่นและจับจุดได้ตรงทางเลยนะ${nick}`,
        caution: `เรื่องเรียนและสอบช่วงนี้ยังประมาทจุดอ่อนไม่ได้นะ${nick} ทวนเนื้อหาที่ยังไม่แม่นก่อนเลย`,
        balanced: `เรื่องเรียนช่วงนี้เน้นความสม่ำเสมอทีละนิดจะเห็นผลชัดกว่าโหมอัดทีเดียวนะ${nick}`
      },
      health: {
        favorable: `ด้านร่างกายและพลังงานช่วงนี้เริ่มฟื้นตัวดีขึ้นนะ${nick} แค่รักษาเวลาพักผ่อนให้สม่ำเสมอ`,
        caution: `เรื่องสุขภาพเตือนชัดว่าอย่านอนดึกหรือฝืนร่างกายเกินไปนะ${nick} ถ้ามีอาการเรื้อรังควรพบหมอตรวจจริงควบคู่ไปด้วย`,
        balanced: `ด้านสุขภาพช่วงนี้โฟกัสที่การพักผ่อนและจังหวะชีวิตให้สมดุลก่อนเป็นหลักนะ${nick}`
      },
      family: {
        favorable: `บรรยากาศในครอบครัวช่วงนี้อบอุ่นและคุยเข้าใจกันง่ายขึ้นนะ${nick}`,
        caution: `เรื่องในครอบครัวช่วงนี้มีความห่วงใยปนความกังวลซ่อนอยู่นะ${nick} ฟังกันให้จบแต่อย่าเก็บทุกอย่างมาแบกคนเดียว`,
        balanced: `ด้านครอบครัวช่วงนี้ค่อยๆ คุยด้วยความใจเย็นและเว้นระยะพอดีจะสบายใจทั้งสองฝ่ายนะ${nick}`
      },
      property: {
        favorable: `เรื่องบ้าน ที่อยู่อาศัย หรือรถช่วงนี้มีเกณฑ์เจอตัวเลือกที่ลงตัวเลยนะ${nick}`,
        caution: `เรื่องซื้อเช่าบ้าน รถ หรือการย้ายที่อยู่รอบนี้ต้องเช็กสัญญาและค่าใช้จ่ายแฝงให้ละเอียดก่อนเซ็นนะ${nick}`,
        balanced: `เรื่องบ้านหรือรถตอนนี้ค่อยๆ เทียบทำเลและงบให้ลงตัวก่อนตัดสินใจจริงนะ${nick}`
      },
      lucky: {
        favorable: `สำหรับ${nick} — ${getThaksaColorGuidance(state.user?.dayName, 'th') || 'จังหวะสีมงคลและแรงเสริมช่วงนี้เข้าข้างอยู่นะ'}`,
        caution: `สำหรับ${nick} — ${getThaksaColorGuidance(state.user?.dayName, 'th') || 'ช่วงนี้เน้นโทนเรียบนิ่งและเลี่ยงสีขัดดวงนะ'}`,
        balanced: `สำหรับ${nick} — ${getThaksaColorGuidance(state.user?.dayName, 'th') || 'เลือกโทนสีที่เสริมพลังนิ่งและสติเป็นหลักได้เลย'}`
      },
      travel: {
        favorable: `เรื่องเดินทางหรือต่างประเทศรอบนี้เปิดทางดีนะ${nick} แค่เตรียมเอกสารและกำหนดการให้พร้อมล่วงหน้า`,
        caution: `ทริปหรือการเดินทางช่วงนี้ต้องเช็กเอกสาร เวลา และงบสำรองให้ชัวร์ก่อนขยับนะ${nick}`,
        balanced: `เรื่องเดินทางช่วงนี้ไปได้นะ${nick} แค่วางแผนสำรองเผื่อเหตุเปลี่ยนกะทันหันไว้ด้วย`
      },
      legal: {
        favorable: `เรื่องคดีความ เอกสาร หรือข้อตกลงมีแนวโน้มคลี่คลายไปทางเป็นธรรมกับ${nick}นะ เมื่อหลักฐานครบชัด`,
        caution: `เรื่องคดีความหรือเอกสารสัญญาช่วงนี้ห้ามไว้ใจคำพูดปากเปล่าเด็ดขาดนะ${nick} เก็บหลักฐานเป็นลายลักษณ์อักษรไว้ทุกจุด`,
        balanced: `เรื่องเอกสารหรือข้อพิพาทช่วงนี้วัดกันที่ความนิ่งและหลักฐานจริงนะ${nick} ค่อยๆ ไล่ตรวจทีละข้อให้รัดกุม`
      },
      social: {
        favorable: `เรื่องเพื่อนและคนรอบข้างช่วงนี้ยังมีมิตรที่หวังดีคอยซัพพอร์ต${nick}จริงอยู่นะ`,
        caution: `เรื่องเพื่อนหรือคนรอบข้างช่วงนี้ให้รักษาระยะและอย่าเพิ่งเล่าแผนลับให้ทุกคนฟังนะ${nick}`,
        balanced: `เรื่องมิตรภาพช่วงนี้ดูที่การกระทำเวลาคับขันจะชัดกว่าคำพูดนะ${nick}`
      },
      work: {
        favorable: `เรื่องงานต่อจากนี้ทิศทางเปิดให้เดินหน้าได้ชัดขึ้นเลยนะ${nick}`,
        caution: `ถ้าดูเรื่องงานต่อจากนี้เลยนะ${nick} ยังมีจุดต้องระวังและเช็กข้อมูลให้ชัวร์ก่อนตัดสินใจใหญ่`,
        balanced: `เรื่องงานช่วงนี้กำลังปรับจังหวะนะ${nick} ต้องค่อยๆ ประคองและจัดลำดับความสำคัญให้ดี`
      },
      money: {
        favorable: `เรื่องเงินช่วงนี้ทิศทางคล่องตัวและเห็นโอกาสชัดขึ้นนะ${nick}`,
        caution: `เรื่องเงินช่วงนี้ต้องคุมกระเป๋าและเช็กตัวเลขให้ชัวร์นะ${nick} อย่าเพิ่งทุ่มก้อนใหญ่แบบรีบร้อน`,
        balanced: `เรื่องเงินช่วงนี้พอหมุนประคองได้นะ${nick} แค่วางกรอบรับจ่ายให้ชัดอย่าปล่อยไหลตามใจ`
      },
      love: {
        favorable: `เรื่องความสัมพันธ์ช่วงนี้เปิดรับและคุยกันเข้าใจง่ายขึ้นเลยนะ${nick}`,
        caution: `เรื่องความสัมพันธ์ตอนนี้ยังมีปมไม่ชัดหรือความกังวลซ่อนอยู่นะ${nick} อย่าเพิ่งด่วนตัดสินตอนใจไม่นิ่ง`,
        balanced: `เรื่องความสัมพันธ์ช่วงนี้ต้องค่อยๆ ปรับจูนกันไปทีละนิดนะ${nick} อย่ารีบเร่งคำตอบเกินจังหวะ`
      },
      self: {
        favorable: `ด้านชีวิตส่วนตัวและคนใกล้ชิดช่วงนี้จังหวะนิ่งและมีแรงหนุนดีนะ${nick}`,
        caution: `เรื่องส่วนตัวและคนใกล้ตัวตอนนี้เตือนให้ถนอมใจตัวเองก่อนนะ${nick} อย่าแบกทุกความคาดหวังไว้คนเดียว`,
        balanced: `ด้านชีวิตส่วนตัวและคนรอบข้างช่วงนี้ค่อยๆ จัดสมดุลใหม่จะเบาสบายขึ้นเยอะเลย${nick}`
      },
      general: {
        favorable: pickFreshVariant([
          `บอกตรงๆ จากไพ่ชุดนี้เลยนะ${nick} จังหวะเปิดทางให้ลงมือจริงแล้ว ไม่ต้องมัวรอ`,
          `หน้าไพ่ส่งสัญญาณเปิดชัดให้${nick}ลุยต่อได้เลย ถ้าทำจริงตอนนี้เห็นผลไว`
        ], turnSeed, recentTexts),
        caution: pickFreshVariant([
          `ทักกันตรงๆ นะ${nick} หน้าไพ่เตือนให้เบรกและเช็กจุดเสี่ยงก่อนฝืนไปต่อ`,
          `บอกตรงๆ แบบเพื่อนเลย${nick} รอบนี้ต้องหยุดเช็กจุดพลาดก่อนรีบตัดสินใจ`
        ], turnSeed, recentTexts),
        balanced: pickFreshVariant([
          `ตรงหน้านี้กำลังเปลี่ยนจังหวะนะ${nick} อย่าเพิ่งเร่งเกินพอดี เอาทีละขั้นที่ชัวร์`,
          `ไพ่ชี้ว่าเรื่องนี้กำลังปรับสมดุลนะ${nick} คุมสติแล้วเลือกเดินเฉพาะจุดที่คุ้ม`
        ], turnSeed, recentTexts)
      }
    };
    verdict = isSelfRoast
      ? buildOfflineSelfRoastVerdict('th', nick, outcomeCard, refCards, state.user, turnSeed)
      : (explainTh[subDomain] || explainTh[topic] || explainTh.general)[explainTone];
    if (isBroadOpen) {
      verdict += ` บอกเพิ่มได้นะว่าโฟกัสงาน เงิน หรือรัก`;
    }
  }

  const cardStory = buildConnectedCardStory(refCards, topic, outcomeCard, outcomeTone, natalCard, nick, 'th', turnSeed, recentTexts, subDomain, qProfile);
  const adviceText = actionAdvice || 'ตั้งหลักดูข้อมูลจริงตรงหน้าแล้วลงมือทีละขั้น';
  const fallbackPrefix = pickFreshVariant([
    `จังหวะนี้สติฝากไว้ตรงๆ นะ${nick} — `,
    `จุดลงมือที่ทำได้วันนี้เลยนะ${nick} — `,
    `โฟกัสสำคัญที่ไพ่ย้ำตอนนี้คือ — `,
    `ถ้าจะแก้เกมรอบนี้ให้คมขึ้นนะ${nick} — `,
    `ก้าวถัดไปที่${nick}คุมเองได้ทันที — `
  ], turnSeed, recentTexts);

  if (options?.isSameSpreadFollowUp || options?.isExpandFollowUp) {
    return assembleFollowUpReply(
      verdict,
      cardStory,
      adviceText,
      keyWarnCard,
      refCards,
      q,
      topic,
      subDomain,
      intent,
      options,
      'th',
      nick,
      { thai7N9BClause, quintClause, compassClause }
    );
  }

  return assembleBalancedReply(
    verdict,
    cardStory,
    adviceText,
    isAgeTiming ? { shortLead: '', deepSubtext: '' } : subtext,
    isAgeTiming ? { short: '', deep: '' } : psychMirror,
    fallbackPrefix,
    isAgeTiming ? false : isRepeat,
    'th',
    {
      thaiAstroCue: isAgeTiming ? '' : thaiAstroCue,
      thai7N9BClause,
      quintClause,
      compassClause,
      recentTexts,
      isAgeTiming
    }
  );
}

export function buildDeckCarryoverSummary(state, lang = state?.lang || 'th') {
  const target = normalizeLang(lang);
  const hist = Array.isArray(state?.chatHistory) ? state.chatHistory : [];
  const scoped = typeof state?.deckResetAtIndex === 'number' ? hist.slice(state.deckResetAtIndex) : hist;
  const realQs = scoped
    .filter((h) => h && (h.role === 'user' || (!h.role && !['สติ', 'Sati', '思谛'].includes(h.speaker))) && !h.isDrawAction && !h.isExpandAction)
    .map((h) => String(h.text || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const uniqueQs = [...new Set(realQs)].slice(-3);
  const tailCards = (Array.isArray(state?.activeSpread) && state.activeSpread.length > 0 ? state.activeSpread : [])
    .slice(0, 3)
    .map((c) => getLocalizedCardShortName(c, target));
  const deckNo = Number(state?.deckNumber) || 1;
  if (target === 'en') {
    const qPart = uniqueQs.length ? `Topics explored: ${uniqueQs.join(' | ')}` : 'Completed natal + initial cycle';
    const raw = `Deck #${deckNo} summary — ${qPart}${tailCards.length ? ` (last cards: ${tailCards.join(', ')})` : ''}`;
    return raw.length > 220 ? trimToCompleteClause(raw, 220) : raw;
  }
  if (target === 'zh') {
    const qPart = uniqueQs.length ? `上一副探讨过：${uniqueQs.join(' | ')}` : '已完成上一副牌本轮推演';
    const raw = `第 ${deckNo} 副牌总结——${qPart}${tailCards.length ? `（收尾牌：${tailCards.join('、')}）` : ''}`;
    return raw.length > 220 ? trimToCompleteClause(raw, 220) : raw;
  }
  const qPart = uniqueQs.length ? `เรื่องที่คุยในสำรับ ${deckNo}: ${uniqueQs.join(' | ')}` : `จบสำรับที่ ${deckNo}`;
  const raw = `${qPart}${tailCards.length ? ` (ไพ่ท้ายสำรับ: ${tailCards.join(', ')})` : ''}`;
  return raw.length > 220 ? trimToCompleteClause(raw, 220) : raw;
}

const DOMAIN_SHORT_I18N = {
  work: { th: 'งาน', en: 'Work', zh: '事业' },
  money: { th: 'เงิน', en: 'Money', zh: '财运' },
  love: { th: 'รัก', en: 'Love', zh: '感情' },
  self: { th: 'ชีวิต/ตัวเอง', en: 'Self', zh: '个人' },
  study: { th: 'เรียน/สอบ', en: 'Study', zh: '学业' },
  health: { th: 'สุขภาพ', en: 'Health', zh: '健康' },
  family: { th: 'ครอบครัว', en: 'Family', zh: '家庭' },
  property: { th: 'บ้าน/รถ', en: 'Property', zh: '置业' },
  general: { th: 'ภาพรวม', en: 'General', zh: '综合' }
};

/**
 * Digest the latest 2-3 archived sessions into a compact cross-session continuity note (<= 240 chars).
 */
export function buildCrossSessionMemorySummary(sessionArchives = [], lang = 'th') {
  if (!Array.isArray(sessionArchives) || sessionArchives.length === 0) return '';
  const target = normalizeLang(lang);
  const hasTs = sessionArchives.some((s) => Number.isFinite(Date.parse(s?.endedAt)));
  const ordered = hasTs
    ? [...sessionArchives].sort((a, b) => (Date.parse(b?.endedAt || '') || 0) - (Date.parse(a?.endedAt || '') || 0))
    : [...sessionArchives];
  const recent = ordered.slice(0, 3);
  const nonReadingPattern = /(เราชื่อสติ\s+เดี๋ยวรอบแรกนี้หยิบไพ่มา\s*10|ล้างไพ่ใหม่พร้อมแล้ว|ตอนนี้หยิบได้\s+\d+|คลิกไพ่ที่อยากถาม|Now pick 3 cards|Pick 10 cards first|请先抽取|已选\s*\d+\s*张)/i;

  const items = [];
  for (const sess of recent) {
    if (!sess || typeof sess !== 'object') continue;
    const hist = Array.isArray(sess.chatHistory) ? sess.chatHistory : [];
    const userMsgs = hist
      .filter((h) => h && (h.role === 'user' || (!h.role && !['สติ', 'Sati', '思谛'].includes(h.speaker))) && !h.isDrawAction && !h.isExpandAction)
      .map((h) => String(h.text || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const satiMsgs = hist.filter(
      (h) => h && (h.role === 'sati' || ['สติ', 'Sati', '思谛'].includes(h.speaker)) && !h.meta?.isGreeting && !nonReadingPattern.test(String(h.text || ''))
    );

    const lastQ = userMsgs[userMsgs.length - 1] || '';
    const lastSati = satiMsgs[satiMsgs.length - 1] || null;
    const { topic, subDomain } = lastQ ? detectTopicAndIntent(lastQ, '') : { topic: 'general', subDomain: 'general' };
    const domainKey = DOMAIN_SHORT_I18N[subDomain] ? subDomain : (DOMAIN_SHORT_I18N[topic] ? topic : 'general');
    const domainLabel = DOMAIN_SHORT_I18N[domainKey][target];

    let headCard = null;
    const satiWithCards = [...satiMsgs].reverse().find((m) => Array.isArray(m?.meta?.cards) && m.meta.cards.length > 0);
    if (satiWithCards) {
      const hydrated = hydrateDeckCards(satiWithCards.meta.cards);
      headCard = hydrated[hydrated.length - 1] || null;
    } else if (lastSati?.text) {
      const extracted = extractCardsInOrder(lastSati.text);
      headCard = extracted[extracted.length - 1] || null;
    } else if (Array.isArray(sess.natalCards) && sess.natalCards.length > 0) {
      const natal = hydrateDeckCards(sess.natalCards);
      headCard = natal[natal.length - 1] || natal[0] || null;
    }

    const cardShort = headCard
      ? `${getLocalizedCardShortName(headCard, target)}${headCard.reversed ? formatCardOrientationBadge(headCard, target) : ''}`
      : '';
    const qSnippet = lastQ ? `${lastQ.slice(0, 22)}${lastQ.length > 22 ? '...' : ''}` : '';
    const rawTakeaway = String(lastSati?.text || '').replace(/\s+/g, ' ').trim();
    const takeawaySnippet = rawTakeaway ? `${rawTakeaway.slice(0, 26)}${rawTakeaway.length > 26 ? '...' : ''}` : '';

    if (!qSnippet && !cardShort && !takeawaySnippet) continue;

    if (target === 'en') {
      const detail = [qSnippet && `"${qSnippet}"`, cardShort || takeawaySnippet].filter(Boolean).join(' -> ');
      items.push(`${domainLabel}: ${detail}`);
    } else if (target === 'zh') {
      const detail = [qSnippet, cardShort || takeawaySnippet].filter(Boolean).join('→');
      items.push(`${domainLabel}（${detail}）`);
    } else {
      const detail = [qSnippet && `"${qSnippet}"`, cardShort || takeawaySnippet].filter(Boolean).join(' -> ');
      items.push(`${domainLabel}(${detail})`);
    }
  }

  if (items.length === 0) return '';
  const prefix = target === 'en' ? 'Past sessions: ' : target === 'zh' ? '近期记录：' : 'รอบก่อนหน้า: ';
  const sep = target === 'zh' ? '；' : ' ; ';
  let out = prefix;
  for (let i = 0; i < items.length; i += 1) {
    const candidate = i === 0 ? `${prefix}${items[i]}` : `${out}${sep}${items[i]}`;
    if (candidate.length <= 240) {
      out = candidate;
    } else if (i === 0) {
      return trimToCompleteClause(candidate, 240);
    } else {
      break;
    }
  }
  return out;
}

async function consumeSatiSseStream(res, onChunk) {
  if (!res?.ok || !res.body || typeof res.body.getReader !== 'function') {
    return null;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulatedText = '';
  let currentModel = '';
  let finalReply = null;
  let sawFallback = false;

  const processFrame = (rawFrame) => {
    const normalized = rawFrame.replace(/\r\n/g, '\n');
    if (!normalized.trim()) return;
    let eventName = 'message';
    const dataLines = [];
    for (const line of normalized.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    let payload = null;
    try {
      payload = JSON.parse(dataLines.join('\n'));
    } catch {
      return;
    }
    if (eventName === 'meta') {
      if (payload?.model) currentModel = String(payload.model);
    } else if (eventName === 'chunk') {
      if (typeof payload?.text === 'string' && payload.text.length > 0) {
        accumulatedText += payload.text;
        onChunk(accumulatedText, { model: payload?.model || currentModel });
      }
    } else if (eventName === 'done') {
      if (payload && !payload.fallback && typeof payload.reply === 'string' && payload.reply.trim()) {
        finalReply = {
          reply: payload.reply,
          model: payload.model || currentModel || ''
        };
      } else {
        sawFallback = true;
      }
    } else if (eventName === 'fallback') {
      sawFallback = true;
    }
  };

  const findFrameBoundary = (str) => {
    const lfIdx = str.indexOf('\n\n');
    const crlfIdx = str.indexOf('\r\n\r\n');
    if (lfIdx === -1 && crlfIdx === -1) return null;
    if (lfIdx !== -1 && (crlfIdx === -1 || lfIdx <= crlfIdx)) {
      return { index: lfIdx, len: 2 };
    }
    return { index: crlfIdx, len: 4 };
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep;
      while ((sep = findFrameBoundary(buffer)) !== null) {
        const frame = buffer.slice(0, sep.index);
        buffer = buffer.slice(sep.index + sep.len);
        processFrame(frame);
        if (sawFallback || finalReply) break;
      }
      if (sawFallback || finalReply) break;
    }
    if (!sawFallback && !finalReply) {
      buffer += decoder.decode();
      let sep;
      while ((sep = findFrameBoundary(buffer)) !== null) {
        const frame = buffer.slice(0, sep.index);
        buffer = buffer.slice(sep.index + sep.len);
        processFrame(frame);
      }
      if (!sawFallback && !finalReply && buffer.trim()) {
        processFrame(buffer);
      }
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore cancel errors
    }
  }

  if (!sawFallback && finalReply) return finalReply;
  const cleanPartial = accumulatedText.trim();
  if (!sawFallback && cleanPartial.length >= 120) {
    return { partialReply: cleanPartial, model: currentModel || '' };
  }
  return null;
}

/**
 * Call Gemini Proxy (`/api/sati/read/stream` or `/api/sati/read`) with automatic localized Offline Fallback
 */
export async function requestSatiReading(state, question, rawCards, isNatal10 = false, extra = {}) {
  const lang = normalizeLang(state.lang);
  const cards = hydrateDeckCards(rawCards);
  const natalCards = hydrateDeckCards(state.natalCards);
  const qText = isNatal10
    ? 'เปิดไพ่พื้นดวง 10 ใบแรกเชื่อมกับชื่อจริง นามสกุล ชื่อเล่น และวันเดือนปีเกิด'
    : question;
  const questionProfile = isNatal10
    ? { topic: 'self', subDomain: 'self', intent: 'explain', isBroadOpen: false }
    : detectTopicAndIntent(qText, state.lastTopic);
  const hist = Array.isArray(state.chatHistory) ? state.chatHistory : [];
  const scopedHist = typeof state.deckResetAtIndex === 'number' ? hist.slice(state.deckResetAtIndex) : hist;
  const calibFeedback = Array.isArray(extra?.calibrationFeedback)
    ? extra.calibrationFeedback
    : (Array.isArray(state?.calibrationFeedback) ? state.calibrationFeedback : []);
  const userFacts = extractUserContextFacts(hist, state.userContextFacts, calibFeedback);
  state.userContextFacts = userFacts;
  const todayBkkIso = getBangkokCalendarParts(extra?.referenceDate ?? new Date()).isoDate;
  if (
    state?.user
    && (state.user.day || state.user.birthDay || state.user.birthdate || state.user.birthDate)
    && (
      !state.user.annualThaksa
      || state.user.annualThaksa.referenceDateISO !== todayBkkIso
      || state.user.siderealTransits?.referenceDateISO !== todayBkkIso
      || typeof state.user.age !== 'number'
      || state.user.age !== state.user.annualThaksa?.ageCompleted
    )
  ) {
    computeNatalProfile(state.user, todayBkkIso);
  }
  const isFuture10 = Boolean(extra?.isFuture10) && !isNatal10 && cards.length === 10;
  const fallbackReply = isNatal10
    ? buildNatal10Reading(state, cards)
    : synthesizeDeepReply(state, question, cards, {
        isFuture10,
        isExpandFollowUp: Boolean(extra?.isExpandFollowUp),
        isSameSpreadFollowUp: Boolean(extra?.isSameSpreadFollowUp),
        sameSpreadFollowUpDepth: Number(extra?.sameSpreadFollowUpDepth) || 0,
        referenceDate: todayBkkIso
      });

  const spreadPatterns = analyzeSpreadPatterns(cards, lang);
  const pastSessionMemory = buildCrossSessionMemorySummary(state?.sessionArchives || [], lang);
  const qProfileWithRaw = { ...questionProfile, rawQuestion: qText };
  const astroIntersection = computeAstroCardIntersection(state?.user, cards, lang, {
    questionProfile: qProfileWithRaw,
    isNatal10: Boolean(isNatal10 || isFuture10),
    referenceDate: todayBkkIso
  });
  const recentWindow = scopedHist.slice(-14);
  const digestSource = typeof state.deckResetAtIndex === 'number' && state.deckResetAtIndex > 0 ? scopedHist : hist;
  const earlierContextDigest = buildEarlierContextDigest(digestSource, 14);
  state.earlierContextDigest = earlierContextDigest;

  const hasExplicitPreset3 = Boolean(extra?.spread3Preset || state?.activeSpreadPreset);
  const resolvedPreset3 = !isNatal10 && !isFuture10 && cards.length === 3
    ? (extra?.spread3Preset || state?.activeSpreadPreset || inferDynamicSpread3Lens(qText, 'past_present_future'))
    : null;
  const spread3Info = resolvedPreset3
    ? getSpread3PresetInfo(resolvedPreset3, lang)
    : null;
  const positions10 = isFuture10 ? getLocalizedFuture10Positions(lang) : getLocalizedCelticPositions(lang);
  const spreadPositions = Array.isArray(extra?.spreadPositions) && extra.spreadPositions.length === cards.length
    ? extra.spreadPositions
    : (isFuture10 ? positions10 : (spread3Info && (hasExplicitPreset3 || resolvedPreset3 !== 'past_present_future') ? spread3Info.positions : null));
  const causalDynamics = analyzeSpreadCausalDynamics(cards, {
    lang,
    questionProfile: qProfileWithRaw,
    spreadPositions
  })?.promptSummary || '';

  const requestBody = {
    lang,
    userProfile: state.user,
    annualThaksa: state.user?.annualThaksa || null,
    natalCards,
    activeSpread: cards,
    cards,
    remainingCount: Array.isArray(state?.remainingDeck) ? state.remainingDeck.length : 0,
    elementalDignity: computeElementalDignityInsight(cards, lang, { isNatal10: Boolean(isNatal10 || isFuture10) }),
    astroIntersection: astroIntersection?.summary || '',
    domainThaksa: astroIntersection?.domainThaksa?.compactPromptBlock || '',
    causalDynamics,
    spreadPatterns,
    pastSessionMemory,
    isNatal10,
    isFuture10,
    celticPositions: positions10,
    ...(spreadPositions ? { spreadPositions } : {}),
    ...(spread3Info ? { spreadPresetTitle: spread3Info.title } : {}),
    deckNumber: Number(state.deckNumber) || 1,
    deckCarryoverSummary: state.deckCarryoverSummary || '',
    questionProfile,
    userFacts,
    calibrationFeedback: calibFeedback.slice(-10),
    earlierContextDigest,
    topicSwitchedFrom: extra?.topicSwitchedFrom || '',
    isExpandFollowUp: Boolean(extra?.isExpandFollowUp),
    isSameSpreadFollowUp: Boolean(extra?.isSameSpreadFollowUp),
    sameSpreadFollowUpDepth: Number(extra?.sameSpreadFollowUpDepth) || 0,
    ...(extra?.readingTier ? { readingTier: extra.readingTier } : {}),
    question: qText,
    recentHistory: recentWindow
  };

  const fetchInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
    ...(extra?.signal ? { signal: extra.signal } : {})
  };

  let partialStreamReply = '';
  let partialStreamModel = '';
  if (typeof extra?.onChunk === 'function' && typeof ReadableStream !== 'undefined') {
    try {
      const streamRes = await fetch('/api/sati/read/stream', fetchInit);
      const streamed = await consumeSatiSseStream(streamRes, extra.onChunk);
      if (streamed?.reply) {
        state.lastReadingOffline = false;
        state.lastReadingModel = streamed.model || '';
        return streamed.reply;
      }
      if (streamed?.partialReply) {
        partialStreamReply = streamed.partialReply;
        partialStreamModel = streamed.model || '';
      }
    } catch {
      // Network/stream failure falls back seamlessly to /api/sati/read -> partial -> offline
    }
  }

  try {
    const res = await fetch('/api/sati/read', fetchInit);
    if (!res.ok) {
      if (partialStreamReply) {
        state.lastReadingOffline = false;
        state.lastReadingModel = partialStreamModel;
        return sanitizeOfflineReply(trimToCompleteClause(partialStreamReply, 900), lang);
      }
      state.lastReadingOffline = true;
      state.lastReadingModel = 'offline-thaksa';
      return fallbackReply;
    }
    const data = await res.json();
    if (data && !data.fallback && data.reply) {
      state.lastReadingOffline = false;
      state.lastReadingModel = data.model || '';
      return data.reply;
    }
  } catch {
    // Offline or local static preview -> preserve substantial partial stream if available before local fallback
  }
  if (partialStreamReply) {
    state.lastReadingOffline = false;
    state.lastReadingModel = partialStreamModel;
    return sanitizeOfflineReply(trimToCompleteClause(partialStreamReply, 900), lang);
  }
  state.lastReadingOffline = true;
  state.lastReadingModel = 'offline-thaksa';
  return fallbackReply;
}

const BREAKDOWN_COPY = {
  polarity: {
    favorable: { th: 'หนุนทางเปิด', en: 'Supportive', zh: '顺势助力' },
    balanced: { th: 'กลาง · คุมจังหวะ', en: 'Balanced · Steady', zh: '中性 · 稳节奏' },
    caution: { th: 'เตือนให้ระวัง', en: 'Caution Signal', zh: '警示提醒' }
  },
  suitHint: {
    Major: { th: 'ไพ่ใหญ่ (จุดเปลี่ยนสำคัญที่มีน้ำหนักระยะยาว)', en: 'Major Arcana (lasting turning point)', zh: '大阿卡纳（影响深远的关键转折）' },
    Wands: { th: 'ธาตุไฟ · ไม้เท้า (แรงผลัก การลงมือ และจังหวะลุย)', en: 'Wands · Fire (drive, momentum, and action)', zh: '权杖 · 火元素（行动力与推进力）' },
    Cups: { th: 'ธาตุน้ำ · ถ้วย (ความรู้สึก จิตใจ และคนเกี่ยวข้อง)', en: 'Cups · Water (feelings and human dynamics)', zh: '圣杯 · 水元素（情感体验与人际互动）' },
    Swords: { th: 'ธาตุลม · ดาบ (ความคิด การตัดสินใจ และความจริงตรงหน้า)', en: 'Swords · Air (analysis, choices, and plain truth)', zh: '宝剑 · 风元素（思维判断与沟通事实）' },
    Pentacles: { th: 'ธาตุดิน · เหรียญ (ตัวเลข เงินจริง และผลงานจับต้องได้)', en: 'Pentacles · Earth (real numbers, cash flow, stability)', zh: '星币 · 土元素（真实收益与稳步落地）' }
  },
  topicLabel: {
    work: { th: 'มุมการงานและโอกาสเติบโต', en: 'Work & Career Angle', zh: '事业与推进维度' },
    money: { th: 'มุมการเงินและผลตอบแทน', en: 'Money & Return Angle', zh: '财运与收益维度' },
    love: { th: 'มุมความสัมพันธ์และความรู้สึก', en: 'Relationship & Feelings Angle', zh: '感情与关系维度' },
    self: { th: 'มุมเป้าหมายชีวิตและตัวตน', en: 'Life Path & Self Angle', zh: '自我状态与目标维度' },
    general: { th: 'แกนความหมายหลักของไพ่', en: 'Core Card Meaning', zh: '牌面核心指向' }
  },
  spreadRole: {
    single: { th: 'คำตอบหลักตรงคำถาม', en: 'Direct Answer Card', zh: '核心回应牌' },
    pair: {
      th: ['ใบที่ 1 · จุดตั้งต้นของเรื่อง', 'ใบที่ 2 · ตัวแปรและคำตอบปิดท้าย'],
      en: ['Card 1 · Starting Point', 'Card 2 · Turning Factor & Close'],
      zh: ['第 1 张 · 当前起点', '第 2 张 · 转折与收尾回应']
    },
    trio: {
      th: ['ใบที่ 1 · จุดตั้งต้นสถานการณ์', 'ใบที่ 2 · ตัวเชื่อมตรงกลาง (แรงส่ง / แรงต้าน)', 'ใบที่ 3 · บทสรุปปลายทางที่ตอบคำถาม'],
      en: ['Card 1 · Starting Ground', 'Card 2 · Bridge & Friction', 'Card 3 · Outcome Answer'],
      zh: ['第 1 张 · 现状起点', '第 2 张 · 中段桥梁与变量', '第 3 张 · 最终落点回应']
    }
  }
};

let cachedCardMatchers = null;
function getCardMatchers() {
  if (cachedCardMatchers) return cachedCardMatchers;
  const fullDeck = buildFullDeck78();
  const entries = [];
  fullDeck.forEach((card) => {
    const zhShort = getLocalizedCardShortName(card, 'zh');
    [card.name, card.th, zhShort].forEach((alias) => {
      if (!alias) return;
      const clean = alias.trim();
      if (clean.length < 2) return;
      entries.push({ alias: clean, card, isAscii: /^[A-Za-z0-9\s'-]+$/.test(clean) });
    });
  });
  entries.sort((a, b) => b.alias.length - a.alias.length);
  cachedCardMatchers = entries;
  return entries;
}

function extractCardsInOrder(text) {
  if (!text) return [];
  const matchers = getCardMatchers();
  const claimed = [];
  const hits = [];

  for (const { alias, card, isAscii } of matchers) {
    let searchFrom = 0;
    while (searchFrom < text.length) {
      const idx = text.indexOf(alias, searchFrom);
      if (idx === -1) break;
      const end = idx + alias.length;
      const overlaps = claimed.some(([s, e]) => idx < e && end > s);
      let validBoundary = true;
      if (!overlaps && isAscii) {
        const prev = idx > 0 ? text[idx - 1] : '';
        const next = end < text.length ? text[end] : '';
        if (/[A-Za-z]/.test(prev) || /[A-Za-z]/.test(next)) validBoundary = false;
      } else if (!overlaps && alias.length <= 3) {
        const prev = idx > 0 ? text[idx - 1] : '';
        const next = end < text.length ? text[end] : '';
        if (/[\u0E00-\u0E7F]/.test(prev) || /[\u0E00-\u0E7F]/.test(next)) validBoundary = false;
      }
      if (!overlaps && validBoundary) {
        claimed.push([idx, end]);
        const tailProbe = text.slice(end, end + 28);
        const isRev = /^\s*(?:\([^)]*\)\s*)?\[(?:กลับหัว|Rev\.|逆位)\]/i.test(tailProbe);
        hits.push({ idx, card: isRev ? { ...card, reversed: true } : card });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  hits.sort((a, b) => a.idx - b.idx);
  const unique = [];
  const seen = new Set();
  for (const h of hits) {
    if (!seen.has(h.card.uid)) {
      seen.add(h.card.uid);
      unique.push(h.card);
    }
  }
  return hydrateDeckCards(unique);
}

function buildWhyCardSpeaksReason(card, posLabel, roleIndex, totalCount, isNatal10, topic, polarity, lang) {
  const data = getLocalizedCardData(card, lang);
  const suitDesc = BREAKDOWN_COPY.suitHint[card.suit]?.[lang] || BREAKDOWN_COPY.suitHint.Major[lang];
  const topicDesc = BREAKDOWN_COPY.topicLabel[topic]?.[lang] || BREAKDOWN_COPY.topicLabel.general[lang];
  const coreClean = (data.core || '').replace(/[.。]+$/, '');
  const revNuance = data.reversedNuance || '';
  const gdAttr = data.gdAttribution || '';

  if (lang === 'en') {
    const toneClause = polarity === 'favorable'
      ? 'adds upward momentum and clears resistance'
      : polarity === 'caution'
        ? 'raises a deliberate red flag so you verify before pushing'
        : 'keeps the weight balanced and puts control in your discipline';
    const roleLine = isNatal10
      ? `Seated at "${posLabel}", this card frames that exact pillar of your natal baseline.`
      : totalCount === 1
        ? `As your sole direct card, it concentrates the whole answer around "${topicDesc}".`
        : roleIndex === 0
          ? 'At Position 1 (Starting Ground), it reveals where this question begins underneath the surface.'
          : roleIndex === totalCount - 1
            ? 'Closing in the final slot, it shows how the trajectory resolves when you act on this.'
            : 'Sitting in the middle bridge, it acts as the pivot between your starting point and outcome.';
    const gdNote = gdAttr ? ` [Golden Dawn: ${gdAttr}]` : '';
    const revNote = revNuance ? ` Drawn reversed: ${revNuance}` : '';
    return `${suitDesc} — this energy ${toneClause}. ${roleLine} Applied to ${topicDesc.toLowerCase()}, "${coreClean}" translates directly into what you need to see here.${gdNote}${revNote}`;
  }

  if (lang === 'zh') {
    const toneClause = polarity === 'favorable'
      ? '带来明显顺势助力与破局空间'
      : polarity === 'caution'
        ? '明确给出踩刹车与核实细节的信号'
        : '呈现中性权衡格局，成败取决于个人节奏把握';
    const roleLine = isNatal10
      ? `它落在“${posLabel}”这一本命关键位，直接定调你在该领域的底层走势。`
      : totalCount === 1
        ? `作为单张直答牌，它把全部重点聚焦在你的“${topicDesc}”上。`
        : roleIndex === 0
          ? '落在第 1 张起点位，点明这件事当下的真实起手状态与心理底色。'
          : roleIndex === totalCount - 1
            ? '压轴落在最终收尾位，直接决定这轮问题往哪个结果收束。'
            : '处于中段过渡桥梁位，起到连接起点与结果的关键杠杆作用。';
    const gdNote = gdAttr ? ` [黄金黎明对应：${gdAttr}]` : '';
    const revNote = revNuance ? ` 逆位提醒：${revNuance}` : '';
    return `${suitDesc}，这股牌象正${toneClause}。${roleLine}紧扣“${topicDesc}”，核心意象“${coreClean}”因此正好对应到你的问题上。${gdNote}${revNote}`;
  }

  const toneClause = polarity === 'favorable'
    ? 'เปิดแรงส่งด้านบวกและช่วยคลายจุดติดขัด'
    : polarity === 'caution'
      ? 'ส่งสัญญาณเตือนตรงๆ ให้ตั้งหลักเช็กความเสี่ยงก่อนขยับ'
      : 'ให้พลังงานสมดุลที่ผลลัพธ์ขึ้นกับการคุมจังหวะของเจ้าชะตาเอง';
  const roleLine = isNatal10
    ? `เมื่อวางอยู่ในตำแหน่ง "${posLabel}" ของพื้นดวง 10 ใบ จึงสะท้อนภาพจริงในมิตินั้นโดยตรง`
    : totalCount === 1
      ? `ในฐานะไพ่ใบเดียวที่เปิดตอบคำถาม จุดโฟกัสจึงรวมอยู่ที่${topicDesc}`
      : roleIndex === 0
        ? 'เมื่อขึ้นเป็นใบที่ 1 (จุดตั้งต้น) จึงชี้รากของสถานการณ์และสิ่งที่ติดตัวมาก่อนหน้า'
        : roleIndex === totalCount - 1
          ? 'เมื่อมาปิดเป็นใบสุดท้าย (ปลายทางคำตอบ) จึงเป็นตัวฟันธงบทสรุปของเรื่องนี้ตรงๆ'
          : 'เมื่อวางอยู่ตรงกลาง จึงทำหน้าที่เป็นตัวเชื่อมและจุดเปลี่ยนระหว่างจุดเริ่มต้นกับผลลัพธ์ปลายทาง';
  const gdNote = gdAttr ? ` [โหราศาสตร์ Golden Dawn: ${gdAttr}]` : '';
  const revNote = revNuance ? ` (หน้าไพ่กลับหัว: ${revNuance})` : '';
  return `ไพ่ใบนี้คือ${suitDesc} ซึ่ง${toneClause} — ${roleLine} เมื่อนำมาจับกับ${topicDesc} ภาพของ "${coreClean}" เลยแปลออกมาตรงกับคำถามนี้พอดี${gdNote}${revNote}`;
}

function buildDetailedConnectionText(primaryCards, isNatal10, question, topic, intent, user, natalCard, nick, lang, astroIntersection = null, subDomain = '', spreadPositions = null, isFuture10 = false, fullSpreadCards = null) {
  if (!primaryCards.length) return '';
  const refCards = primaryCards.map((item) => item.card);
  const metricCards = Array.isArray(fullSpreadCards) && fullSpreadCards.length > 0
    ? fullSpreadCards.map((item) => item.card)
    : refCards;
  const outcomeItem = primaryCards[primaryCards.length - 1];
  const outcomeTone = outcomeItem.polarity;
  const spreadTone = computeSpreadScore(metricCards);
  const qProfile = { topic, subDomain: subDomain || topic, intent, rawQuestion: question };
  const storyLine = isFuture10
    ? (() => {
        const p0 = primaryCards[0];
        const p1 = primaryCards[1];
        const p36 = primaryCards[2];
        const p612 = primaryCards[3];
        const pStance = primaryCards.length >= 6 ? primaryCards[4] : null;
        const p9 = outcomeItem;
        if (lang === 'en') {
          return `${p0?.title || ''} anchors now against ${p1?.title || ''}, shifting across months 3–6 (${p36?.title || ''}) and months 6–12 (${p612?.title || ''})${pStance ? ` via stance ${pStance.title}` : ''} toward your 1–2+ year horizon ${p9?.title || ''}.`;
        }
        if (lang === 'zh') {
          return `${p0?.title || ''}立足当下并与${p1?.title || ''}交锋，经第3–6个月（${p36?.title || ''}）与第6–12个月（${p612?.title || ''}）转折${pStance ? `、以${pStance.title}调姿` : ''}，最终落向1–2年以上远景 ${p9?.title || ''}。`;
        }
        return `${p0?.title || ''} ตั้งแกนปัจจุบันรับแรงปะทะ ${p1?.title || ''} ก่อนก่อตัวช่วง 3–6 เดือน (${p36?.title || ''}) เข้าจุดเปลี่ยน 6–12 เดือน (${p612?.title || ''})${pStance ? ` ปรับเกมผ่าน ${pStance.title}` : ''} สู่ปลายทาง 1–2 ปีข้างหน้า ${p9?.title || ''}`;
      })()
    : isNatal10
      ? (() => {
          const [p0, p1, p4, p5, p9] = [primaryCards[0], primaryCards[1], primaryCards[2], primaryCards[3], outcomeItem];
          if (lang === 'en') {
            return `${p0?.title || ''} sets your present footing while ${p1?.title || ''} marks the immediate friction. Work (${p4?.title || ''}) and finances (${p5?.title || ''}) pull together toward the final landing card ${p9?.title || ''}.`;
          }
          if (lang === 'zh') {
            return `${p0?.title || ''}定出当前基调，${p1?.title || ''}指出眼下阻力，工作线（${p4?.title || ''}）与财运线（${p5?.title || ''}）共同汇聚到收尾牌 ${p9?.title || ''}。`;
          }
          return `${p0?.title || ''} ตั้งฐานสถานการณ์ปัจจุบัน โดยมี ${p1?.title || ''} เป็นโจทย์ที่ต้องแก้ ส่วนแกนงาน (${p4?.title || ''}) และเงิน (${p5?.title || ''}) วิ่งมาบรรจบกันที่ไพ่สรุป ${p9?.title || ''}`;
        })()
      : buildConnectedCardStory(refCards, topic, outcomeItem.card, outcomeTone, natalCard, nick, lang, 0, [], subDomain, qProfile);

  const isTenCardSpread = Boolean(isNatal10 || isFuture10);
  const subtextNote = !isTenCardSpread ? buildSubtextHook(intent, topic, false, nick, lang).deepSubtext : '';
  const psychNote = buildPsychMirrorClause(user, refCards, spreadTone, nick, lang).deep;
  const synergyNote = analyzeCardElementalSynergy(metricCards, lang);
  const patternNote = analyzeSpreadPatterns(metricCards, lang);
  const dignityNote = computeElementalDignityInsight(metricCards, lang, { isNatal10: isTenCardSpread });
  const causal = analyzeSpreadCausalDynamics(metricCards, { lang, questionProfile: qProfile, spreadPositions });
  const causalNote = causal?.causalArcText || '';
  const revNotes = (causal?.reversalDiagnoses || []).map((r) => r.promptLine).filter(Boolean).join(' · ');
  const decanTimingNote = (intent === 'timing' || isFuture10) ? getDecanTimingProfile(outcomeItem.card, { lang }).summary : '';
  const astroObj = astroIntersection || computeAstroCardIntersection(user, metricCards, lang, { questionProfile: qProfile, isNatal10: isTenCardSpread });
  const astroNote = astroObj?.summary || '';
  const thaksaDomainNote = astroObj?.domainThaksa?.compactPromptBlock || '';
  const thai7N9B = computeThai7Number9Base(user, qProfile, {
    lang,
    annualThaksa: astroObj?.annualThaksa || user?.annualThaksa || null,
    cards: metricCards
  });
  const thai7N9BNote = thai7N9B?.available ? thai7N9B.compactPromptLine : '';
  const quintessence = computeTarotQuintessence(metricCards, { lang, questionProfile: qProfile });
  const quintNote = quintessence?.compactPromptLine || '';
  const isAgeTimingQ = detectTopicAndIntent(question, '').isAgeTiming;
  const upcomingThaksaNote = (isAgeTimingQ || intent === 'timing' || isFuture10)
    ? computeUpcomingThaksaWindows(user, astroObj?.annualThaksa || user?.annualThaksa || null, { ...qProfile, isAgeTiming: isAgeTimingQ }, { lang }).compactPromptLine
    : '';
  const qEcho = question
    ? (lang === 'en'
        ? `Tied back to your question "${question}": `
        : lang === 'zh'
          ? `回到你问的“${question}”：`
          : `เชื่อมเข้าคำถาม "${question}": `)
    : '';
  return [qEcho + storyLine, subtextNote, psychNote, synergyNote, patternNote, dignityNote, causalNote, revNotes, decanTimingNote, upcomingThaksaNote, astroNote, thaksaDomainNote, thai7N9BNote, quintNote].filter(Boolean).join('\n\n');
}

/**
 * Build structured, localized 3-part card breakdown for Chat History (`⋯`) drawer
 */
export function buildReadingBreakdown(entry, prevUserText = '', state = {}, deckCards = []) {
  const text = (entry?.text || '').trim();
  const nonReadingPattern = /(เราชื่อสติ\s+เดี๋ยวรอบแรกนี้หยิบไพ่มา\s*10|ล้างไพ่ใหม่พร้อมแล้ว|ตอนนี้หยิบได้\s+\d+|คลิกไพ่ที่อยากถาม|Now pick 3 cards|Pick 10 cards first|请先抽取|已选\s*\d+\s*张)/i;
  if (!text || entry?.meta?.isGreeting || (nonReadingPattern.test(text) && !entry?.meta?.cards?.length)) {
    return { isReading: false };
  }

  const lang = normalizeLang(state.lang);
  const nick = state.user?.nickname || (lang === 'en' ? 'my friend' : lang === 'zh' ? '朋友' : 'เพื่อน');
  const question = (entry?.meta?.question ?? prevUserText ?? '').trim();
  const isNatal10 = Boolean(
    entry?.meta?.isNatal10
    || (!entry?.meta?.isFuture10 && /จากไพ่\s*10\s*ใบ|Across the 10 cards|从你选出的这\s*10\s*张牌/i.test(text))
  );
  const isFuture10 = Boolean(entry?.meta?.isFuture10) && !isNatal10;

  const natalHydrated = hydrateDeckCards(state.natalCards || []);
  const metaCards = entry?.meta?.cards?.length ? hydrateDeckCards(entry.meta.cards) : [];
  const { topic, subDomain, intent } = (isNatal10 || isFuture10)
    ? { topic: 'general', subDomain: 'general', intent: 'explain' }
    : detectTopicAndIntent(question, state.lastTopic);

  const celticLabels = isFuture10
    ? (Array.isArray(entry?.meta?.spreadPositions) && entry.meta.spreadPositions.length === 10
        ? entry.meta.spreadPositions
        : getLocalizedFuture10Positions(lang))
    : getLocalizedCelticPositions(lang);
  let fullSpreadCards = [];
  let primaryCards = [];

  const toDetailedItem = (card, posIndex, posLabel, cardTopic, totalCount, isCited = true, roleIdx = posIndex) => {
    const polarity = scoreCardPolarity(card);
    const data = getLocalizedCardData(card, lang);
    const revBadge = formatCardOrientationBadge(card, lang);
    return {
      card,
      gd: card?.gd || data.gd || null,
      gdAttribution: data.gdAttribution || '',
      posIndex,
      posLabel,
      polarity,
      polarityLabel: BREAKDOWN_COPY.polarity[polarity][lang],
      reversed: Boolean(card?.reversed),
      orientationTag: formatCardOrientationTag(card, lang),
      orientationBadge: revBadge,
      reversedNuance: data.reversedNuance,
      title: revBadge ? `${data.title} ${revBadge}` : data.title,
      coreMeaning: data.core,
      topicFocusLabel: BREAKDOWN_COPY.topicLabel[cardTopic]?.[lang] || BREAKDOWN_COPY.topicLabel.general[lang],
      topicMeaning: getCardMeaningForTopic(card, cardTopic, lang, (isNatal10 || isFuture10) ? '' : subDomain),
      advice: data.advice,
      whyReason: buildWhyCardSpeaksReason(card, posLabel, roleIdx, totalCount, Boolean(isNatal10 || isFuture10), cardTopic, polarity, lang),
      isCited
    };
  };

  if (isNatal10 || isFuture10) {
    const source10 = metaCards.length === 10
      ? metaCards
      : (!isFuture10 && natalHydrated.length === 10)
        ? natalHydrated
        : extractCardsInOrder(text.split(/\n\s*\n/).slice(1).join('\n\n') || text);
    if (!source10.length) return { isReading: false };

    const core10Indices = isFuture10 ? [0, 1, 4, 5, 6, 9] : [0, 1, 4, 5, 9];
    const bodyAfterP1 = text.split(/\n\s*\n/).slice(1).join('\n\n') || text;
    const textMatched = extractCardsInOrder(bodyAfterP1);
    const textUids = new Set(textMatched.map((c) => c.uid));
    const topicAtPos = (idx) => (isFuture10 ? 'general' : (idx === 4 ? 'work' : idx === 5 ? 'money' : idx === 7 ? 'love' : 'general'));

    fullSpreadCards = source10.map((card, idx) => {
      const cited = source10.length === 10
        ? (core10Indices.includes(idx) || textUids.has(card.uid))
        : true;
      const posLabel = source10.length === 10 && celticLabels[idx]
        ? `${idx + 1}. ${celticLabels[idx]}`
        : `${idx + 1}. ${getLocalizedCardShortName(card, lang)}`;
      return toDetailedItem(card, idx, posLabel, topicAtPos(idx), source10.length, cited, idx);
    });

    primaryCards = source10.length === 10
      ? fullSpreadCards.filter((item) => item.isCited)
      : fullSpreadCards;
  } else {
    const sourceWasNatal10 = Boolean(entry?.meta?.sourceWasNatal10 || metaCards.length === 10);
    let followCards = [];

    if (sourceWasNatal10) {
      const pool10 = metaCards.length === 10 ? metaCards : natalHydrated;
      const extracted = extractCardsInOrder(text);
      const selectedIdx = selectRelevantNatalIndices(topic, intent, question);
      const fallback3 = pool10.length === 10 ? selectedIdx.map((i) => pool10[i]).filter(Boolean) : [];
      followCards = extracted.length > 0 ? extracted : fallback3;
      const citedSet = new Set(followCards.map((c) => c.uid));
      fullSpreadCards = pool10.map((card, idx) => {
        const posLabel = celticLabels[idx] ? `${idx + 1}. ${celticLabels[idx]}` : `${idx + 1}`;
        return toDetailedItem(card, idx, posLabel, topic, pool10.length, citedSet.has(card.uid), idx);
      });
    } else {
      followCards = metaCards.length > 0 ? metaCards : extractCardsInOrder(text);
    }

    if (!followCards.length) return { isReading: false };

    const customMetaPositions = Array.isArray(entry?.meta?.spreadPositions) && entry.meta.spreadPositions.length === followCards.length
      ? entry.meta.spreadPositions
      : (followCards.length === 3 && entry?.meta?.spread3Preset
          ? getSpread3PresetInfo(entry.meta.spread3Preset, lang).positions
          : null);
    const roleTable = customMetaPositions || (
      followCards.length === 1
        ? [BREAKDOWN_COPY.spreadRole.single[lang]]
        : followCards.length === 2
          ? BREAKDOWN_COPY.spreadRole.pair[lang]
          : BREAKDOWN_COPY.spreadRole.trio[lang]
    );

    primaryCards = followCards.map((card, i) => {
      const label = roleTable[i] || `${i + 1}`;
      return toDetailedItem(card, i, label, topic, followCards.length, true, i);
    });

    if (!fullSpreadCards.length) {
      fullSpreadCards = primaryCards;
    }
  }

  const isTenCard = Boolean(isNatal10 || isFuture10);
  const outcomeCard = primaryCards[primaryCards.length - 1]?.card || fullSpreadCards[fullSpreadCards.length - 1]?.card;
  const natalCard = isTenCard ? null : findMatchingNatalCard({ natalCards: natalHydrated }, topic, outcomeCard);
  const qProfile = { topic, subDomain, intent, rawQuestion: question };
  const metricCards = isTenCard && fullSpreadCards.length > 0 ? fullSpreadCards : primaryCards;
  const astroIntersection = computeAstroCardIntersection(state.user, metricCards.map((item) => item.card), lang, { questionProfile: qProfile, isNatal10: isTenCard });
  const spreadPositions = metricCards.map((item) => item.posLabel);
  const connectionText = buildDetailedConnectionText(primaryCards, isNatal10, question, topic, intent, state.user, natalCard, nick, lang, astroIntersection, subDomain, spreadPositions, isFuture10, fullSpreadCards);

  return {
    isReading: true,
    isNatal10,
    isFuture10,
    question,
    topic,
    intent,
    primaryCards,
    fullSpreadCards,
    connectionText,
    astroIntersection
  };
}
