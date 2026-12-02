---
name: sati-divination-science
description: Authentic Rider-Waite / Golden Dawn Book T tarot methodology and Thai Thaksa planetary pair engine architecture for `src/engine/divinationScience.js` inside `sati-project`.
---

# SATI Divination Science Skill

Project-scoped methodology and runtime reference for `src/engine/divinationScience.js`, shared by both `src/engine/satiBrain.js` (client/offline synthesis) and `backend/geminiProxyServer.js` (Question-First Gemini prompt assembly).

## 1. Zero-DOM & Dependency Boundaries

- `src/engine/divinationScience.js` is a **pure zero-DOM ES module** importing ONLY from `../data/tarot78I18n.js` (never import `three`, `satiBrain.js`, or `geminiProxyServer.js` to avoid circular dependencies and heavy runtime coupling).
- Strict **zero Unicode emojis** in all code, comments, and localized strings (`th`, `en`, `zh`).

## 2. Golden Dawn Positional Elemental Dignity

- All 78 cards resolve to `'fire' | 'water' | 'air' | 'earth'` via `resolveCardElement(card)` using `card.gd.gdElement` (including all 22 Major Arcana, not just Minor suits).
- Polarities: Active (`fire`, `air`) vs Passive (`water`, `earth`).
- Adjacent Pair Rules (`classifyElementPair`):
  - `identical` (`+2`): same element amplifies intensity.
  - `friendly` (`+1`): `fire <-> air` or `water <-> earth` support each other harmoniously.
  - `contrary` (`-1`): `fire <-> water` or `air <-> earth` weaken/create active friction.
  - `neutral` (`0`): `fire <-> earth` or `air <-> water` act as neutral foils.
- Triad Center Modulation (`analyzePositionalElementalDignity`):
  - Evaluates adjacent pairs and triad centers (`C0-C1-C2`, or focal Celtic Cross axes `[0,1]`, `[2,0,4]`, `[3,0,5]`, `[5,6,9]` when `cards.length >= 10`).
  - Identifies `doubly_well_dignified`, `doubly_ill_dignified`, `flanking_cancelled` (contrary flanks neutralize each other, leaving center card independent), and `mixed_dignity`.
  - Preserves exact substrings `'ไฟ+ลม'` (`th`), `'Fire + Air'` (`en`), and `'火风相生'` (`zh`) on active Fire+Air spreads for `SC-06-01` / `SC-09-02` compatibility.

## 3. 36 Decans, Modalities & Timing Mechanics

- `DECAN_36_METADATA` maps all 36 pips (`2..10`) to their Golden Dawn `(zodiac, decan 1-3, planet)`, exact tropical calendar windows aligned with `computeExtendedNatalContext` cusps, zodiac modality (`cardinal` fast onset, `fixed` enduring/slow, `mutable` shifting), and authentic planetary-sign nuances.
- `getDecanTimingProfile(card, { lang, referenceDate })` computes `paceTier` (`immediate | short | medium | slow | conditional`), checks `isCurrentDecanWindow`, and applies constructive reversal delay (`isDelayedByReversal`).

## 4. Card-Pair / Triad Causal Dynamics, Court Roles & 4-Lens Reversals

- `diagnoseReversedCard` selects **one** best constructive lens (`blocked | internalized | delayed | excessive`) from spread position, category/rank, suit/element, card tone, and contrary neighbor friction — never fatalistic doom.
- `analyzeSpreadCausalDynamics` distinguishes Major Arcana structural anchors from Pip tactical friction, classifies Court cards (`other_person | needed_stance | querent_trait`) from `questionProfile` + spread position, and traces the causal narrative trajectory (`rising_recovery | late_check | sustained_drive | compounding_strain | pivot_crossroads | single_focus`).

## 5. Shared Thai Planetary Pairs & Domain-Targeted Thaksa

