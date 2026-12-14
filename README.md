# word-frequency-sprint-entry

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rendelsu/word-frequency-sprint-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rendelsu/word-frequency-sprint-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Top-10 word frequency in Node, built for least CPU time: one pass over the raw
bytes with a custom open-addressing hash table (identity always verified by
full byte comparison), direct counting for words of up to three letters,
sampled hashing with native full compare for words over 32 letters, and no
string allocated per word occurrence — only the ten best distinct words are
ever materialized. Measured locally at about 4.6x the CPU speed of the
reference approach (latin1 split + Map) across practice and synthetic tests
mirroring the published hidden-test shapes, with output verified against a
slow oracle on 3,372 fuzz cases plus all four public examples.

## Run it

```sh
node main.ts
```

Reads the single file in `/input/` and writes the top 10 words with counts to
the matching `.out` file in `/output/`, sorted by count descending, then word
ascending.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rkkz4bh8&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
