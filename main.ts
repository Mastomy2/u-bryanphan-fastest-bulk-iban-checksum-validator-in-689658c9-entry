// Bulk IBAN checksum validator: one byte pass over the input buffer.
// Spaces are skipped and a-z is folded through the value table, so no
// per-line string is ever built. The body (characters from the fifth on)
// accumulates its decimal expansion with the mod-97 reduction deferred
// until the accumulator nears the exact-integer limit of a double; the
// four head characters are applied last, scaled by 10^6 (their expansion
// is letter, letter, digit, digit = six decimal digits, 10^6 = 27 mod 97).
// A line that is already known invalid (bad byte, letter in the check
// digits, a 35th character, fewer than two leading letters) is skipped
// with the native newline search instead of being walked byte by byte.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Byte -> value: digit 0-9, letter (either case) 10-35, anything else -1.
const VAL = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) VAL[48 + i] = i;
for (let i = 0; i < 26; i++) VAL[65 + i] = VAL[97 + i] = 10 + i;
// Body bytes pack the decimal multiplier and the value into one entry
// (multiplier in the high bits, value in the low six), so the hot loop
// needs no digit-versus-letter branch; 0 marks a byte that ends validity.
const PACK = new Int16Array(256);
for (let i = 0; i < 10; i++) PACK[48 + i] = 640 + i;
for (let i = 0; i < 26; i++) PACK[65 + i] = PACK[97 + i] = 6400 + 10 + i;

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const len = buf.length;

// Answers are at most 11 bytes ("XX INVALID\n"); size for the common
// case and grow only for inputs dense with short or empty lines.
let out = Buffer.allocUnsafe(len > 4096 ? len : 4096);
let op = 0;

let i = 0;
while (i < len) {
  let n = 0; // non-space characters seen on this line
  let c0 = 88; // 'X'
  let c1 = 88;
  let cc = false; // first two characters are both ASCII letters
  let bad = false;
  let done = false; // line ended inside the head
  let head = 0; // decimal expansion of the first four characters
  let acc = 0; // decimal expansion of the rest, reduced late

  // Head: two letters, then two check digits.
  while (n < 4) {
    if (i >= len) { done = true; break; }
    const c = buf[i++];
    if (c > 32) {
      const v = VAL[c];
      if (n < 2) {
        if (v < 10) { bad = true; break; } // leading characters must be letters
        if (n === 0) { c0 = c & 223; head = v; }
        else { c1 = c & 223; head = head * 100 + v; cc = true; }
      } else {
        if (v < 0 || v > 9) { bad = true; break; } // check digits must be digits
        head = head * 10 + v;
      }
      n++;
    } else if (c === 32) continue; // spaces are stripped
    else if (c === 10) { done = true; break; }
    else { bad = true; break; }
  }
  // Body: the hot loop, free of head-pattern branches.
  if (!bad && !done) {
    for (;;) {
      if (i >= len) break;
      const c = buf[i++];
      if (c > 32) {
        const p = PACK[c];
        if (p === 0) { bad = true; break; }
        acc = acc * (p >> 6) + (p & 63);
        if (acc > 9e13) acc %= 97;
        if (++n > 34) { bad = true; break; } // too long whatever follows
      } else if (c === 32) continue;
      else if (c === 10) break;
      else { bad = true; break; }
    }
  }
  if (bad) {
    // Skip the remainder of the line natively; i is past the bad byte,
    // and a bad byte is never the LF itself.
    const j = buf.indexOf(10, i);
    i = j < 0 ? len : j + 1;
  }

  const valid = !bad && n >= 15 && ((acc % 97) * 27 + head) % 97 === 1;

  if (op + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, op);
    out = bigger;
  }
  out[op++] = cc ? c0 : 88;
  out[op++] = cc ? c1 : 88;
  if (valid) {
    out[op++] = 32; out[op++] = 86; out[op++] = 65; out[op++] = 76;
    out[op++] = 73; out[op++] = 68; out[op++] = 10;
  } else {
    out[op++] = 32; out[op++] = 73; out[op++] = 78; out[op++] = 86;
    out[op++] = 65; out[op++] = 76; out[op++] = 73; out[op++] = 68;
    out[op++] = 10;
  }
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outDir + '/' + outName, out.subarray(0, op));