- `THAI_PLANET_NUMBERS` (`1..8`: sun..rahu) and `THAI_PLANET_STRENGTHS` (`6, 15, 8, 17, 19, 21, 10, 12`).
- `THAI_PLANET_PAIRS` models all 4 classical relationships symmetrically (`friend`: `1-5, 2-4, 3-6, 7-8`; `enemy`: `1-3, 2-5, 4-8, 6-7`; `element`: `1-7, 2-5, 3-8, 4-6`; `somphon`: `1-6, 2-8, 3-5, 4-7`), preserving the dual `['element', 'enemy']` tag on Moon-Jupiter (`2-5`).
- `selectDomainThaksaFocus` selects 2-3 domain-relevant annual Thaksa houses (`DOMAIN_THAKSA_TARGETS`), gates `kalakini` notes by domain/card caution, keeps `compactPromptBlock <= 300` chars with isolated `|`-delimited `ศรีจร=` and `กาลกิณีจร=` segments (`SC-09-01`), and emits `shortOfflineClause <= 110` chars for `<550`-char offline synthesis.

## 6. Authentic Thai 7-Number 9-Base Astrology (`เลข 7 ตัว 9 ฐาน`)

Zero-DOM pure calculation module in `src/engine/divinationScience.js` following classical Maha Sattalekh (`มหาสัตตเลข`). Reuses `normalizeLang` and `getLocalizedAstroLabel` from `../data/tarot78I18n.js` and `THAI_PLANET_PAIRS` / `evaluateThaiPlanetaryPair` / `normalizeThaiPlanetKey` already inside `divinationScience.js`.

### 6.1 Exact Classical Construction (Rows 1-9 & 21 Houses)

1. **Row 1 — Birth Day Base (`ฐาน 1: วันเกิด`, cols `0..6`)**:
   - Standard Thai day-to-number mapping: `1 = อาทิตย์ (sun)`, `2 = จันทร์ (moon)`, `3 = อังคาร (mars)`, `4 = พุธ (mercury)`, `5 = พฤหัสบดี (jupiter)`, `6 = ศุกร์ (venus)`, `7 = เสาร์ (saturn)`.
   - **Thai Day Boundary & Wednesday Night (`พุธกลางคืน / ราหู`)**:
     - If `userProfile.birthTime` parses to hour `< 6` (before 06:00 Thai dawn boundary) and caller provides Gregorian day-of-week without pre-shifting, treat pre-06:00 as the prior Thai weekday unless `userProfile.dayName` explicitly specifies the Thai weekday (`วัน...`).
     - If Wednesday Night (`dow === 3` and `(hour >= 18 || hour < 6)`, or `dayName` matches `ราหู|พุธกลางคืน|night|rahu`): set `isRahuBirth = true` and `rahuPlanetNum = 8` for Thaksa/planetary pair cross-checks, while setting Row 1 start digit `dayBase = 4` (classical `4` in the 1..7 Sattalekh grid so all 7 numbers cycle cleanly).
   - Cycle `+1` wrapping `7 -> 1` across columns `0..6`: `row1[c] = ((dayBase - 1 + c) % 7) + 1`.
   - Canonical Row 1 house labels (`cols 0..6`):
     `['อัตตะ', 'หินะ', 'ธานัง', 'ปิตา', 'มาตา', 'โภคา', 'มัชฌิมา']`

2. **Row 2 — Thai Lunar Month Base (`ฐาน 2: เดือนเกิด`, cols `0..6`)**:
   - If `userProfile.thaiLunarMonth` (or `options.thaiLunarMonth`) is given as integer `1..12` (`1 = เดือนอ้าย .. 12 = เดือนสิบสอง`), use it directly.
   - Otherwise derive deterministically from Gregorian `month` (`1..12`) via standard Thai solar-to-lunar month alignment starting at December = เดือนอ้าย (`1`):
     `thaiMonth = (gregMonth % 12) + 1` (Dec `12 -> 1 อ้าย`, Jan `1 -> 2 ยี่`, ..., Nov `11 -> 12`).
   - Reduce into `1..7`: `monthBase = ((thaiMonth - 1) % 7) + 1`.
   - Cycle across columns `0..6`: `row2[c] = ((monthBase - 1 + c) % 7) + 1`.
   - Canonical Row 2 house labels (`cols 0..6`):
     `['ตนุ', 'กดุมภะ', 'สหัชชะ', 'พันธุ', 'ปุตตะ', 'อริ', 'ปัตนิ']`

