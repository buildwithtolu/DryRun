import type { ConceptId } from '@dryrun/engine';

export const CONCEPT_TITLES: Record<ConceptId, string> = {
  recursion: 'Recursion',
  references: 'References',
  closures: 'Closures',
  'event-loop': 'Event Loop',
};

export const ROLE_LABELS = {
  diagnostic: 'Diagnostic',
  'transfer-probe': 'Transfer check',
} as const;
