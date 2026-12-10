import type { Incident } from '@/lib/types';
import { documented } from './documented';
import { composite } from './composite';
export const incidentList: Incident[] = [...documented, ...composite];
