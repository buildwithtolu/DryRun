import type { ConceptId } from '@dryrun/engine';

export const MODULE_NUMBERS: Record<ConceptId, string> = {
  recursion: 'Module 01',
  references: 'Module 02',
  closures: 'Module 03',
  'event-loop': 'Module 04',
};

export const CONCEPT_TITLES: Record<ConceptId, string> = {
  recursion: 'Recursion',
  references: 'References',
  closures: 'Closures',
  'event-loop': 'Event Loop',
};

export const ROLE_LABELS = {
  diagnostic: 'Part 1: Diagnostic',
  'transfer-probe': 'Part 2: Transfer Check',
} as const;
