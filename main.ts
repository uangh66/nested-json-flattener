import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let name = names[0];
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) { name = names[i]; break; }
}
const rows = JSON.parse(readFileSync(inDir + '/' + name, 'utf8'));

const quoteRe = /[",\r\n]/;
function esc(s) {
  return quoteRe.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const seen = Object.create(null);
const columns = [];
const flat = new Array(rows.length);

function walk(obj, prefix, pairs) {
  for (const key in obj) {
    const v = obj[key];
    const col = prefix + key;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, col + '.', pairs);
    } else {
      let canon = seen[col];
      if (canon === undefined) {
        canon = col;
        seen[col] = col;
        columns.push(col);
      }
      pairs.push(canon, v === null ? '' :
        typeof v === 'string' ? esc(v) :
        Array.isArray(v) ? esc(JSON.stringify(v)) : String(v));
    }
  }
}

for (let i = 0; i < rows.length; i++) {
  const pairs = [];
  walk(rows[i], '', pairs);
  flat[i] = pairs;
}

columns.sort();
const index = Object.create(null);
for (let i = 0; i < columns.length; i++) index[columns[i]] = i;

const lines = new Array(rows.length + 1);
const n = columns.length;
const cells = new Array(n);
for (let i = 0; i < n; i++) cells[i] = esc(columns[i]);
lines[0] = cells.join(',');
if (n > 384) {
  // Very wide and sparse: sorting each row's few cells and filling the
  // gaps with comma runs beats filling and joining a full-width array.
  for (let i = 0; i < rows.length; i++) {
    const pairs = flat[i];
    const m = pairs.length / 2;
    const idx = new Array(m);
    for (let j = 0; j < m; j++) idx[j] = index[pairs[j * 2]];
    for (let a = 1; a < m; a++) {
      const iv = idx[a];
      const vv = pairs[a * 2 + 1];
      let b = a - 1;
      while (b >= 0 && idx[b] > iv) {
        idx[b + 1] = idx[b];
        pairs[(b + 1) * 2 + 1] = pairs[b * 2 + 1];
        b--;
      }
      idx[b + 1] = iv;
      pairs[(b + 1) * 2 + 1] = vv;
    }
    let line = '';
    let pos = 0;
    for (let j = 0; j < m; j++) {
      line += ','.repeat(j === 0 ? idx[j] : idx[j] - pos + 1) + pairs[j * 2 + 1];
      pos = idx[j] + 1;
    }
    line += ','.repeat(m === 0 ? Math.max(n - 1, 0) : n - pos);
    lines[i + 1] = line;
  }
} else {
  for (let i = 0; i < rows.length; i++) {
    cells.fill('');
    const pairs = flat[i];
    for (let j = 0; j < pairs.length; j += 2) cells[index[pairs[j]]] = pairs[j + 1];
    lines[i + 1] = cells.join(',');
  }
}
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', lines.join('\n') + '\n');
