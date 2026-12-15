# Verification

Entry: `main.ts` (plain JavaScript in a `.ts` file, Node 22 type stripping;
`package.json` sets `"type": "module"` so Node does not reparse it).
Reads the one file in `/input`, writes the matching `.out` in `/output`.
Optional argv directory overrides exist only so `test.mjs` can run it
against temporary directories.

## Correctness

- Kit public examples, byte-for-byte (`cmp` clean): `ex1-brief`,
  `ex2-edges`, `ex3-empty`, `ex4-no-columns`, and `p1-practice`
  (812,271 bytes in, 1,465,386 bytes out).
- `node test.mjs`: 15 cases against a slow reference implementation
  written straight from the brief — the brief sample, empty input,
  no-column rows, dotted-key/nested-path collision, `__proto__` /
  `constructor` / `toString` keys, UTF-16 sort order (capitals, digits,
  punctuation, é, emoji, U+E000), quoting on comma/quote/LF/CR but not
  tab or padding, quoted header names, arrays as compact JSON (`[]` and
  `[7]` unquoted, `[1,2]` quoted), number forms (`1e+21`, `0.000001`,
  `1e-7`, `9007199254740991`), mixed shapes for one key, JSON escape
  decoding including surrogate pairs, 28-deep nesting, and a wide sparse
  table exercising the sparse emission path. All 15 pass.
- A separate 60-trial randomized fuzz (nested objects, dotted and
  prototype-named keys, quoting-heavy strings, arrays, wide sparse rows)
  against the same reference: all trials byte-equal. (Fuzz harness was a
  scratch script; the cases in `test.mjs` are the retained subset.)

## Benchmark

Variants were compared in-process by `process.cpuUsage` (the grader ranks
by CPU time) over eight inputs shaped like the described hidden tests
(log, wide sparse, arrays, deep nesting, quoting-heavy text, numbers,
API-user records) plus the kit practice input, interleaved rounds,
median of 7. Totals across all eight inputs, milliseconds of CPU per run
set on this shared, throttled VM (relative numbers only):

| variant | median CPU |
| --- | ---: |
| Map-per-row reference style | 300.7 |
| null-prototype row objects | 299.4 |
| trie + pairs, dense join only | 187.8 |
| trie + pairs + sparse rows | 154.7 |
| shipped design (trie, sparse via Int32Array sort, inline cell conversion) | 147.8 |

End to end as separate `node main.ts` processes on this VM (startup
included; an empty run measures ~275 ms wall here, so these are dominated
by local startup/throttling, not comparable to grader CPU):

- practice input: byte-equal, ~445 ms wall for one run.
- `node test.mjs bench`: log-like 914 KiB in / 538 KiB out, median
  362.8 ms wall over 7 process runs; wide sparse 107 KiB in / 347 KiB
  out, median 450.0 ms wall; both outputs match the reference.

Design choices the measurements supported: native `JSON.parse` over a
hand scanner, interned trie paths over prefix concatenation or per-row
maps, index-of quote checks over a regex for typical short strings,
sparse emission for wide tables, and ~16 KiB chunked `writeSync` output
over one joined string.
