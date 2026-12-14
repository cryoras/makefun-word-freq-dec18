// Fastest Top-10 Word Frequency Sprint in Node.
//
// Reads the single /input/<id>.in file (MAKEFUN_INPUT_DIR overrides /input),
// counts lowercase ASCII words (runs of a-z separated by whitespace), and
// writes the ten most frequent to /output/<id>.out (MAKEFUN_OUTPUT_DIR
// overrides /output), "<word> <count>" per line, count descending then word
// lexicographically ascending. Fewer than ten distinct words: all of them.
//
// How it is fast:
// - One Buffer scan, no string allocated per occurrence. Words of up to 11
//   letters are packed exactly into a base-27 integer code (digits 1..26,
//   so length is recoverable and codes never collide: 27^11 < 2^53).
// - Words of 1-3 letters count straight into a direct-indexed Int32Array.
// - Words of 4-11 letters count in a small open-addressing hash table over
//   typed arrays keyed by the exact packed code (no hash-only merging).
//   Distinct such words need at least 5 input bytes each (4 letters plus a
//   separator), and the table holds at least n/3 slots, so it never fills.
// - Longer words (rare outside the long-word test) count in a Map keyed by
//   the word itself, so hash-collision word pairs and words sharing a long
//   prefix are always distinguished by their full text.
// - Top-10 selection compares counts, then a left-aligned padded code
//   (code * 27^(11-len)) whose numeric order is exactly lexicographic
//   order, so ties need no string decoding except for equal padded codes
//   (a long word versus its own 11-letter prefix, or two long words with
//   the same first 11 letters), which fall back to full string compare.
// - If a sample of the input shows very long words on average, a latin1
//   split + Map path is used instead: the regex scanner in C++ beats a
//   per-byte JS loop when almost every word is long. Both paths are exact;
//   the sample only picks the faster one.
//
// Node standard library only.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const POW27 = [1, 27, 729, 19683, 531441, 14348907, 387420489, 10460353203,
  282429536481, 7625597484987, 205891132094649, 5559060566555523];

// Length of a packed code: ranges for each length are disjoint.
function lenOf(code) {
  return code < 27 ? 1 : code < 729 ? 2 : code < 19683 ? 3 : code < 531441 ? 4
    : code < 14348907 ? 5 : code < 387420489 ? 6 : code < 10460353203 ? 7
    : code < 282429536481 ? 8 : code < 7625597484987 ? 9
    : code < 205891132094649 ? 10 : 11;
}

// Decode a left-aligned padded code back to its word (top 10 only).
function decodePadded(p) {
  let s = '';
  for (let k = 10; k >= 0; k--) {
    const d = Math.floor(p / POW27[k]) % 27;
    if (d === 0) break;
    s += String.fromCharCode(96 + d);
  }
  return s;
}

// Keeps the best ten [count, paddedCode, wordOrNull] entries, best first.
function makeSelector() {
  const top = [];
  // Negative when the candidate ranks before entry e at equal count.
  function cmpCand(padded, word, e) {
    if (padded !== e[1]) return padded < e[1] ? -1 : 1;
    const ew = e[2] !== null ? e[2] : decodePadded(e[1]);
    const cw = word !== null ? word : decodePadded(padded);
    return cw < ew ? -1 : cw > ew ? 1 : 0;
  }
  function consider(count, padded, word) {
    if (top.length === 10) {
      const last = top[9];
      if (count < last[0]) return;
      if (count === last[0] && cmpCand(padded, word, last) > 0) return;
    }
    let j = top.length;
    while (j > 0) {
      const e = top[j - 1];
      if (e[0] < count || (e[0] === count && cmpCand(padded, word, e) < 0)) j--;
      else break;
    }
    top.splice(j, 0, [count, padded, word]);
    if (top.length > 10) top.length = 10;
  }
  function result() {
    let out = '';
    for (const e of top) {
      out += (e[2] !== null ? e[2] : decodePadded(e[1])) + ' ' + e[0] + '\n';
    }
    return out;
  }
  return { top, consider, result };
}

