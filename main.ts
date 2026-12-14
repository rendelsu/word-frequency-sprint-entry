import fs from "fs";

process.umask(0o022);

const inDir = process.env.MAKEFUN_INPUT_DIR || process.env.INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || "/output";

// Offset of each word length in the packed-key space: a word of length L
// (1..11) packs to OFF[L] + its base-26 value, which is unique per word
// and stays below 2^53, so a number key identifies the whole word.
const OFF = [0, 0];
let pow26 = 26;
for (let len = 2; len <= 12; len++) {
  OFF[len] = OFF[len - 1] + pow26;
  pow26 *= 26;
}

const names = fs.readdirSync(inDir);
let inName = names[0];
for (let k = 0; k < names.length; k++) {
  if (names[k].endsWith(".in")) {
    inName = names[k];
    break;
  }
}
const buf = fs.readFileSync(inDir + "/" + inName);
const n = buf.length;

// Open-addressing table over the packed keys: one probe sequence per
// word instead of a Map get plus set. The stored key is the packed word
// plus one (zero marks an empty slot), and probes compare the whole
// packed key, so hash collisions never merge different words.
let cap = 65536;
let mask = cap - 1;
let distinct = 0;
let keys = new Float64Array(cap);
let cnts = new Uint32Array(cap);
let hashes = new Int32Array(cap);
let slots = [];
// Words of up to three letters count directly by packed key.
const direct = new Uint32Array(18278);
// Words over eleven letters live in their own table keyed by a
// representative offset into the input; identity is the full byte
// comparison against that representative, never the hash alone.
let lcap = 4096;
let lmask = lcap - 1;
let ldistinct = 0;
let lstart = new Int32Array(lcap).fill(-1);
let llen = new Int32Array(lcap);
let lcnts = new Uint32Array(lcap);
let lhash = new Int32Array(lcap);
let lslots = [];

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) {
    i++;
    continue;
  }
  const start = i;
  let enc = 0;
  let h = 0;
  while (i < n) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    enc = enc * 26 + (c - 97);
    h = Math.imul(h ^ c, 2654435761);
    i++;
  }
  const len = i - start;
  if (len <= 3) {
    direct[enc + OFF[len]]++;
    continue;
  }
  if (len > 11) {
    let idx = h & lmask;
    for (;;) {
      const st = lstart[idx];
      if (st < 0) {
        lstart[idx] = start;
        llen[idx] = len;
        lcnts[idx] = 1;
        lhash[idx] = h;
        lslots.push(idx);
        ldistinct++;
        if (ldistinct * 2 > lcap) {
          const oldStart = lstart;
          const oldLen = llen;
          const oldCnts = lcnts;
          const oldHash = lhash;
          lcap *= 2;
          lmask = lcap - 1;
          lstart = new Int32Array(lcap).fill(-1);
          llen = new Int32Array(lcap);
          lcnts = new Uint32Array(lcap);
          lhash = new Int32Array(lcap);
          lslots = [];
          for (let j = 0; j < oldStart.length; j++) {
            if (oldStart[j] >= 0) {
              let x = oldHash[j] & lmask;
              while (lstart[x] >= 0) x = (x + 1) & lmask;
              lstart[x] = oldStart[j];
              llen[x] = oldLen[j];
              lcnts[x] = oldCnts[j];
              lhash[x] = oldHash[j];
              lslots.push(x);
            }
          }
        }
        break;
      }
      if (lhash[idx] === h && llen[idx] === len &&
          buf.compare(buf, start, i, st, st + len) === 0) {
        lcnts[idx]++;
        break;
      }
      idx = (idx + 1) & lmask;
    }
    continue;
  }
  const key = enc + OFF[len] + 1;
  let idx = h & mask;
  for (;;) {
    const k = keys[idx];
    if (k === key) {
      cnts[idx]++;
      break;
    }
    if (k === 0) {
      keys[idx] = key;
      cnts[idx] = 1;
      hashes[idx] = h;
      slots.push(idx);
      distinct++;
      if (distinct * 2 > cap) {
        const oldKeys = keys;
        const oldCnts = cnts;
        const oldHashes = hashes;
        cap *= 2;
        mask = cap - 1;
        keys = new Float64Array(cap);
        cnts = new Uint32Array(cap);
        hashes = new Int32Array(cap);
        slots = [];
        for (let j = 0; j < oldKeys.length; j++) {
          const kk = oldKeys[j];
          if (kk !== 0) {
            let x = oldHashes[j] & mask;
            while (keys[x] !== 0) x = (x + 1) & mask;
            keys[x] = kk;
            cnts[x] = oldCnts[j];
            hashes[x] = oldHashes[j];
            slots.push(x);
          }
        }
      }
      break;
    }
    idx = (idx + 1) & mask;
  }
}

