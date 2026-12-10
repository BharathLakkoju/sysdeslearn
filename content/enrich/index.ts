import type { Problem } from '@/lib/types';
import { enrich as base } from '../enrich';
import { e1 } from './e1';
import { e2 } from './e2';
import { e3 } from './e3';
import { e4 } from './e4';

type E = Pick<Problem, 'twists' | 'scaleLadder' | 'failureModes'>;
export const allEnrich: Record<string, E> = { ...base, ...e1, ...e2, ...e3, ...e4 };
