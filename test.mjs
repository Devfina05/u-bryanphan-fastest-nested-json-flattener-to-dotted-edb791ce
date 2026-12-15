// Correctness tests and a benchmark for main.ts.
//   node test.mjs           run the correctness cases
//   node test.mjs bench     also time main.ts on a large generated input
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));

// Slow, obviously-correct reference, written straight from the brief.
function reference(text) {
  const data = JSON.parse(text);
  const cols = new Set();
  const rows = [];
  const walk = (obj, prefix, row) => {
    for (const k of Object.keys(obj)) {
      const name = prefix ? prefix + '.' + k : k;
      const v = obj[k];
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        walk(v, name, row);
      } else {
        cols.add(name);
        row.set(name, v === null ? '' : Array.isArray(v) ? JSON.stringify(v) : String(v));
      }
    }
  };
  for (const r of data) {
    const row = new Map();
    walk(r, '', row);
    rows.push(row);
  }
  const names = [...cols].sort();
  const field = (s) =>
    /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  let out = names.map(field).join(',') + '\n';
  for (const row of rows) {
    out += names.map((n) => field(row.get(n) ?? '')).join(',') + '\n';
  }
  return out;
}

function runMain(text) {
  const dir = mkdtempSync(join(tmpdir(), 'flat-'));
  mkdirSync(join(dir, 'in'));
  mkdirSync(join(dir, 'out'));
  writeFileSync(join(dir, 'in', 'case.in'), text);
  execFileSync(process.execPath, [join(here, 'main.ts'), join(dir, 'in'), join(dir, 'out')]);
  return readFileSync(join(dir, 'out', 'case.out'), 'utf8');
}

const cases = [
  // The brief's sample.
  '[{"id":1,"user":{"name":"Ada","age":30}},{"id":2,"user":{"name":"Bob, Jr."},"active":true}]',
  '[]',
  '[{},{"a":{},"b":{"c":{}}}]',
  '[{}]',
  // Dotted key colliding with a nested path; same column, both rows.
  '[{"user.name":"dotted"},{"user":{"name":"nested"}}]',
  // Keys that break plain-object maps.
  '[{"__proto__":1,"constructor":2,"toString":3},{"__proto__":{"x":4}}]',
  // Sort order: capitals, digits, punctuation, non-ASCII, emoji, U+E000.
  '[{"alpha":1,"Zeta":2,"10":3,"2":4,"a-b":5,"a.b":6,"a0":7,"é":8,"😀":9,"":10}]',
  // Quoting: comma, quote, LF, CR quote; tab and padding do not.
  '[{"a":"x,y","b":"say \\"hi\\"","c":"one\\ntwo","d":"a\\rb","e":"a\\tb","f":"  padded  ","g":"","h":",","i":"\\""}]',
  // Header names needing quotes.
  '[{"say,\\"hi\\"":1,"plain":2}]',
  // Arrays stay compact JSON; [] and [7] are not quoted, [1,2] is.
  '[{"a":[],"b":[7],"c":[1,2],"d":["x","y, z"],"e":[{"k":"v","n":null},[true]],"f":[null]}]',
  // Numbers and booleans in JSON.stringify form; null is empty but names a column.
  '[{"a":1e+21,"b":0.000001,"c":1e-7,"d":-2.5,"e":9007199254740991,"f":true,"g":false,"h":null},{"a":0}]',
  // Mixed shapes: one key is object, number, array, null, empty object, string.
  '[{"x":{"y":1}},{"x":5},{"x":[1]},{"x":null},{"x":{}},{"x":"s"},{}]',
  // Escapes decode; a surrogate pair is one character.
  '[{"a":"\\u0041\\u00e9\\ud83d\\ude00","b":"slash \\/ back \\\\ \\u0001"}]',
  // Deep nesting.
  JSON.stringify([(() => { let o = { leaf: 1 }; for (let i = 0; i < 28; i++) o = { n: o }; return o; })()]),
  // Wide sparse: 200 columns, few cells per row (sparse emission path).
  JSON.stringify(Array.from({ length: 50 }, (_, i) => {
    const r = {};
    r['g' + (i % 40)] = { ['f' + (i % 5)]: i };
    r.id = i;
    return r;
  })),
];

let failed = 0;
for (let i = 0; i < cases.length; i++) {
  const expected = reference(cases[i]);
  const actual = runMain(cases[i]);
  if (actual !== expected) {
    failed++;
    console.log('FAIL case', i);
    console.log(' expected', JSON.stringify(expected));
    console.log(' actual  ', JSON.stringify(actual));
  }
}
console.log(failed === 0 ? `all ${cases.length} cases pass` : `${failed} cases FAILED`);
if (failed) process.exit(1);

if (process.argv[2] === 'bench') {
  // ~1 MB of log-like rows plus a wide sparse table, timed end to end
  // as separate `node main.ts` processes (startup included).
  let seed = 987654321;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const ri = (n) => Math.floor(rnd() * n);
  const log = Array.from({ length: 5000 }, (_, i) => ({
    ts: '2026-12-15T10:00:' + String(i % 60).padStart(2, '0') + 'Z',
    level: ['info', 'warn', 'error'][ri(3)],
    msg: 'request handled in ' + ri(500) + ' ms, path /api/users/' + ri(9999),
    service: 'svc-' + ri(20),
    ctx: { req: ri(1e9), user: ri(1e5), region: 'eu-west-1', retry: ri(3) },
  }));
  const wide = Array.from({ length: 1100 }, () => {
    const r = {};
    for (let j = 0, n = 3 + ri(6); j < n; j++) {
      (r['g' + ri(30)] ??= {})['f' + ri(10)] = ri(2) ? ri(10000) : 'v' + ri(1000);
    }
    return r;
  });
  for (const [name, rows] of [['log', log], ['wide', wide]]) {
    const text = JSON.stringify(rows);
    const dir = mkdtempSync(join(tmpdir(), 'flat-bench-'));
    mkdirSync(join(dir, 'in'));
    mkdirSync(join(dir, 'out'));
    writeFileSync(join(dir, 'in', 'case.in'), text);
    const times = [];
    for (let i = 0; i < 7; i++) {
      const t0 = process.hrtime.bigint();
      execFileSync(process.execPath, [join(here, 'main.ts'), join(dir, 'in'), join(dir, 'out')]);
      times.push(Number(process.hrtime.bigint() - t0) / 1e6);
    }
    times.sort((a, b) => a - b);
    const out = readFileSync(join(dir, 'out', 'case.out'), 'utf8');
    console.log(
      name, (text.length / 1024).toFixed(0) + 'KiB in,',
      (out.length / 1024).toFixed(0) + 'KiB out,',
      'median process wall', times[3].toFixed(1) + 'ms',
      '(min', times[0].toFixed(1) + 'ms),',
      'matches reference:', out === reference(text),
    );
  }
}