3. **Row 3 — Thai Zodiac Year Base (`ฐาน 3: ปีนักษัตร`, cols `0..6`)**:
   - Thai zodiac year shifts at Songkran (`month < 4 || (month === 4 && day < 13)` -> `thaiZodiacYearAD = gYear - 1`, else `gYear`).
   - `zodiacIdx12 = (((thaiZodiacYearAD - 4) % 12) + 12) % 12 + 1` (`1 = ชวด`, `2 = ฉลู`, `3 = ขาล`, `4 = เถาะ`, `5 = มะโรง`, `6 = มะเส็ง`, `7 = มะเมีย`, `8 = มะแม`, `9 = วอก`, `10 = ระกา`, `11 = จอ`, `12 = กุน`). (Example: `1996-06-25` -> `(1996 - 4) % 12 + 1 = 1` = `ปีชวด`).
   - Reduce into `1..7`: `yearBase = ((zodiacIdx12 - 1) % 7) + 1`.
   - Cycle across columns `0..6`: `row3[c] = ((yearBase - 1 + c) % 7) + 1`.
   - Canonical Row 3 house labels (`cols 0..6`):
     `['มรณะ', 'สุภะ', 'กัมมะ', 'ลาภะ', 'พยายะ', 'ทาสา', 'ทาสี']`

4. **Row 4 — Combined Power Base (`ฐาน 4: ฐานกำลังพระเคราะห์`, range `3..21`)**:
   - Helper `mod7OneBased(n) = ((n - 1) % 7 + 7) % 7 + 1` (maps multiples of 7 to `7`, never `0`).
   - `fourthRow[c] = row1[c] + row2[c] + row3[c]` for `c = 0..6` (exact range `3..21`).
   - Canonical Power / Caution Lookup (`BASE4_POWER_META` for `3..21`):
     - `3`: `พระอังคารเล็ก` (`minor_mars`, `caution`)
     - `4`: `พระพุธเล็ก` (`minor_mercury`, `neutral`)
     - `5`: `พระพฤหัสบดีเล็ก` (`minor_jupiter`, `neutral`)
     - `6`: `กำลังพระอาทิตย์` (`sun_power`, `good`)
     - `7`: `พระเสาร์เล็ก` (`minor_saturn`, `caution`)
     - `8`: `กำลังพระอังคาร` (`mars_power`, `neutral`)
     - `9`: `พระเกตุมงคล` (`ketu_grace`, `good`)
     - `10`: `กำลังพระเสาร์` (`saturn_power`, `caution`)
     - `11`: `ราชาโชค` (`rajachok`, `good`)
     - `12`: `กำลังพระราหู` (`rahu_power`, `caution`)
     - `13`: `มหาอุจจ์` (`maha_ucha`, `good`)
     - `14`: `จักรพรรดิ` (`chakkraphat`, `good`)
     - `15`: `กำลังพระจันทร์` (`moon_power`, `good`)
     - `16`: `โสฬส` (`solot`, `good`)
     - `17`: `กำลังพระพุธ` (`mercury_power`, `good`)
     - `18`: `มหาจักรพรรดิ` (`maha_chakkraphat`, `good`)
     - `19`: `กำลังพระพฤหัสบดี` (`jupiter_power`, `good`)
     - `20`: `กำลังพระเสาร์คู่` (`double_saturn`, `caution`)
     - `21`: `กำลังพระศุกร์` (`venus_power`, `good`)

