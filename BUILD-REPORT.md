# Build report: word-freq-dec18

Item: Fastest Top-10 Word Frequency Sprint in Node
(`u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636`),
deadline 18 Dec 2026 09:00 WIB. Free entry, $2 pot across top 3.
Built 14 Dec 2026; independently verified, pushed, and submitted the
same day after Fattah's go-ahead.

## What was built

`main.ts` is the entry the grader runs (`node main.ts`); `main.mjs` is an
identical copy because the brief names `main.mjs`. Both read the single
`<id>.in` from `MAKEFUN_INPUT_DIR` (default `/input`) and write `<id>.out`
to `MAKEFUN_OUTPUT_DIR` (default `/output`), standard library only.

Algorithm (details in the file header and README):

- One scan over the raw Buffer; no string allocated per occurrence.
- Words up to 11 letters pack exactly into a base-27 integer code
  (27^11 < 2^53, digits 1-26 so length is recoverable; codes are exact
  keys, never hash-only, so hash-collision word pairs cannot merge).
- 1-3 letter words count into a direct-indexed `Int32Array`; 4-11 letter
  words into an open-addressing hash table over typed arrays (capacity at
  least n/3; distinct such words need at least 5 input bytes each, so the
  table can never fill); longer words into a `Map` keyed by the full word.
- Top-10 ties break on a left-aligned padded code whose numeric order is
  exactly lexicographic order; equal padded codes (long word vs its own
  11-letter prefix, or two long words sharing the first 11 letters) fall
  back to full string comparison.
- If an 8 KiB sample averages over 16 letters per word, a latin1
  split + `Map` path runs instead (native regex scan wins when nearly
  every word is long). Both paths are exact; the sample only picks speed.

Variants benchmarked in-process before choosing this design: regex split
+ Map, regex match + Map, manual string slice + Map, Buffer slice + Map,
custom byte hash table with byte compare, packed-code Map, packed-code
typed-array table, and the 1-3 letter direct-array hybrid. The packed
table + hybrid was fastest or near-fastest on prose-like, distinct-heavy,
short-word, and tie-heavy inputs (roughly 8-14 ms in-process minima on
0.77-1.69 MB inputs on this VM); split + Map was fastest on the
long-word input, hence the adaptive path.

## Correctness

Local test harness (outside the repo) ran both `main.mjs` and `main.ts`
as subprocesses against an independent reference (regex match, `Map`,
full sort):

- All 4 kit examples match the kit reference outputs byte for byte,
  including the 1.37 MB practice test.
- 72 additional cases pass: empty input, whitespace only, single word
  with no trailing newline, the brief sample, `constructor`, prefix ties
  (`ab`/`aba`/`abab`/`abb`/`abc`/`b`), 11-letter vs longer-prefix ties,
  2,999-letter shared-prefix words, counts of 131,074 / 65,537 / 65,536 /
  65,535, mixed spaces/tabs/CR/LF/CRLF, a 30-way tie at the cutoff, all
  702 one/two-letter words, and 60 randomized fuzz cases (vocab 3-3,000,
  word length up to 30, random separators, leading/trailing whitespace).

Result: `ALL PASS (72 cases + 4 kit examples, x2 entries main.mjs/main.ts)`.

## Benchmark (honest numbers, contended VM)

End-to-end child CPU time (user+sys, `RUSAGE_CHILDREN` delta), 9
interleaved repetitions per variant per case, sequential. Baseline is a
reference-style program (latin1 split + `Map` + keep-best-ten, as the kit
describes the reference) and an empty program for startup. This VM was
under heavy parallel load during measurement (load average 8-16 on 1.5
shared CPUs; an empty Node program took ~110-120 ms CPU and 220-320 ms
wall), so absolute numbers are inflated versus the grader; the
comparison between variants on the same machine is the meaningful part.
Outputs of final and reference matched on every case.

| case | bytes | final CPU median | reference CPU median | empty CPU median |
| --- | ---: | ---: | ---: | ---: |
| distinct (88k distinct) | 772,213 | 187.4 ms | 220.2 ms | 121.5 ms |
| long (avg ~97 letters) | 4,458,172 | 182.8 ms | 195.6 ms | 120.1 ms |
| practice (kit) | 1,367,524 | 177.2 ms | 222.9 ms | 117.1 ms |
| prose (20k distinct) | 1,690,238 | 200.4 ms | 230.4 ms | 113.4 ms |
| short (430k tokens, 7 distinct) | 1,290,036 | 164.8 ms | 242.9 ms | 121.2 ms |
| tie (38.4k distinct, all count 3) | 983,946 | 242.7 ms | 233.7 ms | 136.2 ms |

Net of the empty-program median, summed over the six cases: final
425.9 ms vs reference 616.4 ms, about 31% less CPU. The synthetic tie
case is worst-case ordered (lexicographically descending first
occurrences, so nearly every candidate inserts into the top 10); there
the final program's median was slightly worse than the reference while
its minimum was better (199.1 ms vs 208.7 ms). The hidden tie test puts
the ten smallest words in the last 5% of the text, which is kinder than
this synthetic ordering.

Wall-clock minima in the same runs were 274-551 ms for the final program
including Node startup under load, inside the 1.5 s per-test cap; on the
grader the reference's slower run was 0.32-0.49 s per the kit rules.

## Independent verification (14 Dec 2026, finisher)

A second worker re-verified the committed entry with its own Python
oracle (regex word extraction, `Counter`, full sort by count descending
then word ascending), running both `main.ts` and `main.mjs` as
subprocesses with scratch input/output directories:

- All 4 kit examples byte-match the kit reference outputs on both
  entries, and the oracle agrees with the kit references.
- 96 further cases pass on both entries (200 runs total, 0 failures):
  empty and whitespace-only input, `constructor`, prefix ties, an
  11-letter word tied with its 12-letter extensions, 2,999-letter
  shared-prefix words, counts of 131,074 / 65,537 / 65,536 / 65,535,
  mixed CR/LF/tab separators, a 30-way tie at the cutoff, all 702
  one/two-letter words, long-word-path triggers, a short head with a
  long tail and the reverse, and 80 randomized fuzz cases (vocab
  3-3,000, word length up to 80, random separators).
- No defect was found, so the code was left unchanged.
- Wall-clock benchmark on the same contended VM, Node startup
  included, against the 1.5 s per-test cap: kit practice test
  (1.37 MB) min 0.356 s / median 0.419 s; synthetic distinct-heavy
  (88k distinct, 0.77 MB) min 0.316 s; tie-heavy (38.4k distinct
  words each 3 times, descending first occurrences, 0.98 MB)
  min 0.506 s / median 0.778 s; long-word (4.94 MB, families sharing
  2,999-letter prefixes) min 0.530 s; short-word (430k tokens,
  7 distinct, 1.29 MB) min 0.425 s. Every case sits well inside
  the cap even under parallel load.

## Files

- `main.ts`, `main.mjs` (identical), `README.md`, `LICENSE` (MIT, SPDX),
  `.makefun/owner.json`, this report. Repo well under the 1 MiB cap.
- Test/benchmark harness and synthetic inputs live outside the repo in
  the work folder (`local-bench/`), not shipped.
