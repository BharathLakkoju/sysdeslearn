export type Track = 'HLD' | 'LLD' | 'RT';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface Problem {
  slug: string;
  title: string;
  category?: string;
  track: Track;
  difficulty: Difficulty;
  companies: string[];
  tags: string[];
  minutes: number;
  summary: string;
  functional: string[];
  nonFunctional: string[];
  estimation?: string[];
  api?: string[];
  dataModel?: string[];
  diagram: string; // mermaid
  diagramCaption?: string;
  deepDives: { title: string; body: string }[];
  tradeoffs: string[];
  followUps: string[];
  patterns?: string[]; // LLD design patterns
  code?: { lang: string; code: string };
  twists?: { atMinute?: number; text: string; hint: string }[];
  scaleLadder?: { users: string; breaks: string; fix: string }[];
  failureModes?: { component: string; question: string; options: string[]; answer: number; why: string }[];
}

export const RUBRIC = ['Requirements', 'Estimation', 'API & data model', 'Architecture', 'Depth', 'Trade-offs', 'Failure handling', 'Communication'] as const;
export interface MockSession {
  id: string; slug: string; company: string; ts: number; durationMin: number;
  scores: number[]; notes: Record<string, string>;
}

export interface Concept {
  slug: string;
  title: string;
  summary: string;
  body: string[]; // paragraphs
  points: string[];
  tradeoffs: string[];
  related: string[]; // problem slugs
}

export interface Incident {
  slug: string; title: string; org: string; year: number;
  source: string;            // URL of the public postmortem
  confidence: 'documented' | 'composite';
  tags: string[]; duration: string;
  symptoms: string[];        // what the pager / customers show first
  triage: { check: string; finding: string; useful: boolean }[];
  timeline: string[];
  rootCause: string; blastRadius: string; mitigation: string;
  longTermFixes: string[]; designLessons: string[];
  interviewPrompt: string;
}
