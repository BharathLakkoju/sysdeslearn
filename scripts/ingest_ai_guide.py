#!/usr/bin/env python3
"""Ingest MIT-licensed ombharatiya/ai-system-design-guide into content/ai/*.json (run: python3 -I scripts/ingest_ai_guide.py <repo-dir>)."""
import json, re, sys, pathlib
repo = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parent.parent / 'content' / 'ai'
docs = []

def clean(body):
    body = re.sub(r'\n---\s*$', '', body.strip())
    return body.strip()

def first_para(body, n=220):
    for line in body.splitlines():
        s = line.strip()
        if s and not s.startswith(('#', '*', '-', '|', '>', '`', '1.')):
            return re.sub(r'[*_`]', '', s)[:n]
    return ''

# 1) Question bank + scenarios
qb = (repo / '00-interview-prep/01-question-bank.md').read_text()
lines = qb.splitlines(); section = ''; cur = None
def flush():
    global cur
    if cur: cur['body'] = clean('\n'.join(cur.pop('lines'))); docs.append(cur); cur = None
for ln in lines:
    if ln.startswith('## '): flush(); section = ln[3:].strip(); continue
    m = re.match(r'### (Q\d+): (.*)', ln); s = re.match(r'### (Scenario \d+): (.*)', ln)
    if m or s:
        flush(); g = m or s
        cur = dict(id=g.group(1).lower().replace(' ', '-'), kind='question' if m else 'scenario', group=section, title=g.group(2).strip(), lines=[])
        continue
    if cur is not None: cur['lines'].append(ln)
flush()

# 2) Whiteboard exercises
wb = (repo / '00-interview-prep/04-whiteboard-exercises.md').read_text().splitlines(); cur = None
for ln in wb:
    m = re.match(r'## Exercise (\d+): (.*)', ln)
    if m or (ln.startswith('## ') and cur): flush()
    if m: cur = dict(id=f'exercise-{m.group(1)}', kind='exercise', group='Whiteboard exercises', title=m.group(2).strip(), lines=[]); continue
    if cur is not None: cur['lines'].append(ln)
flush()

# 3) Case studies + frameworks/pitfalls
for p in sorted((repo / '16-case-studies').glob('*.md')):
    t = p.read_text(); h = re.match(r'#\s+(?:Case Study:\s*)?(.*)', t)
    docs.append(dict(id='case-' + re.sub(r'^\d+-', '', p.stem), kind='case-study', group='Case studies', title=h.group(1).strip() if h else p.stem, body=clean(re.sub(r'^# .*\n', '', t, count=1))))
for f, i, t in [('02-answer-frameworks.md', 'guide-answer-frameworks', 'Answer frameworks (SPIDER, ETA, STAR-L)'), ('03-common-pitfalls.md', 'guide-common-pitfalls', 'Common pitfalls that kill staff-level offers')]:
    b = (repo / '00-interview-prep' / f).read_text(); docs.append(dict(id=i, kind='guide', group='Interview guides', title=t, body=clean(re.sub(r'^# .*\n', '', b, count=1))))

for d in docs: d['summary'] = '' if d['kind'] == 'question' else first_para(d['body'])
index = [{k: d[k] for k in ('id', 'kind', 'group', 'title', 'summary')} | {'chars': len(d['body'])} for d in docs]
out.mkdir(parents=True, exist_ok=True)
(out / 'index.json').write_text(json.dumps(index, ensure_ascii=False))
(out / 'docs.json').write_text(json.dumps({d['id']: d['body'] for d in docs}, ensure_ascii=False))
from collections import Counter
print(len(docs), Counter(d['kind'] for d in docs))
