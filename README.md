# makefun-word-freq-dec18

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/cryoras/makefun-word-freq-dec18/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/cryoras/makefun-word-freq-dec18/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for [the make.fun Fastest Top-10 Word Frequency Sprint in Node bounty](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636).

Reads the single `<id>.in` file in the input directory (lowercase ASCII
words separated by whitespace), counts word frequencies, and writes the ten
most frequent words to `<id>.out` in the output directory, one
`<word> <count>` per line, sorted by count descending and then word
lexicographically ascending. With fewer than ten distinct words, all of
them are written.

The counter never allocates a string per occurrence. Words of up to 11
letters are packed exactly into a base-27 integer code; 1-3 letter words
count into a direct-indexed typed array, 4-11 letter words into a small
open-addressing hash table over typed arrays keyed by that exact code, and
longer words into a `Map` keyed by the full word, so words that share a
hash or a long prefix are never merged. Top-10 selection breaks count ties
with a left-aligned padded code whose numeric order is exactly
lexicographic order. When a sample of the input shows very long words on
average, a latin1 split + `Map` path runs instead, since the native regex
scanner beats a per-byte loop there. Node standard library only, no
network.

Run with Node 22 or newer:

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

`main.ts` is the entry the grader runs; `main.mjs` is an identical copy
(the brief names `main.mjs`, the runtime runs `main.ts`). The input and
output directories default to `/input` and `/output` when the environment
variables are unset.

Licensed under MIT; see LICENSE.
