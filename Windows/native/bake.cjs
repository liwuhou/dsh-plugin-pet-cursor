/* Bake the same rig used by macOS for all 10 pets into per-clip vertical
   8-bit indexed PNG strips. Windows decodes strips natively via WIC with zero
   extra runtime dependencies, Node, or browser required. */
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn } = require('node:child_process');

const CAT_JS_PATH = path.resolve(__dirname, '../../Resources/cat.js');
const YARN_JS_PATH = path.resolve(__dirname, '../../Resources/yarn.js');

const EXPECTED_COATS = ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao', 'wubai'];
const EXPECTED_BUBBLES = {
  black: 'MEOW!',
  orange: 'MEOW!',
  dog: 'WOOF!',
  pug: 'ARF!',
  dachshund: 'WOOF!',
  hamster: 'SQUEAK!',
  rabbit: 'THUMP!',
  cola: 'MEOW!',
  yuanbao: 'MEOW!',
  wubai: 'MEOW!',
};

// [key, dirs, origCount, sampledCount, optional coat allowlist]
const CLIP_SPECS = [
  ['walk', 8, 24, 12],
  ['run', 8, 20, 10],
  ['idle', 8, 6, 4],
  // Keep all eight headings and the full walk/run cadence. Short gestures
  // share the tighter sampling budget so silver fur keeps its color depth.
  ['stretch', 8, 8, 4],
  ['pawLeft', 8, 15, 6],
  ['pawRight', 8, 15, 6],
  ['pawBoth', 8, 18, 6],
  ['sit', 1, 18, 8],
  ['lieDown', 1, 40, 16],
  ['sleep', 1, 36, 14],
  ['wake', 1, 26, 14],
  ['roll', 1, 26, 14],
  ['spinFall', 1, 74, 24],
  ['purr360', 1, 56, 22],
  ['loading', 1, 32, 20],
  ['meow', 1, 28, 14],
  ['dangling', 1, 24, 14],
  ['bellyPant', 1, 12, 12, ['yuanbao', 'wubai']],
];
const BALL_ORIG = 32;
const BALL_SAMPLED = 24;
const MAX_FRAMES_PER_STRIP = 48;
const CANVAS_SIZE = 600;
const CANVAS_ORIGIN = 300;
const RENDER_SCALE = 1.12;
const TAU = Math.PI * 2;
const DEFAULT_BUDGET_MB = 6.95;
const DEFAULT_AUTO_COLORS = 27;
const AUTO_FALLBACK_COLORS = [24, 22, 20, 18, 16];
const ALPHA_ERROR_WEIGHT = 0.5;
const PEAK_MEOW_FRAMES = [3, 4, 5, 6, 7, 8, 9];
const BUBBLE_GATE = {
  minWhitePx: 400,
  minDarkInkPx: 120,
  minContrast: 200,
};
const EXE_OVERHEAD_BYTES = Math.round(0.35 * 1024 * 1024);

// Precompute CRC32 table for PNG chunk encoding.
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function makeBox(entries) {
  let total = 0;
  let spr = 0, spg = 0, spb = 0, spa = 0;
  let prMin = Infinity, prMax = -Infinity;
  let pgMin = Infinity, pgMax = -Infinity;
  let pbMin = Infinity, pbMax = -Infinity;
  let paMin = Infinity, paMax = -Infinity;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const c = e.count;
    total += c;
    spr += e.pr * c;
    spg += e.pg * c;
    spb += e.pb * c;
    spa += e.pa * c;
    if (e.pr < prMin) prMin = e.pr;
    if (e.pr > prMax) prMax = e.pr;
    if (e.pg < pgMin) pgMin = e.pg;
    if (e.pg > pgMax) pgMax = e.pg;
    if (e.pb < pbMin) pbMin = e.pb;
    if (e.pb > pbMax) pbMax = e.pb;
    if (e.pa < paMin) paMin = e.pa;
    if (e.pa > paMax) paMax = e.pa;
  }
  const invTotal = 1 / (total || 1);
  const meanPr = spr * invTotal;
  const meanPg = spg * invTotal;
  const meanPb = spb * invTotal;
  const meanPa = spa * invTotal;
  let varPr = 0, varPg = 0, varPb = 0, varPa = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const c = e.count;
    const dr = e.pr - meanPr;
    const dg = e.pg - meanPg;
    const db = e.pb - meanPb;
    const da = e.pa - meanPa;
    varPr += dr * dr * c;
    varPg += dg * dg * c;
    varPb += db * db * c;
    varPa += da * da * c;
  }
  const weightedVarPa = varPa * ALPHA_ERROR_WEIGHT;
  const candidates = [
    ['pr', varPr, prMax - prMin, meanPr],
    ['pg', varPg, pgMax - pgMin, meanPg],
    ['pb', varPb, pbMax - pbMin, meanPb],
    ['pa', weightedVarPa, paMax - paMin, meanPa],
  ];
  let axis = 'pr';
  let bestVar = -1;
  let mean = meanPr;
  for (let i = 0; i < candidates.length; i++) {
    const [name, v, span, m] = candidates[i];
    if (span > 0 && v > bestVar) {
      bestVar = v;
      axis = name;
      mean = m;
    }
  }
  const sse = varPr + varPg + varPb + weightedVarPa;
  return {
    entries,
    total,
    axis,
    mean,
    sse,
    splittable: entries.length > 1 && bestVar > 0,
  };
}

function splitBoxOtsu(box) {
  const { entries, total, axis, mean } = box;
  entries.sort((x, y) => x[axis] - y[axis]);
  let leftW = 0;
  let leftSum = 0;
  let bestSplit = -1;
  let bestScore = -1;
  for (let i = 0; i < entries.length - 1; i++) {
    const e = entries[i];
    const c = e.count;
    leftW += c;
    leftSum += e[axis] * c;
    // Split strictly between unequal coordinates to avoid cutting constant plateaus.
    if (e[axis] === entries[i + 1][axis]) continue;
    const rightW = total - leftW;
    const d = leftSum - leftW * mean;
    const score = (d * d * total) / (leftW * rightW);
    if (score > bestScore) {
      bestScore = score;
      bestSplit = i + 1;
    }
  }
  return bestSplit;
}