5. **Rows 5-9 — Deep Maha Sattalekh Bases (`ฐาน 5..9`)**:
   - Let `YAM_DAY_CYCLE = [1, 6, 4, 2, 7, 5, 3]`.
   - `row5[c] = mod7OneBased(fourthRow[c])` (ทอน 7 จากฐาน 4)
   - `row6[c] = mod7OneBased(row5[c] * 2)` (กำลังสองทอน 7)
   - `row7[c] = mod7OneBased(row6[c] * 2)` (กำลังสามทอน 7)
   - `row8` (`ฐานอาตมะ / เดินยาม`): anchor `row8[0] = mod7OneBased(fourthRow[0] + row5[0] + row6[0] + row7[0])`; let `yIdx = YAM_DAY_CYCLE.indexOf(row8[0])`; then `row8[c] = YAM_DAY_CYCLE[(yIdx + c) % 7]`.
   - `row9` (`ฐาน 9: ฐานสรุปพระเคราะห์`): anchor `row9[6] = mod7OneBased(fourthRow[6] + row5[6] + row6[6] + row7[6] + row8[6])`; let `rIdx = YAM_DAY_CYCLE.indexOf(row9[6])`; walk backward from col 6 to col 0: `row9[c] = YAM_DAY_CYCLE[((rIdx - (6 - c)) % 7 + 7) % 7]`.
   - Also compute `ninthBase` metadata: `{ values: row9, anchorCol0: row9[0], anchorCol6: row9[6], powerSums7: [0..6].map(c => fourthRow[c] + row5[c] + row8[c] + row9[c]), dominantNum: row9[0], dominantPlanet: NUMBER_TO_PLANET[row9[0]] }`.

6. **Kalakini / Phinthubat & Domain Column Routing**:
   - Caution houses (4 classical `ทุสถานะ` columns): `(row=1, col=1 'หินะ')`, `(row=2, col=5 'อริ')`, `(row=3, col=0 'มรณะ')`, `(row=3, col=4 'พยายะ')`.
   - Detect `phinthubatSignals` when:
     - Birth planet (`dayBase` or `rahu` 8) or domain target column's Row 1-3 planet hits a caution house AND clashes via `THAI_PLANET_PAIRS.enemy` (`1-3`, `2-5`, `4-8`, `6-7`) with `fourthRow`/`row9` planet, OR
     - `fourthRow[c]` in `[3, 7, 10, 12, 20]` lands on a domain-critical column while `row9[c]` is an enemy planet of `birthPlanet`, OR
     - Thaksa `kalakiniJon` planet matches `row1[c]` / `row2[c]` / `row3[c]` / `row9[c]` in a domain column.
   - Domain-to-columns map (`DOMAIN_7N9B_COLUMNS`, indices `0..6` with specific `(rowIdx 0..2, col 0..6, houseKey)`):
     - `work`: `กัมมะ(2,2)`, `อัตตะ(0,0)`, `ลาภะ(2,3)`, `สุภะ(2,1)`
     - `money`: `ธานัง(0,2)`, `กดุมภะ(1,1)`, `โภคา(0,5)`, `ลาภะ(2,3)`
     - `love`: `ปัตนิ(1,6)`, `อัตตะ(0,0)`, `สหัชชะ(1,2)`, `ปุตตะ(1,4)`
     - `study`: `สุภะ(2,1)`, `ปิตา(0,3)`, `กัมมะ(2,2)`, `อัตตะ(0,0)`
     - `health`: `ตนุ(1,0)`, `มรณะ(2,0)`, `พยายะ(2,4)`, `หินะ(0,1)`
     - `family`: `พันธุ(1,3)`, `ปิตา(0,3)`, `มาตา(0,4)`, `ปุตตะ(1,4)`
     - `property`: `โภคา(0,5)`, `พันธุ(1,3)`, `ธานัง(0,2)`, `กดุมภะ(1,1)`
     - `legal`: `อริ(1,5)`, `กัมมะ(2,2)`, `หินะ(0,1)`, `สุภะ(2,1)`
     - `travel`: `สุภะ(2,1)`, `สหัชชะ(1,2)`, `มัชฌิมา(0,6)`
     - `social`: `สหัชชะ(1,2)`, `ทาสา(2,5)`, `ทาสี(2,6)`, `อริ(1,5)`
     - `self` / `lucky` / `general`: `อัตตะ(0,0)`, `ตนุ(1,0)`, `สุภะ(2,1)`, `ลาภะ(2,3)`

