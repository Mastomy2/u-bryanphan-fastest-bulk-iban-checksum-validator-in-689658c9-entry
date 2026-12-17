# Fastest Bulk IBAN Checksum Validator in Node

![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Mastomy2/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-entry/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Mastomy2/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-entry/reward.svg)

Entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9):
validate one candidate IBAN per line, fastest total CPU time wins.

`main.ts` (plain JavaScript, run by Node.js 22) reads the single file in
`/input`, and writes one `<CC> VALID` / `<CC> INVALID` line per input line
(`XX INVALID` when fewer than two leading ASCII letters remain after spaces
are stripped) to the matching file in `/output`. A line is valid when its
space-stripped, upper-cased form is 15-34 characters, matches
`^[A-Z]{2}\d{2}[A-Z0-9]+$`, and its first four characters moved to the end,
with letters expanded to 10-35, give a number congruent to 1 mod 97.

## How it is fast

- One pass over the raw input buffer; no per-line string is ever built.
  Spaces are skipped and lower-case letters fold through lookup tables.
- The head (two letters, two check digits) is parsed in its own short
  loop, keeping the body loop free of pattern branches.
- Body bytes pack their decimal multiplier (10 for a digit, 100 for a
  letter) and value into one table entry, so the hot loop has no
  digit-versus-letter branch.
- The mod-97 reduction is deferred until the accumulator nears the
  exact-integer limit of a double (about every 7-14 characters), instead
  of reducing at every character; no BigInt anywhere.
- The four head characters are applied last, scaled by 10^6 = 27 (mod 97),
  which is the rotation the checksum requires.
- A line already known invalid (bad byte, letter in the check digits, a
  35th character, fewer than two leading letters) is skipped with the
  native newline search rather than walked byte by byte.
- Answers are written byte by byte into one preallocated buffer and
  flushed with a single write.

Verified against the kit's public examples (brief, edges, and the
95,189-line practice test) byte for byte, plus a 20,000-line randomized
fuzz against an independent reference implementation.
