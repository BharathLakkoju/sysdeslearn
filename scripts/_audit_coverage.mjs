import fs from 'fs';
import path from 'path';

function walk(d, a = []) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p, a);
    else if (p.endsWith('.ts')) a.push(p);
  }
  return a;
}

const skip = /plans\.ts|concepts\.ts|drills\.ts|helpers\.ts|mock\.ts|enrich/;
const files = walk('content').filter((f) => !skip.test(f.replaceAll('\\', '/')));

const problems = [];
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  const re = /slug:\s*[`'"]([^`'"]+)[`'"][\s\S]*?title:\s*[`'"]([^`'"]+)[`'"][\s\S]*?difficulty:\s*[`'"]([^`'"]+)[`'"]/g;
  let m;
  while ((m = re.exec(t))) {
    const start = m.index;
    const window = t.slice(Math.max(0, start - 200), start + 800);
    const cat = (window.match(/category[:=]\s*[`'"]([^`'"]+)[`'"]/) || [])[1] || '';
    const tagsM = window.match(/tags:\s*\[([^\]]*)\]/);
    const tags = tagsM ? [...tagsM[1].matchAll(/[`'"]([^`'"]+)[`'"]/g)].map((x) => x[1]) : [];
    const companiesM = window.match(/companies:\s*\[([^\]]*)\]/);
    const companies = companiesM ? [...companiesM[1].matchAll(/[`'"]([^`'"]+)[`'"]/g)].map((x) => x[1]) : [];
    problems.push({ file: f.replaceAll('\\', '/'), slug: m[1], title: m[2], difficulty: m[3], cat, tags, companies });
  }
}

const slugs = problems.map((p) => p.slug);
const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);

const byFile = {};
for (const p of problems) byFile[p.file] = (byFile[p.file] || 0) + 1;

const byDiff = {};
for (const p of problems) byDiff[p.difficulty] = (byDiff[p.difficulty] || 0) + 1;

const byCat = {};
for (const p of problems) byCat[p.cat || '(none)'] = (byCat[p.cat || '(none)'] || 0) + 1;

const tagCount = {};
for (const p of problems) for (const tag of p.tags) tagCount[tag] = (tagCount[tag] || 0) + 1;

const titles = problems.map((p) => `${p.slug}\t${p.difficulty}\t${p.cat}\t${p.title}`).sort();

const ai = JSON.parse(fs.readFileSync('content/ai/index.json', 'utf8'));
const aiDocs = JSON.parse(fs.readFileSync('content/ai/docs.json', 'utf8'));

const concepts = fs.readFileSync('content/concepts.ts', 'utf8');
const conceptSlugs = [...concepts.matchAll(/c\('([^']+)'/g)].map((m) => m[1]);

const incidentsDir = 'content/incidents';
let incidentCount = 0;
if (fs.existsSync(incidentsDir)) {
  const it = walk(incidentsDir).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  incidentCount = (it.match(/slug:\s*[`'"]/g) || []).length;
}

const drills = fs.readFileSync('content/drills.ts', 'utf8');
const drillCount = (drills.match(/id:\s*[`'"]/g) || []).length;

console.log(JSON.stringify({
  problemCount: problems.length,
  uniqueSlugs: new Set(slugs).size,
  dups: [...new Set(dup)],
  byFile,
  byDiff,
  byCat,
  tagCount,
  conceptSlugs,
  conceptCount: conceptSlugs.length,
  incidentCount,
  drillIdCount: drillCount,
  aiType: Array.isArray(ai) ? 'array' : typeof ai,
  aiLen: Array.isArray(ai) ? ai.length : Object.keys(ai).length,
  aiKeys: Array.isArray(ai) ? Object.keys(ai[0] || {}) : Object.keys(ai).slice(0, 20),
  aiDocsType: Array.isArray(aiDocs) ? 'array' : typeof aiDocs,
  aiDocsLen: Array.isArray(aiDocs) ? aiDocs.length : Object.keys(aiDocs).length,
}, null, 2));

fs.writeFileSync('scripts/_audit_titles.txt', titles.join('\n'));
if (Array.isArray(ai)) {
  const aiTitles = ai.map((x) => [x.id || x.slug || '', x.title || x.question || x.name || JSON.stringify(x).slice(0, 120)].join('\t'));
  fs.writeFileSync('scripts/_audit_ai.txt', aiTitles.join('\n'));
} else {
  fs.writeFileSync('scripts/_audit_ai.txt', JSON.stringify(ai).slice(0, 2000));
}