### 6.2 Exact Function Contract: `computeThai7Number9Base`

```js
/**
 * @typedef {Object} Thai7N9BOptions
 * @property {'th'|'en'|'zh'} [lang='th']
 * @property {number} [thaiLunarMonth] - Optional explicit Thai lunar month 1..12 (1=อ้าย)
 * @property {Object} [annualThaksa] - Optional annual Thaksa from userProfile.annualThaksa
 * @property {Array<Object>} [cards] - Optional active Tarot spread cards for planet resonance
 */

/**
 * @typedef {Object} Thai7N9BDomainHit
 * @property {string} houseTh - e.g. 'กดุมภะ'
 * @property {string} houseEn - e.g. 'Wealth & Cash Flow'
 * @property {string} houseZh - e.g. '财帛宫'
 * @property {number} rowIndex - 0 | 1 | 2
 * @property {number} colIndex - 0..6
 * @property {number} planetNum - 1..7
 * @property {string} planetKey - 'sun'..'saturn'
 * @property {number} base4Value - 3..21
 * @property {string} base4Tag - e.g. 'มหาอุจจ์' | 'ราชาโชค' | 'กำลังพระเสาร์'
 * @property {'good'|'neutral'|'caution'} base4Tone
 * @property {number} base9Value - 1..7
 * @property {string} base9PlanetKey - 'sun'..'saturn'
 * @property {boolean} hasCautionSignal
 */

/**
 * @typedef {Object} Thai7Number9BaseResult
 * @property {boolean} available - false only when birth date cannot be resolved
 * @property {string} domainKey
 * @property {boolean} isRahuBirth
 * @property {number} dayBase - 1..7
 * @property {number} monthBase - 1..7
 * @property {number} yearBase - 1..7
 * @property {number} thaiLunarMonth - 1..12
 * @property {number} thaiZodiacIndex - 1..12 (1=ชวด..12=กุน)
 * @property {number[][]} rows - 9x7 matrix (rows[0..8], each length 7)
 * @property {number[]} fourthRow - alias of rows[3] (length 7, values 3..21)
 * @property {{ values: number[], anchorCol0: number, anchorCol6: number, dominantNum: number, dominantPlanet: string, summaryLabel: string }} ninthBase
 * @property {Array<{ col: number, value: number, key: string, tone: string, label: string }>} powerHighlights
 * @property {Array<{ col: number, houseTh: string, reasonKey: string, summary: string }>} cautionSignals
 * @property {Thai7N9BDomainHit[]} domainHits
 * @property {string} compactPromptLine - <= 220 chars, zero emojis
 * @property {string} shortOfflineClause - <= 95 chars, zero emojis
 */
export function computeThai7Number9Base(userProfile = {}, questionProfile = {}, options = {}) {}
```

- **Fallback Behavior**: When `userProfile` lacks valid `day`/`month`/`year` (or `birthdate`), return `{ available: false, domainKey, isRahuBirth: false, dayBase: null, monthBase: null, yearBase: null, thaiLunarMonth: null, thaiZodiacIndex: null, rows: [], fourthRow: [], ninthBase: null, powerHighlights: [], cautionSignals: [], domainHits: [], compactPromptLine: '', shortOfflineClause: '' }`.
- **Length & Emoji Guards**: Always pass `compactPromptLine` through `clipText(..., 220)` and `shortOfflineClause` through `clipText(..., 95)`. Zero Unicode emojis in any string.
- **Trilingual Labels (`th` / `en` / `zh`)**:
  - 21-house labels, `BASE4_POWER_META` labels, and output lines must localize cleanly in `th`, `en`, and `zh` (e.g. `compactPromptLine`:
    - `th`: `เลข7ตัว9ฐาน(${domainKey}): ${houseTh}=${base4Tag}(${base4Val}) | ฐาน9=${b9Planet} | ${powerOrCaution}`
    - `en`: `Thai 7N9B(${domainKey}): ${houseEn}=${base4Tag}(${base4Val}) | Base9=${b9Planet} | ${powerOrCaution}`
    - `zh`: `泰式七星九基(${domainKey}): ${houseZh}=${base4Tag}(${base4Val}) | 第九基=${b9Planet} | ${powerOrCaution}`).

