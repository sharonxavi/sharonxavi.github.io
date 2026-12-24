// Asks the question box everything in tests/questions.tsv. `npm run build` runs this first and stops if an answer is wrong.
import { readFileSync } from 'node:fs';
import { ask, quote, parts } from '../src/lib/ask.js';

const rows = readFileSync(new URL('../tests/questions.tsv', import.meta.url), 'utf8').split(/\r?\n/).filter((r) => r.trim() && r[0] !== '#').map((r) => r.split('\t')), bad = [];
for (const [q, from, has] of rows) {
  const r = ask(q), { hit } = r, id = hit ? parts[hit.part].id : 'none', shown = quote(r, q); // `shown` is what a visitor sees
  if (/\bundefined\b|\bnull\b/.test(shown)) bad.push(`  ${q}\n    the answer has a gap in it: ${shown}`);
  if ((from !== '*' && !from.split('|').includes(id)) || (from === '*' && !hit) || (hit && has && !has.split('|').some((t) => hit.text.includes(t)))) bad.push(`  ${q}\n    expected ${from}${has ? ` with “${has}”` : ''}, got ${id}: ${hit?.text ?? 'no answer'}`);
}
for (const p of parts) if (!p.name) bad.push(`  the part “${p.id}” has no name`);
console.log(`Question box: ${rows.length - bad.length} of ${rows.length} right.`);
if (bad.length) { console.error(bad.join('\n') + '\nFix the words in src/content.js or src/lib/ask.js, or change the expected answer in tests/questions.tsv.'); process.exit(1); }