function encodeStripPng(frames, maxColors) {
  let stripW = 0;
  let stripH = 0;
  const counts = new Map();
  let hasTransparent = false;

  for (let fi = 0; fi < frames.length; fi++) {
    const f = frames[fi];
    if (f.w > stripW) stripW = f.w;
    stripH += f.h;
    if (f.w < stripW) hasTransparent = true;
    const rgba = f.rgba;
    const px = f.w * f.h;
    for (let i = 0; i < px; i++) {
      const off = i * 4;
      const a = rgba[off + 3];
      if (a === 0) {
        hasTransparent = true;
        continue;
      }
      const key = ((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  for (let fi = 0; fi < frames.length; fi++) {
    if (frames[fi].w < stripW) {
      hasTransparent = true;
      break;
    }
  }

  const uniqueEntries = [];
  const opaqueEntries = [];
  const semiEntries = [];
  for (const [key, count] of counts.entries()) {
    const r = (key >>> 24) & 255;
    const g = (key >>> 16) & 255;
    const b = (key >>> 8) & 255;
    const a = key & 255;
    const af = a / 255;
    const entry = { key, count, r, g, b, a, pr: r * af, pg: g * af, pb: b * af, pa: a };
    uniqueEntries.push(entry);
    if (a === 255) opaqueEntries.push(entry);
    else semiEntries.push(entry);
  }

  let rawPalette;
  const keyToRawIdx = new Map();
  if (uniqueEntries.length <= maxColors) {
    rawPalette = uniqueEntries.map((e, idx) => {
      keyToRawIdx.set(e.key, idx);
      return [e.r, e.g, e.b, e.a];
    });
  } else {
    // Keep opaque colors isolated from semi-transparent anti-aliased edge pixels.
    const boxes = opaqueEntries.length > 0 && semiEntries.length > 0 && maxColors >= 2
      ? [makeBox(opaqueEntries), makeBox(semiEntries)]
      : [makeBox(uniqueEntries)];
    while (boxes.length < maxColors) {
      let bestIdx = -1;
      let bestSse = 0;
      for (let i = 0; i < boxes.length; i++) {
        if (boxes[i].splittable && boxes[i].sse > bestSse) {
          bestSse = boxes[i].sse;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      const box = boxes[bestIdx];
      const split = splitBoxOtsu(box);
      if (split < 0) {
        box.splittable = false;
        continue;
      }
      boxes.splice(bestIdx, 1, makeBox(box.entries.slice(0, split)), makeBox(box.entries.slice(split)));
    }
    rawPalette = boxes.map((box, idx) => {
      let awSum = 0, sr = 0, sg = 0, sb = 0, sa = 0;
      for (let i = 0; i < box.entries.length; i++) {
        const e = box.entries[i];
        const aw = e.a * e.count;
        awSum += aw;
        sr += e.r * aw;
        sg += e.g * aw;
        sb += e.b * aw;
        sa += aw;
        keyToRawIdx.set(e.key, idx);
      }
      const denom = awSum || 1;
      const t = box.total || 1;
      return [
        Math.min(255, Math.max(0, Math.round(sr / denom))),
        Math.min(255, Math.max(0, Math.round(sg / denom))),
        Math.min(255, Math.max(0, Math.round(sb / denom))),
        Math.min(255, Math.max(1, Math.round(sa / t))),
      ];
    });
  }

  // Reserve index 0 for exact transparent (0,0,0,0), semi-transparent next, opaque last.
  const order = rawPalette.map((_, i) => i);
  order.sort((i, j) => (rawPalette[i][3] < 255 ? 0 : 1) - (rawPalette[j][3] < 255 ? 0 : 1));
  const finalPalette = [[0, 0, 0, 0]];
  const rawToFinal = new Int32Array(rawPalette.length);
  for (let i = 0; i < order.length; i++) {
    rawToFinal[order[i]] = i + 1;
    finalPalette.push(rawPalette[order[i]]);
  }

  const plte = Buffer.alloc(finalPalette.length * 3);
  let lastAlphaIdx = hasTransparent ? 0 : -1;
  for (let i = 0; i < finalPalette.length; i++) {
    plte[i * 3] = finalPalette[i][0];
    plte[i * 3 + 1] = finalPalette[i][1];
    plte[i * 3 + 2] = finalPalette[i][2];
    if (finalPalette[i][3] < 255) lastAlphaIdx = i;
  }

  const rows = Buffer.alloc(stripH * (1 + stripW));
  const placements = new Array(frames.length);
  let curY = 0;
  for (let fi = 0; fi < frames.length; fi++) {
    const f = frames[fi];
    placements[fi] = { idx: f.idx, xOff: f.xOff, yOff: f.yOff, w: f.w, h: f.h, stripY: curY };
    const rgba = f.rgba;
    for (let y = 0; y < f.h; y++) {
      const dstRow = (curY + y) * (1 + stripW);
      rows[dstRow] = 0; // Filter 0 (None)
      const srcRow = y * f.w * 4;
      for (let x = 0; x < f.w; x++) {
        const off = srcRow + x * 4;
        const a = rgba[off + 3];
        if (a !== 0) {
          const key = ((rgba[off] << 24) | (rgba[off + 1] << 16) | (rgba[off + 2] << 8) | a) >>> 0;
          rows[dstRow + 1 + x] = rawToFinal[keyToRawIdx.get(key)];
        }
      }
    }
    curY += f.h;
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(stripW, 0);
  ihdr.writeUInt32BE(stripH, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // color type Indexed
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const chunks = [PNG_SIG, pngChunk('IHDR', ihdr), pngChunk('PLTE', plte)];
  if (lastAlphaIdx >= 0) {
    const trns = Buffer.alloc(lastAlphaIdx + 1);
    for (let i = 0; i <= lastAlphaIdx; i++) trns[i] = finalPalette[i][3];
    chunks.push(pngChunk('tRNS', trns));
  }
  chunks.push(pngChunk('IDAT', zlib.deflateSync(rows, { level: 9 })));
  chunks.push(pngChunk('IEND', Buffer.alloc(0)));
  return { png: Buffer.concat(chunks), stripW, stripH, paletteSize: finalPalette.length, placements };
}

function decodeIndexedPng(pngBuf) {
  if (pngBuf.length < 8 || !pngBuf.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Invalid PNG signature');
  }
  let pos = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 0;
  let colorType = 0;
  let plte = null;
  let trns = null;
  const idats = [];
  while (pos + 8 <= pngBuf.length) {
    const len = pngBuf.readUInt32BE(pos);
    const type = pngBuf.toString('ascii', pos + 4, pos + 8);
    const data = pngBuf.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'PLTE') {
      plte = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }
  if (bitDepth !== 8 || colorType !== 3 || !plte) {
    throw new Error(`Expected 8-bit indexed PNG, got bitDepth=${bitDepth}, colorType=${colorType}`);
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const palette = [];
  for (let i = 0; i < plte.length / 3; i++) {
    palette.push([
      plte[i * 3],
      plte[i * 3 + 1],
      plte[i * 3 + 2],
      trns && i < trns.length ? trns[i] : 255,
    ]);
  }
  const rgba = new Uint8Array(w * h * 4);
  const stride = 1 + w;
  for (let y = 0; y < h; y++) {
    const filter = raw[y * stride];
    if (filter !== 0) {
      throw new Error(`Unsupported PNG filter ${filter} at row ${y}`);
    }
    for (let x = 0; x < w; x++) {
      const p = palette[raw[y * stride + 1 + x]];
      const o = (y * w + x) * 4;
      rgba[o] = p[0];
      rgba[o + 1] = p[1];
      rgba[o + 2] = p[2];
      rgba[o + 3] = p[3];
    }
  }
  return { w, h, palette, rgba };
}

function inspectMeowBubbleFrame(rgba, imgW, frameW, frameH, stripY = 0) {
  const bandH = Math.min(37, frameH);
  const visited = new Uint8Array(frameW * bandH);
  const qx = new Int32Array(frameW * bandH);
  const qy = new Int32Array(frameW * bandH);
  let best = null;
  for (let y = 0; y < bandH; y++) {
    for (let x = 0; x < frameW; x++) {
      const idx = y * frameW + x;
      if (visited[idx]) continue;
      if (rgba[((stripY + y) * imgW + x) * 4 + 3] < 200) continue;
      let head = 0;
      let tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail++;
      visited[idx] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      const coords = [];
      while (head < tail) {
        const cx = qx[head];
        const cy = qy[head];
        head++;
        coords.push(cx, cy);
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        if (cx > 0 && !visited[cy * frameW + cx - 1] && rgba[((stripY + cy) * imgW + cx - 1) * 4 + 3] >= 200) {
          visited[cy * frameW + cx - 1] = 1;
          qx[tail] = cx - 1;
          qy[tail] = cy;
          tail++;
        }
        if (cx + 1 < frameW && !visited[cy * frameW + cx + 1] && rgba[((stripY + cy) * imgW + cx + 1) * 4 + 3] >= 200) {
          visited[cy * frameW + cx + 1] = 1;
          qx[tail] = cx + 1;
          qy[tail] = cy;
          tail++;
        }
        if (cy > 0 && !visited[(cy - 1) * frameW + cx] && rgba[((stripY + cy - 1) * imgW + cx) * 4 + 3] >= 200) {
          visited[(cy - 1) * frameW + cx] = 1;
          qx[tail] = cx;
          qy[tail] = cy - 1;
          tail++;
        }
        if (cy + 1 < bandH && !visited[(cy + 1) * frameW + cx] && rgba[((stripY + cy + 1) * imgW + cx) * 4 + 3] >= 200) {
          visited[(cy + 1) * frameW + cx] = 1;
          qx[tail] = cx;
          qy[tail] = cy + 1;
          tail++;
        }
      }
      if (!best || tail > best.size) best = { size: tail, minX, maxX, minY, maxY, coords };
    }
  }
  if (!best) {
    return { innerTotal: 0, whitePx: 0, brightPx: 0, darkInkPx: 0, bgLum: 0, inkLum: 0, contrast: 0 };
  }
  const rowMin = new Int32Array(bandH).fill(frameW);
  const rowMax = new Int32Array(bandH).fill(-1);
  for (let i = 0; i < best.coords.length; i += 2) {
    const cx = best.coords[i];
    const cy = best.coords[i + 1];
    if (cx < rowMin[cy]) rowMin[cy] = cx;
    if (cx > rowMax[cy]) rowMax[cy] = cx;
  }
  let innerTotal = 0;
  let whitePx = 0;
  let brightPx = 0;
  let darkInkPx = 0;
  let bgLumSum = 0;
  let inkLumSum = 0;
  // Inset 8px inside the connected bubble silhouette to exclude the ~3.75px outer ink border.
  for (let y = best.minY + 8; y <= best.maxY - 8; y++) {
    if (y < 0 || y >= bandH) continue;
    for (let x = rowMin[y] + 8; x <= rowMax[y] - 8; x++) {
      const o = ((stripY + y) * imgW + x) * 4;
      const r = rgba[o];
      const g = rgba[o + 1];
      const b = rgba[o + 2];
      const a = rgba[o + 3];
      if (a < 200) continue;
      innerTotal++;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (a >= 220 && lum >= 225) whitePx++;
      if (lum >= 175) {
        brightPx++;
        bgLumSum += lum;
      } else if (lum <= 80) {
        darkInkPx++;
        inkLumSum += lum;
      }
    }
  }
  const bgLum = brightPx > 0 ? bgLumSum / brightPx : 0;
  const inkLum = darkInkPx > 0 ? inkLumSum / darkInkPx : bgLum;
  const contrast = darkInkPx > 0 && brightPx > 0 ? bgLum - inkLum : 0;
  return {
    innerTotal,
    whitePx,
    brightPx,
    darkInkPx,
    bgLum: Number(bgLum.toFixed(1)),
    inkLum: Number(inkLum.toFixed(1)),
    contrast: Number(contrast.toFixed(1)),
  };
}

function assertMeowStripBubbleText(coat, pngBuf, frameEntries, options = {}) {
  const peakFrames = options.peakFrames || PEAK_MEOW_FRAMES;
  const gate = { ...BUBBLE_GATE, ...(options.gate || {}) };
  const decoded = decodeIndexedPng(pngBuf);
  const opaquePaletteCount = decoded.palette.filter((p) => p[3] === 255).length;
  let minWhitePx = Infinity;
  let minBrightPx = Infinity;
  let minDarkInkPx = Infinity;
  let minBgLum = Infinity;
  let maxInkLum = -Infinity;
  let minContrast = Infinity;
  for (const fi of peakFrames) {
    const fe = frameEntries[fi];
    if (!fe) {
      throw new Error(`Meow bubble gate failed for ${coat}: missing frame entry f=${fi}`);
    }
    const m = inspectMeowBubbleFrame(decoded.rgba, decoded.w, fe.w, fe.h, fe.stripY);
    if (
      m.whitePx < gate.minWhitePx ||
      m.darkInkPx < gate.minDarkInkPx ||
      m.contrast < gate.minContrast
    ) {
      throw new Error(
        `Meow bubble gate failed for ${coat} (${EXPECTED_BUBBLES[coat] || 'unknown'}) f=${fi}: ` +
        `whitePx=${m.whitePx} (min ${gate.minWhitePx}), darkInkPx=${m.darkInkPx} (min ${gate.minDarkInkPx}), ` +
        `contrast=${m.contrast} (min ${gate.minContrast}), bgLum=${m.bgLum}, inkLum=${m.inkLum}, opaquePal=${opaquePaletteCount}`
      );
    }
    if (m.whitePx < minWhitePx) minWhitePx = m.whitePx;
    if (m.brightPx < minBrightPx) minBrightPx = m.brightPx;
    if (m.darkInkPx < minDarkInkPx) minDarkInkPx = m.darkInkPx;
    if (m.bgLum < minBgLum) minBgLum = m.bgLum;
    if (m.inkLum > maxInkLum) maxInkLum = m.inkLum;
    if (m.contrast < minContrast) minContrast = m.contrast;
  }
  return {
    coat,
    word: EXPECTED_BUBBLES[coat] || '',
    framesChecked: peakFrames.length,
    minWhitePx,
    minBrightPx,
    minDarkInkPx,
    minBgLum,
    maxInkLum,
    minContrast,
    opaquePaletteCount,
  };
}

function verifyFramesBinMeowBubbles(framesBin, plan, options = {}) {
  const stripTableBytes = plan.totalStrips * 8;
  const results = [];
  for (const strip of plan.strips) {
    if (strip.kind !== 'coat' || strip.key !== 'meow') continue;
    const sOff = framesBin.readInt32LE(strip.stripId * 8);
    const sLen = framesBin.readInt32LE(strip.stripId * 8 + 4);
    const png = framesBin.subarray(sOff, sOff + sLen);
    const frameEntries = strip.jobs.map((job) => {
      const fBase = stripTableBytes + job.idx * 24;
      return {
        w: framesBin.readInt32LE(fBase + 8),
        h: framesBin.readInt32LE(fBase + 12),
        stripY: framesBin.readInt32LE(fBase + 20),
      };
    });
    results.push(assertMeowStripBubbleText(strip.coat, png, frameEntries, options));
  }
  return results;
}

function getBrowserCandidates(platform = process.platform, env = process.env) {
  const list = [];
  for (const key of ['CATCURSOR_BROWSER', 'CHROME_PATH', 'EDGE_PATH']) {
    if (env[key]) list.push(env[key]);
  }
  if (platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files';
    const pfx86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = env.LOCALAPPDATA || '';
    list.push(
      path.win32.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.win32.join(pfx86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ...(local ? [path.win32.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe')] : []),
      path.win32.join(pfx86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.win32.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ...(local ? [path.win32.join(local, 'Microsoft', 'Edge', 'Application', 'msedge.exe')] : []),
    );
  } else if (platform === 'darwin') {
    list.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    list.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
    );
  }
  return [...new Set(list)];
}

function findSystemBrowser(options = {}) {
  const platform = options.platform || process.platform;
  const env = options.env || process.env;
  const exists = options.existsSync || fs.existsSync;
  for (const candidate of getBrowserCandidates(platform, env)) {
    if (candidate && exists(candidate)) return candidate;
  }
  return null;
}

function buildPlan() {
  const headerLines = [];
  const strips = [];
  const coatRanges = [];
  let frameIdx = 0;
  let stripId = 0;

  for (const coat of EXPECTED_COATS) {
    const coatFrameStart = frameIdx;
    const coatStripStart = stripId;
    const optional = {};
    for (const [key, dirs, , sampledCount, only] of CLIP_SPECS) {
      if (only && !only.includes(coat)) continue;
      if (only) optional[key] = { first: frameIdx - coatFrameStart, dirs, count: sampledCount };
      headerLines.push(`constexpr Clip ${coat}_${key}{${frameIdx},${dirs},${sampledCount}};`);
      const maxDirsPerStrip = Math.max(1, Math.floor(MAX_FRAMES_PER_STRIP / sampledCount));
      const chunkDirs = dirs > 1 ? Math.min(dirs, Math.ceil(dirs / Math.ceil(dirs / maxDirsPerStrip))) : 1;
      for (let dStart = 0; dStart < dirs; dStart += chunkDirs) {
        const dEnd = Math.min(dirs, dStart + chunkDirs);
        const jobs = [];
        for (let d = dStart; d < dEnd; d++) {
          for (let f = 0; f < sampledCount; f++) {
            jobs.push({ idx: frameIdx, kind: 'coat', coat, key, dirs, d, f, n: sampledCount });
            frameIdx++;
          }
        }
        strips.push({ stripId, kind: 'coat', coat, key, jobs });
        stripId++;
      }
    }
    const coatFrameCount = frameIdx - coatFrameStart;
    coatRanges.push({
      coat,
      optional,
      frameStart: coatFrameStart,
      frameCount: coatFrameCount,
      stripStart: coatStripStart,
      stripCount: stripId - coatStripStart,
    });
  }

  const ballFrameStart = frameIdx;
  const ballStripId = stripId;
  headerLines.push(`constexpr Clip ball{${frameIdx},1,${BALL_SAMPLED}};`);
  const ballJobs = [];
  for (let f = 0; f < BALL_SAMPLED; f++) {
    ballJobs.push({ idx: frameIdx, kind: 'ball', f, n: BALL_SAMPLED });
    frameIdx++;
  }
  strips.push({ stripId, kind: 'ball', coat: 'ball', key: 'ball', jobs: ballJobs });
  stripId++;

  const totalFrames = frameIdx;
  const totalStrips = stripId;
  const coatNamesLiteral = EXPECTED_COATS.map((c) => `"${c}"`).join(',');
  const header = [
    '// Generated by Windows/native/bake.cjs - do not edit manually.',
    '#pragma once',
    `constexpr double kBakeScale = ${RENDER_SCALE};`,
    `constexpr int kCoatCount = ${EXPECTED_COATS.length};`,
    `constexpr int kCoatOffsets[kCoatCount] = {${coatRanges.map(r => r.frameStart).join(',')}};`,
    '// Optional clips use coat-relative frame indices, just like the shared black_* clips.',
    ...CLIP_SPECS.filter(spec => spec[4]).map(([key]) => {
      const entries = coatRanges.map(({ optional }) => {
        const clip = optional[key];
        return clip ? `{${clip.first},${clip.dirs},${clip.count}}` : '{0,0,0}';
      });
      return `constexpr Clip k${key[0].toUpperCase() + key.slice(1)}Clips[kCoatCount] = {${entries.join(',')}};`;
    }),
    `constexpr int kTotalStrips = ${totalStrips};`,
    `constexpr int kTotalFrames = ${totalFrames};`,
    `constexpr const char* kCoatNames[kCoatCount] = {${coatNamesLiteral}};`,
    ...headerLines,
    '',
  ].join('\n');

  return {
    strips,
    coatRanges,
    ballFrameStart,
    ballFrameCount: BALL_SAMPLED,
    ballStripId,
    totalFrames,
    totalStrips,
    header,
  };
}

function assertRigContract() {
  require(CAT_JS_PATH);
  const { CatRig, CatClips } = globalThis;
  if (!CatRig || !CatClips) throw new Error('Failed to load CatRig/CatClips from Resources/cat.js');
  const actual = Array.isArray(CatRig.COAT_LIST) ? [...CatRig.COAT_LIST] : [];
  if (JSON.stringify(actual) !== JSON.stringify(EXPECTED_COATS)) {
    throw new Error(`CatRig.COAT_LIST mismatch: got ${JSON.stringify(actual)}`);
  }
  for (const [key] of CLIP_SPECS) {
    if (!CatClips.clips || !CatClips.clips[key]) {
      throw new Error(`Missing clip CatClips.clips.${key}`);
    }
  }
  for (const coat of EXPECTED_COATS) {
    if (!CatRig.syncCoat(coat)) throw new Error(`CatRig.syncCoat('${coat}') returned false`);
    if (CatClips.animal !== CatRig.animal) {
      throw new Error(`Animal mismatch for ${coat}: CatClips.animal=${CatClips.animal}, CatRig.animal=${CatRig.animal}`);
    }
    const word = CatRig.getBubbleWord(coat, true);
    if (word !== EXPECTED_BUBBLES[coat]) {
      throw new Error(`Bubble mismatch for ${coat}: got '${word}', expected '${EXPECTED_BUBBLES[coat]}'`);
    }
  }
  return { CatRig, CatClips };
}

function parseArgs(argv) {
  let outDir = null;
  let backend = 'auto';
  let quantize = 'auto';
  let colors = null;
  let budgetMb = DEFAULT_BUDGET_MB;
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--backend=')) {
      backend = arg.slice('--backend='.length);
    } else if (arg === '--backend' && i + 1 < argv.length) {
      backend = argv[++i];
    } else if (arg.startsWith('--quantize=')) {
      quantize = arg.slice('--quantize='.length);
    } else if (arg === '--quantize' && i + 1 < argv.length) {
      quantize = argv[++i];
    } else if (arg.startsWith('--colors=')) {
      colors = Number(arg.slice('--colors='.length));
    } else if (arg === '--colors' && i + 1 < argv.length) {
      colors = Number(argv[++i]);
    } else if (arg.startsWith('--budget-mb=')) {
      budgetMb = Number(arg.slice('--budget-mb='.length));
    } else if (arg === '--budget-mb' && i + 1 < argv.length) {
      budgetMb = Number(argv[++i]);
    } else if (!arg.startsWith('--') && !outDir) {
      outDir = arg;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!['auto', 'canvas', 'browser'].includes(backend)) {
    throw new Error(`Invalid --backend: ${backend}`);
  }
  if (!['auto', 'on', 'off'].includes(quantize)) {
    throw new Error(`Invalid --quantize: ${quantize}`);
  }
  if (colors !== null && (!Number.isInteger(colors) || colors < 16 || colors > 255)) {
    throw new Error(`Invalid --colors: ${colors} (must be integer 16..255)`);
  }
  if (!Number.isFinite(budgetMb) || budgetMb <= 0) {
    throw new Error(`Invalid --budget-mb: ${budgetMb}`);
  }
  if (!dryRun && !outDir) {
    throw new Error('Usage: node bake.cjs <outDir> [--backend=auto|canvas|browser] [--quantize=auto|on|off] [--colors=27] [--budget-mb=6.95] [--dry-run]');
  }
  const initialColors = colors !== null ? colors : DEFAULT_AUTO_COLORS;
  return {
    outDir,
    backend,
    quantize,
    colors,
    initialColors,
    budgetMb,
    budgetBytes: Math.round(budgetMb * 1024 * 1024),
    dryRun,
  };
}

function cropFromImageData(fullData, size, origin, idx, label) {
  let x0 = size;
  let y0 = size;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < size; y++) {
    const row = y * size * 4;
    for (let x = 0; x < size; x++) {
      if (fullData[row + x * 4 + 3] !== 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x0 <= 0 || y0 <= 0 || x1 >= size - 1 || y1 >= size - 1 || x0 > x1 || y0 > y1) {
    throw new Error(`Clipped or blank frame (${label}): bbox=[${x0},${y0},${x1},${y1}]`);
  }
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcStart = ((y0 + y) * size + x0) * 4;
    rgba.set(fullData.subarray(srcStart, srcStart + w * 4), y * w * 4);
  }
  return { idx, xOff: x0 - origin, yOff: y0 - origin, w, h, rgba };
}

function printClipPlan(plan) {
  console.log('--- Clip Sampling Plan ---');
  console.log('clip       | dirs | orig -> sampled | frames/coat');
  let origPerCoat = 0;
  let downsampledCount = 0;
  for (const [key, dirs, origCount, sampledCount] of CLIP_SPECS) {
    origPerCoat += dirs * origCount;
    if (sampledCount < origCount) downsampledCount++;
    console.log(
      key.padEnd(10) + ' | ' +
      String(dirs).padStart(4) + ' | ' +
      String(origCount).padStart(4) + ' -> ' + String(sampledCount).padStart(7) + ' | ' +
      String(dirs * sampledCount).padStart(11)
    );
  }
  console.log(
    'ball'.padEnd(10) + ' | ' +
    '   1 | ' +
    String(BALL_ORIG).padStart(4) + ' -> ' + String(BALL_SAMPLED).padStart(7) + ' | ' +
    String(BALL_SAMPLED).padStart(11) + ' (shared)'
  );
  console.log(
    `Bake scale: ${RENDER_SCALE}x | Downsampling enabled: ${downsampledCount > 0 ? 'YES' : 'NO'} ` +
    `(up to ${origPerCoat} -> ${Math.max(...plan.coatRanges.map(r => r.frameCount))} frames/coat, ` +
    `${plan.totalFrames} total frames, ${plan.totalStrips} vertical strips, max ${MAX_FRAMES_PER_STRIP} f/strip)`
  );
}

function calcTotalBytes(plan, stripPngs) {
  const stripTableBytes = plan.totalStrips * 8;
  const frameTableBytes = plan.totalFrames * 24;
  let pngBytes = 0;
  for (let i = 0; i < stripPngs.length; i++) pngBytes += stripPngs[i].length;
  return stripTableBytes + frameTableBytes + pngBytes;
}

function encodeAllStrips(plan, rawStrips, maxColors) {
  const frameTable = new Array(plan.totalFrames);
  const stripPngs = new Array(plan.totalStrips);
  let maxW = 0;
  let maxH = 0;
  for (const strip of plan.strips) {
    const items = rawStrips[strip.stripId];
    if (!items) throw new Error(`Missing raw strip items for strip ${strip.stripId}`);
    // Preserve crisp high-contrast speech bubbles regardless of body strip color budget.
    const stripColors = strip.key === 'bellyPant' ? Math.max(maxColors, 48)
      : strip.key === 'meow' || strip.coat === 'wubai' ? Math.max(maxColors, DEFAULT_AUTO_COLORS) : maxColors;
    const encoded = encodeStripPng(items, stripColors);
    stripPngs[strip.stripId] = encoded.png;
    if (encoded.stripW > maxW) maxW = encoded.stripW;
    if (encoded.stripH > maxH) maxH = encoded.stripH;
    for (const pl of encoded.placements) {
      frameTable[pl.idx] = [pl.xOff, pl.yOff, pl.w, pl.h, strip.stripId, pl.stripY];
    }
  }
  return { frameTable, stripPngs, maxColors, maxW, maxH };
}

function quantizeWithAutoFallback(plan, rawStrips, opts) {
  let res = encodeAllStrips(plan, rawStrips, opts.initialColors);
  if (opts.colors === null && opts.quantize === 'auto') {
    for (const nextColors of AUTO_FALLBACK_COLORS) {
      const curBytes = calcTotalBytes(plan, res.stripPngs);
      if (curBytes <= opts.budgetBytes) break;
      if (nextColors >= res.maxColors) continue;
      console.log(
        `Strip atlas at ${res.maxColors} colors exceeded budget ` +
        `(${(curBytes / 1048576).toFixed(2)} MiB > ${opts.budgetMb.toFixed(2)} MiB); ` +
        `re-encoding at ${nextColors} colors...`
      );
      res = encodeAllStrips(plan, rawStrips, nextColors);
    }
  }
  return res;
}

// At pure profile only the near lens is visible. Its centre follows the
// shortened eye line, but its arm stays perpendicular to projected skull up.
function collectSockets(s, coat) {
  const sockets = CatAccessories.resolveSockets(s, coat);
  const eyes = sockets.eyes;
  if (Math.abs(Math.round(eyes.yaw * 4 / Math.PI)) === 2) {
    const right = CatRig.project(s.headAxes.x);
    const up = CatRig.project(s.headAxes.y);
    const unit = Math.hypot(right.x, right.y, right.depth);
    const shift = -Math.sign(eyes.yaw) * 9 * eyes.scale / unit;
    eyes.x += shift * right.x;
    eyes.y += shift * right.y;
    eyes.angle = Math.atan2(up.x, -up.y);
  }
  return sockets;
}

// Executed unchanged by both the Canvas and the browser backend. A scarf
// sprite stores rear and front in two vertically stacked cells, one pivot.
function renderAccessories(ctx, size, origin, scale, crop) {
  const items = [];
  for (const id of ['santaHat', 'crown', 'sunglasses', 'bowtie', 'scarf']) {
    for (let d = 0; d < 8; d++) {
      const layers = (id === 'scarf' ? ['back', 'front'] : ['both']).map(layer => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.translate(origin, origin);
        CatAccessories.drawStandalone(ctx, id, d * Math.PI / 4, scale, layer);
        ctx.restore();
        return crop(items.length, id + ':' + d);
      });
      const xOff = Math.min(...layers.map(l => l.xOff));
      const yOff = Math.min(...layers.map(l => l.yOff));
      const w = Math.max(...layers.map(l => l.xOff + l.w)) - xOff;
      const h = Math.max(...layers.map(l => l.yOff + l.h)) - yOff;
      const rgba = new Uint8Array(w * h * layers.length * 4);
      layers.forEach((l, i) => {
        for (let y = 0; y < l.h; y++) {
          rgba.set(l.rgba.subarray(y * l.w * 4, (y + 1) * l.w * 4),
            ((i * h + y + l.yOff - yOff) * w + l.xOff - xOff) * 4);
        }
      });
      items.push({ idx: items.length, xOff, yOff, w, h: h * layers.length, rgba });
    }
  }
  return items;
}

function encodeAccessories(plan, sockets, sprites) {
  if (sprites.length !== 40 || sockets.length !== plan.ballFrameStart) throw Error('Incomplete accessories');
  // ACC1, uint16 version, flags (split scarf), uint32 frameCount, spriteCount.
  const index = 16 + plan.totalFrames * 24;
  const header = Buffer.alloc(index + sprites.length * 16);
  header.write('ACC1');
  header.writeUInt16LE(1, 4);
  header.writeUInt16LE(1, 6);
  header.writeUInt32LE(plan.totalFrames, 8);
  header.writeUInt32LE(sprites.length, 12);
  for (let i = 0; i < sockets.length; i++) {
    ['head', 'eyes', 'neck'].forEach((slot, j) => {
      const { x, y, angle, scale, visible, inFront, yaw } = sockets[i][slot];
      if (![x, y, angle, scale, yaw].every(Number.isFinite) || scale <= 0) throw Error('Invalid socket ' + i);
      const offset = 16 + i * 24 + j * 8;
      header.writeInt16LE(Math.round(x * RENDER_SCALE), offset);
      header.writeInt16LE(Math.round(y * RENDER_SCALE), offset + 2);
      header.writeInt16LE(Math.round(angle * 1800 / Math.PI), offset + 4);
      header.writeUInt8(Math.round(scale * 64), offset + 6);
      const dir = Math.round(yaw * 4 / Math.PI) & 7;
      header.writeUInt8((visible ? 1 : 0) | (inFront ? 2 : 0) | (dir << 2), offset + 7);
    });
  }
  let pos = header.length;
  const pngs = sprites.map((sprite, i) => {
    const { png } = encodeStripPng([sprite], 48);
    const off = index + i * 16;
    header.writeUInt32LE(pos, off);
    header.writeUInt32LE(png.length, off + 4);
    header.writeInt16LE(sprite.xOff, off + 8);
    header.writeInt16LE(sprite.yOff, off + 10);
    header.writeUInt16LE(sprite.w, off + 12);
    header.writeUInt16LE(sprite.h, off + 14);
    pos += png.length;
    return png;
  });
  return Buffer.concat([header, ...pngs]);
}

function bakeWithCanvas(canvasMod, plan, opts, rigInfo) {
  const { createCanvas } = canvasMod;
  const { CatRig, CatClips } = rigInfo;
  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = canvas.getContext('2d');
  const yarn = Function(fs.readFileSync(YARN_JS_PATH, 'utf8') + ';return createYarn()')();
  yarn.bounds(-500, 1000, -500, 500, 1, true);
  yarn.b.x = yarn.b.z = 0;

  const rawStrips = new Array(plan.totalStrips);
  const sockets = [];
  for (const strip of plan.strips) {
    const rendered = new Array(strip.jobs.length);
    for (let i = 0; i < strip.jobs.length; i++) {
      const job = strip.jobs[i];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.save();
      ctx.translate(CANVAS_ORIGIN, CANVAS_ORIGIN);
      ctx.scale(RENDER_SCALE, RENDER_SCALE);
      if (job.kind === 'coat') {
        if (!CatRig.syncCoat(job.coat)) throw new Error(`syncCoat failed: ${job.coat}`);
        if (CatClips.animal !== CatRig.animal) {
          throw new Error(`CatClips.animal drift for ${job.coat}: ${CatClips.animal} != ${CatRig.animal}`);
        }
        const c = CatClips.clips[job.key];
        const yaw = job.dirs === 1 ? -Math.PI / 4 : (TAU * job.d) / job.dirs;
        const t = job.f / (c.loop ? job.n : Math.max(1, job.n - 1));
        const pose = job.key === 'stretch' ? CatClips.stretchAt(t, 24) : c.pose(t, yaw);
        pose.root.yaw += yaw;
        if (job.key === 'sleep' || job.key === 'dangling') pose.fx.phase = t;
        sockets[job.idx] = collectSockets(CatRig.draw(ctx, pose, { coat: job.coat }), job.coat);
      } else {
        const b = yarn.b;
        yarn.carry(b.x + (TAU * b.r) / job.n, 0, 1 / 60);
        b.x = 0;
        b.tail.forEach((p, idxTail) => {
          p.x = idxTail * 3.4;
          p.z = 7 * Math.sin(idxTail * 0.62 + (TAU * job.f) / job.n);
        });
        yarn.draw(ctx);
      }
      ctx.restore();
      const img = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
      const label = job.kind === 'coat' ? `${job.coat}_${job.key}_d${job.d}_f${job.f}` : `ball_f${job.f}`;
      rendered[i] = cropFromImageData(img, CANVAS_SIZE, CANVAS_ORIGIN, job.idx, label);
    }
    rawStrips[strip.stripId] = rendered;
  }
  const sprites = renderAccessories(ctx, CANVAS_SIZE, CANVAS_ORIGIN, RENDER_SCALE, (idx, label) =>
    cropFromImageData(ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data, CANVAS_SIZE, CANVAS_ORIGIN, idx, label));
  return { ...quantizeWithAutoFallback(plan, rawStrips, opts), accessories: encodeAccessories(plan, sockets, sprites) };
}

function buildBrowserHtml(catJs, yarnJs, plan) {
  const safeCat = catJs.replace(/<\/script/gi, '<\\/script');
  const safeYarn = yarnJs.replace(/<\/script/gi, '<\\/script');
  const cfg = {
    expectedCoats: EXPECTED_COATS,
    expectedBubbles: EXPECTED_BUBBLES,
    strips: plan.strips,
    ballCount: BALL_SAMPLED,
    canvasSize: CANVAS_SIZE,
    origin: CANVAS_ORIGIN,
    scale: RENDER_SCALE,
  };
  return `<!doctype html><html><head><meta charset="utf-8"><title>bake</title></head><body>
<canvas id="c" width="${CANVAS_SIZE}" height="${CANVAS_SIZE}"></canvas>
<script>${safeCat}</script>
<script>${safeYarn}</script>
<script>
(async () => {
  const CFG = ${JSON.stringify(cfg)};
  const sockets = [];
  ${collectSockets.toString()}
  ${renderAccessories.toString()}
  const TAU = Math.PI * 2;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  async function postJson(url, obj) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(obj),
    });
    if (!res.ok) throw new Error(url + ' failed: ' + res.status);
    return res.json();
  }

  function packStrip(stripId, items) {
    let total = 8;
    for (const it of items) total += 20 + it.rgba.length;
    const buf = new Uint8Array(total);
    const dv = new DataView(buf.buffer);
    dv.setInt32(0, stripId, true);
    dv.setUint32(4, items.length, true);
    let pos = 8;
    for (const it of items) {
      dv.setInt32(pos, it.idx, true);
      dv.setInt32(pos + 4, it.xOff, true);
      dv.setInt32(pos + 8, it.yOff, true);
      dv.setInt32(pos + 12, it.w, true);
      dv.setInt32(pos + 16, it.h, true);
      pos += 20;
      buf.set(it.rgba, pos);
      pos += it.rgba.length;
    }
    return buf;
  }

  function crop(idx, label) {
    const full = ctx.getImageData(0, 0, CFG.canvasSize, CFG.canvasSize).data;
    const S = CFG.canvasSize;
    let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let y = 0; y < S; y++) {
      const row = y * S * 4;
      for (let x = 0; x < S; x++) {
        if (full[row + x * 4 + 3] !== 0) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x0 <= 0 || y0 <= 0 || x1 >= S - 1 || y1 >= S - 1 || x0 > x1 || y0 > y1) {
      throw new Error('Clipped or blank frame (' + label + '): ' + [x0, y0, x1, y1].join(','));
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const s = ((y0 + y) * S + x0) * 4;
      rgba.set(full.subarray(s, s + w * 4), y * w * 4);
    }
    return { idx, xOff: x0 - CFG.origin, yOff: y0 - CFG.origin, w, h, rgba };
  }

  try {
    const actual = Array.isArray(CatRig.COAT_LIST) ? [...CatRig.COAT_LIST] : [];
    if (JSON.stringify(actual) !== JSON.stringify(CFG.expectedCoats)) {
      throw new Error('CatRig.COAT_LIST mismatch: ' + JSON.stringify(actual));
    }
    const yarn = createYarn();
    yarn.bounds(-500, 1000, -500, 500, 1, true);
    yarn.b.x = yarn.b.z = 0;

    for (const strip of CFG.strips) {
      const items = [];
      for (const job of strip.jobs) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, CFG.canvasSize, CFG.canvasSize);
        ctx.save();
        ctx.translate(CFG.origin, CFG.origin);
        ctx.scale(CFG.scale, CFG.scale);
        let label;
        if (job.kind === 'coat') {
          if (!CatRig.syncCoat(job.coat)) throw new Error('syncCoat failed: ' + job.coat);
          if (CatClips.animal !== CatRig.animal) {
            throw new Error('animal mismatch for ' + job.coat + ': ' + CatClips.animal + ' != ' + CatRig.animal);
          }
          if (CatRig.getBubbleWord(job.coat, true) !== CFG.expectedBubbles[job.coat]) {
            throw new Error('bubble mismatch for ' + job.coat);
          }
          const c = CatClips.clips[job.key];
          const yaw = job.dirs === 1 ? -Math.PI / 4 : (TAU * job.d) / job.dirs;
          const t = job.f / (c.loop ? job.n : Math.max(1, job.n - 1));
          const pose = job.key === 'stretch' ? CatClips.stretchAt(t, 24) : c.pose(t, yaw);
          pose.root.yaw += yaw;
          if (job.key === 'sleep' || job.key === 'dangling') pose.fx.phase = t;
          sockets[job.idx] = collectSockets(CatRig.draw(ctx, pose, { coat: job.coat }), job.coat);
          label = job.coat + '_' + job.key + '_d' + job.d + '_f' + job.f;
        } else {
          const b = yarn.b;
          yarn.carry(b.x + (TAU * b.r) / job.n, 0, 1 / 60);
          b.x = 0;
          b.tail.forEach((p, idxTail) => {
            p.x = idxTail * 3.4;
            p.z = 7 * Math.sin(idxTail * 0.62 + (TAU * job.f) / job.n);
          });
          yarn.draw(ctx);
          label = 'ball_f' + job.f;
        }
        ctx.restore();
        items.push(crop(job.idx, label));
      }
      const res = await fetch('/strip', { method: 'POST', body: packStrip(strip.stripId, items) });
      if (!res.ok) throw new Error('/strip failed: ' + res.status);
    }
    const sprites = renderAccessories(ctx, CFG.canvasSize, CFG.origin, CFG.scale, crop);
    await fetch('/sprites', { method: 'POST', body: packStrip(-1, sprites) });
    await postJson('/done', { strips: CFG.strips.length, sockets });
  } catch (err) {
    await postJson('/error', { message: String(err && err.stack ? err.stack : err) }).catch(() => {});
  }
})();
</script></body></html>`;
}

function unpackStrip(buf) {
  const stripId = buf.readInt32LE(0);
  const count = buf.readUInt32LE(4);
  const items = new Array(count);
  let pos = 8;
  for (let i = 0; i < count; i++) {
    const idx = buf.readInt32LE(pos);
    const xOff = buf.readInt32LE(pos + 4);
    const yOff = buf.readInt32LE(pos + 8);
    const w = buf.readInt32LE(pos + 12);
    const h = buf.readInt32LE(pos + 16);
    pos += 20;
    const byteLen = w * h * 4;
    const rgba = buf.subarray(pos, pos + byteLen);
    pos += byteLen;
    items[i] = { idx, xOff, yOff, w, h, rgba };
  }
  return { stripId, items };
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function captureBrowserStrips(browserPath, plan) {
  const catJs = fs.readFileSync(CAT_JS_PATH, 'utf8');
  const yarnJs = fs.readFileSync(YARN_JS_PATH, 'utf8');
  const html = buildBrowserHtml(catJs, yarnJs, plan);
  const rawStrips = new Array(plan.totalStrips);
  let receivedStrips = 0;
  let sprites, sockets;
  let resolveDone;
  let rejectDone;
  const donePromise = new Promise((res, rej) => {
    resolveDone = res;
    rejectDone = rej;
  });

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      if (req.method === 'POST' && req.url === '/strip') {
        const body = await readRequestBody(req);
        const { stripId, items } = unpackStrip(body);
        rawStrips[stripId] = items;
        receivedStrips++;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.method === 'POST' && req.url === '/error') {
        const body = await readRequestBody(req);
        const parsed = JSON.parse(body.toString('utf8'));
        res.writeHead(200);
        res.end('{}');
        rejectDone(new Error(`Browser baker error: ${parsed.message}`));
        return;
      }
      if (req.method === 'POST' && req.url === '/sprites') {
        sprites = unpackStrip(await readRequestBody(req)).items;
        res.end('{}');
        return;
      }
      if (req.method === 'POST' && req.url === '/done') {
        sockets = JSON.parse((await readRequestBody(req)).toString()).sockets;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        resolveDone();
        return;
      }
      res.writeHead(404);
      res.end('not found');
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
      rejectDone(err);
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catcursor-bake-'));
  let child = null;
  let finished = false;
  let timer = null;
  try {
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--disable-component-update',
      '--mute-audio',
      '--hide-scrollbars',
      '--window-size=640,640',
      `--user-data-dir=${profileDir}`,
      `http://127.0.0.1:${port}/`,
    ];
    child = spawn(browserPath, args, { stdio: 'ignore', windowsHide: true });
    child.on('error', (err) => {
      if (!finished) rejectDone(new Error(`Failed to launch browser ${browserPath}: ${err.message}`));
    });
    child.on('exit', (code, signal) => {
      if (!finished) {
        rejectDone(new Error(`Browser exited early (code=${code}, signal=${signal}, strips=${receivedStrips}/${plan.totalStrips})`));
      }
    });
    timer = setTimeout(() => {
      if (!finished) rejectDone(new Error(`Browser bake timed out after 300s (strips=${receivedStrips}/${plan.totalStrips})`));
    }, 300000);
    await donePromise;
    finished = true;
    if (receivedStrips !== plan.totalStrips) {
      throw new Error(`Incomplete strip set: received=${receivedStrips}, expected=${plan.totalStrips}`);
    }
    return { rawStrips, sprites, sockets };
  } finally {
    finished = true;
    if (timer) clearTimeout(timer);
    if (child && !child.killed) {
      try { child.kill(); } catch {}
    }
    await new Promise((resolve) => server.close(() => resolve()));
    try {
      fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {}
  }
}

async function bakeWithBrowser(browserPath, plan, opts) {
  const { rawStrips, sprites, sockets } = await captureBrowserStrips(browserPath, plan);
  return { ...quantizeWithAutoFallback(plan, rawStrips, opts), accessories: encodeAccessories(plan, sockets, sprites) };
}

function writeAndReport(outDir, plan, res, opts, CatRig) {
  const { frameTable, stripPngs, maxColors, maxW, maxH } = res;
  const stripTableBytes = plan.totalStrips * 8;
  const frameTableBytes = plan.totalFrames * 24;
  const stripBuf = Buffer.alloc(stripTableBytes);
  const frameBuf = Buffer.alloc(frameTableBytes);

  let offset = stripTableBytes + frameTableBytes;
  for (let i = 0; i < plan.totalStrips; i++) {
    const png = stripPngs[i];
    if (!png) throw new Error(`Missing strip PNG ${i}`);
    stripBuf.writeInt32LE(offset, i * 8);
    stripBuf.writeInt32LE(png.length, i * 8 + 4);
    offset += png.length;
  }
  for (let i = 0; i < plan.totalFrames; i++) {
    const row = frameTable[i];
    if (!row) throw new Error(`Missing frame entry ${i}`);
    for (let j = 0; j < 6; j++) frameBuf.writeInt32LE(row[j], i * 24 + j * 4);
  }

  const totalBytes = offset;
  const framesBin = Buffer.concat([stripBuf, frameBuf, ...stripPngs]);
  if (framesBin.length !== totalBytes) {
    throw new Error(`frames.bin length mismatch: ${framesBin.length} != ${totalBytes}`);
  }

  const bubbleResults = verifyFramesBinMeowBubbles(framesBin, plan);
  console.log('--- Meow Bubble Verification ---');
  console.log('coat       | word    | minWhite | minBright | minDark | minBgL | maxInL | minCtr | opq | status');
  for (const br of bubbleResults) {
    console.log(
      `${br.coat.padEnd(10)} | ${br.word.padEnd(7)} | ${String(br.minWhitePx).padStart(8)} | ` +
      `${String(br.minBrightPx).padStart(9)} | ${String(br.minDarkInkPx).padStart(7)} | ` +
      `${String(br.minBgLum).padStart(6)} | ${String(br.maxInkLum).padStart(6)} | ` +
      `${String(br.minContrast).padStart(6)} | ${String(br.opaquePaletteCount).padStart(3)} | PASS`
    );
  }

  console.log('--- Per-Coat Summary ---');
  for (const r of plan.coatRanges) {
    let bytes = 0;
    for (let s = r.stripStart; s < r.stripStart + r.stripCount; s++) bytes += stripPngs[s].length;
    const bubble = CatRig.getBubbleWord(r.coat, true);
    console.log(
      `coat=${r.coat.padEnd(9)} bubble=${bubble.padEnd(7)} frames=${r.frameCount} strips=${String(r.stripCount).padStart(2)} ` +
      `payload=${bytes} B (${(bytes / 1048576).toFixed(2)} MiB)`
    );
  }
  const ballBytes = stripPngs[plan.ballStripId].length;
  const estExeBytes = totalBytes + EXE_OVERHEAD_BYTES;
  console.log(
    `ball            frames=${plan.ballFrameCount}  strips= 1 payload=${ballBytes} B (${(ballBytes / 1048576).toFixed(2)} MiB)`
  );
  console.log(
    `index tables    strips=${stripTableBytes} B + frames=${frameTableBytes} B ` +
    `(${((stripTableBytes + frameTableBytes) / 1048576).toFixed(2)} MiB)`
  );
  console.log(
    `Strip atlas:    ${plan.totalStrips} PNG strips, maxDims=${maxW}x${maxH}, ` +
    `paletteQuantize=YES (maxColors=${maxColors} + transparent index 0, zlib level 9)`
  );
  console.log(
    `TOTAL frames.bin: ${totalBytes} B (${(totalBytes / 1048576).toFixed(2)} MiB), ` +
    `est. CatCursor.exe=${(estExeBytes / 1048576).toFixed(2)} MiB, ` +
    `budget=${opts.budgetMb.toFixed(2)} MiB`
  );

  if (totalBytes > opts.budgetBytes) {
    throw new Error(
      `Baked payload ${totalBytes} B (${(totalBytes / 1048576).toFixed(2)} MiB) ` +
      `exceeds budget ${opts.budgetBytes} B (${opts.budgetMb.toFixed(2)} MiB)`
    );
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'accessories.bin'), res.accessories);
  console.log('ACC1 accessories.bin:', res.accessories.length, 'bytes');
  fs.writeFileSync(path.join(outDir, 'frames.bin'), framesBin);
  fs.writeFileSync(path.join(outDir, 'clips.h'), plan.header);
  console.log(`BUDGET PASS: wrote ${path.join(outDir, 'frames.bin')} and ${path.join(outDir, 'clips.h')}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const rigInfo = assertRigContract();
  const plan = buildPlan();
  printClipPlan(plan);

  let canvasMod = null;
  if (opts.backend === 'auto' || opts.backend === 'canvas') {
    try {
      canvasMod = require('@napi-rs/canvas');
    } catch (err) {
      if (opts.backend === 'canvas') {
        throw new Error(`--backend=canvas requested but @napi-rs/canvas failed to load: ${err.message}`);
      }
    }
  }
  const browserPath = !canvasMod ? findSystemBrowser() : null;
  if (opts.backend === 'browser' && !browserPath) {
    throw new Error(
      `--backend=browser requested but no Chrome/Edge found. Checked:\n  ${getBrowserCandidates().join('\n  ')}`
    );
  }
  const selectedBackend = canvasMod ? 'canvas (@napi-rs/canvas)' : browserPath ? `browser (${browserPath})` : 'none';
  console.log(`Backend: ${selectedBackend} | paletteQuantize=YES (initialColors=${opts.initialColors}, zlib=9)`);

  if (opts.dryRun) {
    console.log('DRY RUN PASS: rig assertions, 10-coat strip plan, and backend detection verified.');
    return;
  }
  if (!canvasMod && !browserPath) {
    throw new Error(
      `No rendering backend available (neither @napi-rs/canvas nor system Chrome/Edge). Checked:\n  ${getBrowserCandidates().join('\n  ')}`
    );
  }

  const result = canvasMod
    ? bakeWithCanvas(canvasMod, plan, opts, rigInfo)
    : await bakeWithBrowser(browserPath, plan, opts);
  writeAndReport(opts.outDir, plan, result, opts, rigInfo.CatRig);
}

module.exports = {
  EXPECTED_COATS,
  EXPECTED_BUBBLES,
  CLIP_SPECS,
  RENDER_SCALE,
  DEFAULT_AUTO_COLORS,
  AUTO_FALLBACK_COLORS,
  PEAK_MEOW_FRAMES,
  BUBBLE_GATE,
  getBrowserCandidates,
  findSystemBrowser,
  buildPlan,
  assertRigContract,
  encodeStripPng,
  encodeAccessories,
  renderAccessories,
  decodeIndexedPng,
  inspectMeowBubbleFrame,
  assertMeowStripBubbleText,
  verifyFramesBinMeowBubbles,
};

if (require.main === module) {
  main().catch((err) => {
    console.error(err && err.stack ? err.stack : err);
    process.exit(1);
  });
}