## 7. Tarot Quintessence, Qabalistic Sephiroth & Court Shadow-to-Gift

Zero-DOM pure module in `src/engine/divinationScience.js` deriving hidden spread synthesis, Tree of Life maturity stage, and Court psychological transformation without altering existing `SC-12-01`..`SC-12-18` contracts.

### 7.1 Tarot Quintessence Calculation

1. **Card Numerical Value (`resolveTarotNumericValue(card)`)**:
   - **Major Arcana (`M_0`..`M_21`)**: integer `0..21` (`M_0` The Fool = `0`, `M_1` The Magician = `1`, ..., `M_21` The World = `21`).
   - **Aces (`*_Ace`)**: `1`.
   - **Pips (`Two..Ten`)**: face integer `2..10`.
   - **Court Cards (traditional rank mapping)**: `Page = 11`, `Knight = 12`, `Queen = 13`, `King = 14`.
2. **Reduction to Quintessence & Lesson Pair**:
   - Let `rawSum` = sum of `resolveTarotNumericValue(card)` across non-null `cards`.
   - If `cards.length === 0`, return empty null-safe object with `number: null`, `majorUid: null`, `lessonUid: null`, `compactPromptLine: ''`, `shortOfflineClause: ''`.
   - If `rawSum === 0` (only `M_0` The Fool drawn): `number = 0`, `majorUid = 'M_0'`, `lessonUid = null`, `reductionChain = [0]`.
   - Otherwise, reduce iteratively while `n > 21` by summing decimal digits (`digitSum(n)`):
     - Primary `number = n` (`1..21`), `majorUid = "M_" + number`.
     - Build `reductionChain`: start with `[number]`, and while `curr >= 10`, push `curr = digitSum(curr)` until `1..9`. Example: `rawSum = 19 -> reductionChain = [19, 10, 1]`, `number = 19`, `majorUid = 'M_19'`, `lessonUid = 'M_1'` (with intermediate `M_10` reflected in `reductionChain`). Example: `rawSum = 28 -> 2+8 = 10 -> [10, 1]`, `number = 10`, `majorUid = 'M_10'`, `lessonUid = 'M_1'`.
     - When `number <= 9`: `reductionChain = [number]`, `lessonUid = null`.

### 7.2 Qabalistic Sephiroth Maturity Stage (`1 Kether .. 10 Malkuth`)

- **Card-to-Sephirah Mapping (`resolveCardSephirah(card)`)**:
  - `Ace` -> `1` (`Kether` / Crown — Unmanifest Spark)
  - `Two..Ten` -> `2..10` directly:
    - `2`: `Chokmah` (Wisdom / Dynamic Impulse)
    - `3`: `Binah` (Understanding / Form & Boundary)
    - `4`: `Chesed` (Mercy / Expansion)
    - `5`: `Geburah` (Severity / Pruning & Discipline)
    - `6`: `Tiphereth` (Beauty / Heart Integration)
    - `7`: `Netzach` (Victory / Desire & Endurance)
    - `8`: `Hod` (Splendor / Mind & Structure)
    - `9`: `Yesod` (Foundation / Subconscious Pattern)
    - `10`: `Malkuth` (Kingdom / Concrete Reality)
  - `Court`: `King -> 2 (Chokmah)`, `Queen -> 3 (Binah)`, `Knight -> 6 (Tiphereth)`, `Page -> 10 (Malkuth)`.
  - `Major (0..21)`: maps across `1..10` via Golden Dawn Tree tier (`0..3 -> 1..3`, `4..10 -> 4..6`, `11..18 -> 7..9`, `19..21 -> 10` — specifically `Math.min(10, Math.max(1, Math.floor((majorId * 9) / 21) + 1))`).
