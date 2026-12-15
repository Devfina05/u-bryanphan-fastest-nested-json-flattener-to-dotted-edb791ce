# u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Devfina05/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Devfina05/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Interned-path trie flattener with sparse row emission: reads a JSON array of
objects from `/input/<id>.in`, flattens nested plain objects into dotted
column names, and writes a deterministic CSV table to `/output/<id>.out`.
Columns are every flattened path any row holds, sorted in JavaScript's
default UTF-16 string order; arrays stay compact JSON; null and missing
fields are empty cells; fields are quoted only when they hold a comma, a
double quote, an LF or a CR; every line ends with one LF.

Speed comes from one native `JSON.parse`, a path trie that interns every
dotted column name and its column record (so repeated shapes never
re-concatenate paths or re-hash long names, and a dotted key collides
correctly with the same nested path), cell conversion to final CSV text
during the single walk, sparse-row emission that sorts column indices in a
reused `Int32Array` instead of materialising mostly-empty row arrays, and
output written in ~16 KiB pieces.

## Run it

```sh
node main.ts            # reads /input/<id>.in, writes /output/<id>.out
node test.mjs           # correctness cases against a slow reference
node test.mjs bench     # plus end-to-end timings on generated inputs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
