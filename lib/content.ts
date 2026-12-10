import { hldA } from '@/content/hld-a';
import { hldB } from '@/content/hld-b';
import { lldA } from '@/content/lld-a';
import { concepts } from '@/content/concepts';
import { incidentList } from '@/content/incidents';
import { allEnrich as enrich } from '@/content/enrich/index';
import { rtList } from '@/content/rt';
import { hldC } from '@/content/hld-c';
import { lldB } from '@/content/lld-b';
import { generated } from '@/content/gen';
import type { Problem } from './types';

export const problems: Problem[] = [...hldA, ...hldB, ...hldC, ...lldA, ...lldB, ...rtList, ...generated].map(p => {
  const e = enrich[p.slug];
  if (!e) return p;
  return { ...p, twists: e.twists ?? p.twists, scaleLadder: e.scaleLadder ?? p.scaleLadder, failureModes: e.failureModes ?? p.failureModes };
});
export { concepts };
export const getProblem = (slug: string) => problems.find(p => p.slug === slug);
export const getConcept = (slug: string) => concepts.find(c => c.slug === slug);
export const allCompanies = Array.from(new Set(problems.flatMap(p => p.companies))).sort();
export const allTags = Array.from(new Set(problems.flatMap(p => p.tags))).sort();
export const incidents = incidentList;
