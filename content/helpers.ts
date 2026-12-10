import type { Problem } from '@/lib/types';
type P = Omit<Problem, 'track' | 'minutes'> & { minutes?: number };
export const hld = (p: P): Problem => ({ minutes: 45, ...p, track: 'HLD' });
export const lld = (p: P): Problem => ({ minutes: 40, ...p, track: 'LLD' });
export const rt = (p: P): Problem => ({ minutes: 45, ...p, track: 'RT' });
