/**
 * Pure Zero-Dependency ISO/IEC 18004 QR Code Matrix Generator (Byte Mode, ECC Level L, Versions 1-6)
 */

const VERSION_SPECS = [
  null,
  { version: 1, size: 21, maxBytes: 17, totalData: 19, eccPerBlock: 7, blocks: 1, dataPerBlock: 19, align: [] },
  { version: 2, size: 25, maxBytes: 32, totalData: 34, eccPerBlock: 10, blocks: 1, dataPerBlock: 34, align: [6, 18] },
  { version: 3, size: 29, maxBytes: 53, totalData: 55, eccPerBlock: 15, blocks: 1, dataPerBlock: 55, align: [6, 22] },
  { version: 4, size: 33, maxBytes: 78, totalData: 80, eccPerBlock: 20, blocks: 1, dataPerBlock: 80, align: [6, 26] },
  { version: 5, size: 37, maxBytes: 106, totalData: 108, eccPerBlock: 26, blocks: 1, dataPerBlock: 108, align: [6, 30] },
  { version: 6, size: 41, maxBytes: 134, totalData: 136, eccPerBlock: 18, blocks: 2, dataPerBlock: 68, align: [6, 34] }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}());

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(dataBlock, eccCount) {
  const gen = buildRsGeneratorPoly(eccCount);
  const rem = new Uint8Array(eccCount);
  for (let i = 0; i < dataBlock.length; i += 1) {
    const factor = dataBlock[i] ^ rem[0];
    for (let j = 0; j < eccCount - 1; j += 1) {
      rem[j] = rem[j + 1];
    }
    rem[eccCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccCount; j += 1) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeUtf8Bytes(text) {
  const str = String(text ?? '');
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    out[i] = encoded.charCodeAt(i);
  }
  return out;
}

function clampUtf8Bytes(bytes, maxBytes) {
  if (bytes.length <= maxBytes) return bytes;
  let end = maxBytes;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) {
    end -= 1;
  }
  return bytes.slice(0, end > 0 ? end : maxBytes);
}

function selectVersionSpec(byteLength) {
  for (let v = 1; v < VERSION_SPECS.length; v += 1) {
    if (byteLength <= VERSION_SPECS[v].maxBytes) {
      return VERSION_SPECS[v];
    }
  }
  return VERSION_SPECS[VERSION_SPECS.length - 1];
}

function buildDataCodewords(bytes, spec) {
  const bits = [];
  const pushBits = (val, width) => {
    for (let i = width - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit character count (for V1-V9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  const maxDataBits = spec.totalData * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byteVal = 0;
    for (let b = 0; b < 8; b += 1) {
      byteVal = (byteVal << 1) | bits[i + b];
    }
    codewords.push(byteVal);
  }

  let padToggle = 0;
  while (codewords.length < spec.totalData) {
    codewords.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  return new Uint8Array(codewords);
}

function interleaveCodewords(dataCodewords, spec) {
  const dataBlocks = [];
  const eccBlocks = [];
  for (let b = 0; b < spec.blocks; b += 1) {
    const start = b * spec.dataPerBlock;
    const blockData = dataCodewords.slice(start, start + spec.dataPerBlock);
    dataBlocks.push(blockData);
    eccBlocks.push(computeRsEcc(blockData, spec.eccPerBlock));
  }

  const finalBits = [];
  const pushByte = (byteVal) => {
    for (let bit = 7; bit >= 0; bit -= 1) {
      finalBits.push((byteVal >> bit) & 1);
    }
  };

  for (let i = 0; i < spec.dataPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      pushByte(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      pushByte(eccBlocks[b][i]);
    }
  }

  return finalBits;
}

function createGrid(size, fill = 0) {
  return Array.from({ length: size }, () => new Array(size).fill(fill));
}

function setFinderPattern(modules, isFunction, topRow, leftCol) {
  const size = modules.length;
  for (let dr = -1; dr <= 7; dr += 1) {
    const r = topRow + dr;
    if (r < 0 || r >= size) continue;
    for (let dc = -1; dc <= 7; dc += 1) {
      const c = leftCol + dc;
      if (c < 0 || c >= size) continue;
      const inOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      const inFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      modules[r][c] = inFinder && (inOuter || inInner) ? 1 : 0;
      isFunction[r][c] = 1;
    }
  }
}

function setAlignmentPattern(modules, isFunction, centerRow, centerCol) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      modules[centerRow + dr][centerCol + dc] = dist === 2 || dist === 0 ? 1 : 0;
      isFunction[centerRow + dr][centerCol + dc] = 1;
    }
  }
}