- **Spread Maturity Stage**:
  - Compute mean Sephirah rounded to `1..10` (`dominantSephirah`), plus 4-tier classification:
    - `1..3`: `'supernal'` (Seed / Archival Vision — ideation before execution)
    - `4..6`: `'ethical'` (Heart / Calibration — balancing expansion, pruning, and center)
    - `7..9`: `'astral'` (Desire / Mental Pattern — navigating emotion, analysis, and habit)
    - `10`: `'manifest'` (Malkuth — tangible physical execution and grounded result)

### 7.3 Court Card Shadow-to-Gift Psychological Lens

- All 16 Court cards (`Wands | Cups | Swords | Pentacles` x `Page | Knight | Queen | King`) resolve deterministically to `{ suit, rank, shadow, gift, isShadowActive }` in `th`, `en`, and `zh`.
- `isShadowActive` is `true` when the Court card is `reversed`, has `tone === 'warn'`, or sits adjacent to a `contrary` / `warn` neighbor; otherwise `false` (gift-forward with constructive growth note).
- Canonical Rank & Suit Shadow-to-Gift Matrix:
  - `Page`: Shadow = scattered novelty / naive hesitation; Gift = grounded curiosity & teachable first step.
  - `Knight`: Shadow = reckless rush / tunnel vision (Wands/Swords) or passive daydreaming / stubborn rut (Cups/Pentacles); Gift = disciplined momentum & committed follow-through.
  - `Queen`: Shadow = over-controlling, defensive wall, or emotional absorption; Gift = sovereign receptivity, clear boundaries, and steady nourishment.
  - `King`: Shadow = rigid ego, detached coldness, or risk-averse control; Gift = principled stewardship and accountable leadership.

### 7.4 Exact Function Contract: `computeTarotQuintessence`

```js
/**
 * @typedef {Object} TarotQuintessenceOptions
 * @property {'th'|'en'|'zh'} [lang='th']
 * @property {Object} [questionProfile]
 */

/**
 * @typedef {Object} TarotQuintessenceResult
 * @property {number|null} number - 0..21 reduced Quintessence Arcana number
 * @property {string|null} majorUid - 'M_0'..'M_21'
 * @property {string|null} lessonUid - 'M_1'..'M_9' when number >= 10, else null
 * @property {number[]} reductionChain - e.g. [19, 10, 1]
 * @property {number} rawSum - unreduced card numerical total
 * @property {{ dominantSephirah: number, name: string, tier: 'supernal'|'ethical'|'astral'|'manifest', label: string, meaning: string }|null} sephirothStage
 * @property {Array<{ cardUid: string, shortName: string, isShadowActive: boolean, shadow: string, gift: string }>} courtShadowToGift
 * @property {string} compactPromptLine - <= 160 chars, zero emojis
 * @property {string} shortOfflineClause - <= 85 chars, zero emojis
 */
export function computeTarotQuintessence(cards = [], options = {}) {}
```

- **Length & Emoji Guards**: Always clip `compactPromptLine` to `<= 160` chars and `shortOfflineClause` to `<= 85` chars using `clipText`, with zero Unicode emojis across `th`, `en`, and `zh`.
- **Trilingual Output Shapes**:
  - `compactPromptLine`:
    - `th`: `แก่นรวมไพ่=${majorShort}(${number})${lessonPart} | ขั้นต้นไม้ชีวิต=${sephName}(${sephNum}/10)${courtPart}`
    - `en`: `Quintessence=${majorShort}(${number})${lessonPart} | Sephirah=${sephName}(${sephNum}/10)${courtPart}`
    - `zh`: `牌阵精髓=${majorShort}(${number})${lessonPart} | 生命之树=${sephName}(${sephNum}/10)${courtPart}`
  - `shortOfflineClause`: concise 1-clause synthesis (e.g., linking `majorShort` + `lessonShort` or `sephirothStage.meaning` within `85` chars) so offline synthesis stays cleanly under `550` chars.
