'use client';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { MockSession } from '@/lib/types';

interface State { done: string[]; saved: string[]; days: string[]; incidentsDone: string[]; mocks: MockSession[]; cards: Record<string, number> }
interface Ctx extends State {
  toggleDone(s: string): void; toggleSaved(s: string): void; toggleIncident(s: string): void;
  addMock(m: MockSession): void; setCard(id: string, box: number): void; streak: number; ready: boolean;
}
const KEY = 'sdd-progress-v2', OLD = 'sdd-progress-v1';
const empty: State = { done: [], saved: [], days: [], incidentsDone: [], mocks: [], cards: {} };
const C = createContext<Ctx | null>(null);
const today = () => new Date().toISOString().slice(0, 10);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const r = localStorage.getItem(KEY) ?? localStorage.getItem(OLD); // migrate v1 -> v2
      if (r) setS({ ...empty, ...JSON.parse(r) });
    } catch {}
    setReady(true);
  }, []);
  const save = (n: State) => { setS(n); localStorage.setItem(KEY, JSON.stringify(n)); };
  const flip = (a: string[], x: string) => (a.includes(x) ? a.filter(i => i !== x) : [...a, x]);
  const mark = (days: string[]) => (days.includes(today()) ? days : [...days, today()]);
  const toggleDone = (x: string) => save({ ...s, done: flip(s.done, x), days: !s.done.includes(x) ? mark(s.days) : s.days });
  const toggleIncident = (x: string) => save({ ...s, incidentsDone: flip(s.incidentsDone, x), days: !s.incidentsDone.includes(x) ? mark(s.days) : s.days });
  const toggleSaved = (x: string) => save({ ...s, saved: flip(s.saved, x) });
  const addMock = (m: MockSession) => save({ ...s, mocks: [...s.mocks, m], days: mark(s.days) });
  const setCard = (id: string, box: number) => save({ ...s, cards: { ...s.cards, [id]: box }, days: mark(s.days) });
  let streak = 0;
  const d = new Date();
  if (!s.days.includes(today())) d.setDate(d.getDate() - 1);
  while (s.days.includes(d.toISOString().slice(0, 10))) { streak++; d.setDate(d.getDate() - 1); }
  return <C.Provider value={{ ...s, toggleDone, toggleSaved, toggleIncident, addMock, setCard, streak, ready }}>{children}</C.Provider>;
}
export const useProgress = () => { const c = useContext(C); if (!c) throw new Error('no provider'); return c; };