function computeFormatBits(eccLevelBits, maskPattern) {
  const data = ((eccLevelBits & 0x3) << 3) | (maskPattern & 0x7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return (((data << 10) | rem) ^ 0x5412) & 0x7fff;
}

function writeFormatInfo(modules, isFunction, maskPattern) {
  const size = modules.length;
  // ECC Level L = binary 01
  const fmtBits = computeFormatBits(0b01, maskPattern);

  // Copy 1: around top-left finder (bit 0 at (0,8), bit 14 at (8,0))
  for (let i = 0; i <= 5; i += 1) {
    modules[i][8] = (fmtBits >> i) & 1;
    isFunction[i][8] = 1;
  }
  modules[7][8] = (fmtBits >> 6) & 1;
  isFunction[7][8] = 1;
  modules[8][8] = (fmtBits >> 7) & 1;
  isFunction[8][8] = 1;
  modules[8][7] = (fmtBits >> 8) & 1;
  isFunction[8][7] = 1;
  for (let i = 9; i < 15; i += 1) {
    modules[8][14 - i] = (fmtBits >> i) & 1;
    isFunction[8][14 - i] = 1;
  }

  // Copy 2: top-right horizontal (bits 0..7) & bottom-left vertical (bits 8..14)
  for (let i = 0; i < 8; i += 1) {
    modules[8][size - 1 - i] = (fmtBits >> i) & 1;
    isFunction[8][size - 1 - i] = 1;
  }
  for (let i = 8; i < 15; i += 1) {
    modules[size - 15 + i][8] = (fmtBits >> i) & 1;
    isFunction[size - 15 + i][8] = 1;
  }
}

function placeFunctionPatterns(spec) {
  const size = spec.size;
  const modules = createGrid(size, 0);
  const isFunction = createGrid(size, 0);

  // 3 Finder patterns + separators
  setFinderPattern(modules, isFunction, 0, 0);
  setFinderPattern(modules, isFunction, 0, size - 7);
  setFinderPattern(modules, isFunction, size - 7, 0);

  // Alignment patterns (skip coordinates overlapping finder regions)
  for (const r of spec.align) {
    for (const c of spec.align) {
      const overlapsTopLeft = r <= 8 && c <= 8;
      const overlapsTopRight = r <= 8 && c >= size - 9;
      const overlapsBottomLeft = r >= size - 9 && c <= 8;
      if (!overlapsTopLeft && !overlapsTopRight && !overlapsBottomLeft) {
        setAlignmentPattern(modules, isFunction, r, c);
      }
    }
  }

  // Timing patterns (row 6, col 6)
  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    modules[6][i] = bit;
    isFunction[6][i] = 1;
    modules[i][6] = bit;
    isFunction[i][6] = 1;
  }

  // Dark module at (4*V + 9, 8)
  const darkRow = 4 * spec.version + 9;
  modules[darkRow][8] = 1;
  isFunction[darkRow][8] = 1;

  // Reserve format info cells before data placement
  writeFormatInfo(modules, isFunction, 0);

  return { modules, isFunction };
}

function placeDataBits(modules, isFunction, bits) {
  const size = modules.length;
  let bitIdx = 0;
  let dir = -1;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) {
      rightCol -= 1;
    }
    for (let step = 0; step < size; step += 1) {
      const r = dir === -1 ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = rightCol - dx;
        if (c < 0 || isFunction[r][c]) continue;
        modules[r][c] = bitIdx < bits.length ? bits[bitIdx] : 0;
        bitIdx += 1;
      }
    }
    dir = -dir;
  }
}

function shouldMask(maskPattern, r, c) {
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
}

function applyMask(baseModules, isFunction, maskPattern) {
  const size = baseModules.length;
  const masked = createGrid(size, 0);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const bit = baseModules[r][c];
      masked[r][c] = !isFunction[r][c] && shouldMask(maskPattern, r, c) ? bit ^ 1 : bit;
    }
  }
  writeFormatInfo(masked, isFunction, maskPattern);
  return masked;
}

function countFinderLikePenalty(line) {
  let score = 0;
  const n = line.length;
  for (let i = 0; i <= n - 7; i += 1) {
    const isPattern =
      line[i] === 1 &&
      line[i + 1] === 0 &&
      line[i + 2] === 1 &&
      line[i + 3] === 1 &&
      line[i + 4] === 1 &&
      line[i + 5] === 0 &&
      line[i + 6] === 1;
    if (!isPattern) continue;
    const leftClear = i >= 4 && !line[i - 1] && !line[i - 2] && !line[i - 3] && !line[i - 4];
    const rightClear = i + 10 < n && !line[i + 7] && !line[i + 8] && !line[i + 9] && !line[i + 10];
    if (leftClear || rightClear) {
      score += 40;
    }
  }
  return score;
}

function evaluateMaskPenalty(modules) {
  const size = modules.length;
  let penalty = 0;

  // N1: 5+ consecutive same-color modules in rows/cols + N3: 1:1:3:1:1 finder-like ratios
  for (let r = 0; r < size; r += 1) {
    let runVal = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      if (modules[r][c] === runVal) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
    penalty += countFinderLikePenalty(modules[r]);
  }

  for (let c = 0; c < size; c += 1) {
    const colArr = new Array(size);
    let runVal = modules[0][c];
    let runLen = 1;
    colArr[0] = runVal;
    for (let r = 1; r < size; r += 1) {
      const v = modules[r][c];
      colArr[r] = v;
      if (v === runVal) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runVal = v;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
    penalty += countFinderLikePenalty(colArr);
  }

  // N2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // N4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      darkCount += modules[r][c];
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

/**
 * Generate a scannable ISO/IEC 18004 QR matrix (ECC Level L, Versions 1-6, Byte mode).
 * @param {string} text
 * @returns {{ version: number, size: number, modules: number[][] }}
 */
export function generateQrMatrix(text) {
  const rawBytes = encodeUtf8Bytes(text);
  const clampedBytes = clampUtf8Bytes(rawBytes, VERSION_SPECS[VERSION_SPECS.length - 1].maxBytes);
  const spec = selectVersionSpec(clampedBytes.length);

  const dataCodewords = buildDataCodewords(clampedBytes, spec);
  const finalBits = interleaveCodewords(dataCodewords, spec);
  const { modules: baseModules, isFunction } = placeFunctionPatterns(spec);
  placeDataBits(baseModules, isFunction, finalBits);

  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestModules = null;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = applyMask(baseModules, isFunction, mask);
    const penalty = evaluateMaskPenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  return {
    version: spec.version,
    size: spec.size,
    modules: bestModules || applyMask(baseModules, isFunction, bestMask)
  };
}