// Main path: packed codes + typed-array hash table over the raw bytes.
function solvePacked(buf) {
  const n = buf.length;
  let cap = 1024;
  while (cap < n / 3) cap <<= 1;
  const mask = cap - 1;
  const keys = new Float64Array(cap);
  const counts = new Int32Array(cap);
  const slots = []; // occupied table slots, for the selection pass
  const small = new Int32Array(19683); // counts for 1-3 letter words by code
  const long = new Map(); // word -> [count, paddedCode of first 11 letters]
  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97 || c > 122) { i++; continue; }
    const start = i;
    let code = 0;
    let len = 0;
    while (i < n) {
      c = buf[i];
      if (c < 97 || c > 122) break;
      if (len < 11) code = code * 27 + (c - 96);
      len++;
      i++;
    }
    if (len <= 3) { small[code]++; continue; }
    if (len > 11) {
      const w = buf.toString('latin1', start, i);
      const e = long.get(w);
      if (e) e[0]++;
      else long.set(w, [1, code]);
      continue;
    }
    let idx = Math.imul(code | 0, 2654435761);
    idx ^= idx >>> 13;
    idx &= mask;
    for (;;) {
      const k = keys[idx];
      if (k === 0) { keys[idx] = code; counts[idx] = 1; slots.push(idx); break; }
      if (k === code) { counts[idx]++; break; }
      idx = (idx + 1) & mask;
    }
  }
  const sel = makeSelector();
  for (let code = 1; code < 19683; code++) {
    const count = small[code];
    if (count && (sel.top.length < 10 || count >= sel.top[9][0])) {
      sel.consider(count, code * POW27[11 - lenOf(code)], null);
    }
  }
  for (let s = 0; s < slots.length; s++) {
    const idx = slots[s];
    const count = counts[idx];
    if (sel.top.length === 10 && count < sel.top[9][0]) continue;
    const code = keys[idx];
    sel.consider(count, code * POW27[11 - lenOf(code)], null);
  }
  for (const [w, e] of long) sel.consider(e[0], e[1], w);
  return sel.result();
}

// Long-word path: latin1 split + Map. Sliced strings avoid copying each
// long word, and the regex scan runs in native code.
function solveSplit(buf) {
  const parts = buf.toString('latin1').split(/[^a-z]+/);
  const m = new Map();
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i];
    if (w) m.set(w, (m.get(w) || 0) + 1);
  }
  const top = [];
  for (const [w, count] of m) {
    if (top.length === 10) {
      const last = top[9];
      if (count < last[1] || (count === last[1] && w > last[0])) continue;
    }
    let j = top.length;
    while (j > 0 && (top[j - 1][1] < count ||
        (top[j - 1][1] === count && top[j - 1][0] > w))) j--;
    top.splice(j, 0, [w, count]);
    if (top.length > 10) top.length = 10;
  }
  let out = '';
  for (const e of top) out += e[0] + ' ' + e[1] + '\n';
  return out;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inputDir).find((f) => f.endsWith('.in'));
if (file) {
  const buf = readFileSync(inputDir + '/' + file);
  // Sample the head of the input: if words average over 16 letters, the
  // split path is faster. Correctness does not depend on the choice.
  const lim = Math.min(buf.length, 8192);
  let letters = 0;
  let words = 0;
  let inWord = false;
  for (let i = 0; i < lim; i++) {
    const c = buf[i];
    if (c >= 97 && c <= 122) {
      letters++;
      if (!inWord) { words++; inWord = true; }
    } else {
      inWord = false;
    }
  }
  const answer = words > 0 && letters / words > 16
    ? solveSplit(buf)
    : solvePacked(buf);
  const outPath = outputDir + '/' + file.slice(0, -3) + '.out';
  try {
    writeFileSync(outPath, answer);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      mkdirSync(outputDir, { recursive: true });
      writeFileSync(outPath, answer);
    } else {
      throw err;
    }
  }
}