function decode(key) {
  let len = 1;
  while (key >= OFF[len + 1]) len++;
  let v = key - OFF[len];
  const codes = new Array(len);
  for (let k = len - 1; k >= 0; k--) {
    codes[k] = 97 + (v % 26);
    v = Math.floor(v / 26);
  }
  return String.fromCharCode.apply(null, codes);
}

// Threshold count: the 10th highest count among distinct words (or the
// smallest count when there are fewer than ten distinct words).
const topCounts = [];
function noteCount(cnt) {
  if (topCounts.length === 10 && cnt <= topCounts[9]) return;
  let k = topCounts.length < 10 ? topCounts.length : 9;
  while (k > 0 && topCounts[k - 1] < cnt) {
    topCounts[k] = topCounts[k - 1];
    k--;
  }
  topCounts[k] = cnt;
}
for (let j = 0; j < direct.length; j++) {
  if (direct[j] > 0) noteCount(direct[j]);
}
for (let j = 0; j < slots.length; j++) noteCount(cnts[slots[j]]);
for (let j = 0; j < lslots.length; j++) noteCount(lcnts[lslots[j]]);

let out = "";
if (topCounts.length > 0) {
  const threshold = topCounts[topCounts.length - 1];
  const greater = [];

  for (let j = 0; j < direct.length; j++) {
    if (direct[j] > threshold) greater.push([decode(j), direct[j]]);
  }
  for (let j = 0; j < slots.length; j++) {
    const slot = slots[j];
    if (cnts[slot] > threshold) greater.push([decode(keys[slot] - 1), cnts[slot]]);
  }
  for (let j = 0; j < lslots.length; j++) {
    const slot = lslots[j];
    if (lcnts[slot] > threshold) {
      greater.push([buf.toString("latin1", lstart[slot], lstart[slot] + llen[slot]), lcnts[slot]]);
    }
  }
  greater.sort(function (a, b) {
    if (a[1] !== b[1]) return b[1] - a[1];
    return a[0] < b[0] ? -1 : 1;
  });

  // Keep only the lexicographically smallest tied words that can still
  // take a place, instead of sorting every word tied at the threshold.
  const need = 10 - greater.length;
  const tied = [];
  function considerTied(word) {
    if (tied.length === need && word >= tied[need - 1]) return;
    let k = tied.length < need ? tied.length : need - 1;
    while (k > 0 && tied[k - 1] > word) {
      tied[k] = tied[k - 1];
      k--;
    }
    tied[k] = word;
  }
  for (let j = 0; j < direct.length; j++) {
    if (direct[j] === threshold) considerTied(decode(j));
  }
  for (let j = 0; j < slots.length; j++) {
    const slot = slots[j];
    if (cnts[slot] === threshold) considerTied(decode(keys[slot] - 1));
  }
  for (let j = 0; j < lslots.length; j++) {
    const slot = lslots[j];
    if (lcnts[slot] === threshold) {
      considerTied(buf.toString("latin1", lstart[slot], lstart[slot] + llen[slot]));
    }
  }

  const lines = [];
  for (let k = 0; k < greater.length; k++) {
    lines.push(greater[k][0] + " " + greater[k][1]);
  }
  for (let k = 0; k < tied.length; k++) {
    lines.push(tied[k] + " " + threshold);
  }
  out = lines.join("\n") + "\n";
}

fs.mkdirSync(outDir, { recursive: true, mode: 0o755 });
const outName = inName.endsWith(".in") ? inName.slice(0, -3) + ".out" : inName + ".out";
fs.writeFileSync(outDir + "/" + outName, out, { mode: 0o644 });
