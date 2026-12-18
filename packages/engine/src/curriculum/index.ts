import type { Challenge, ConceptId } from '../types';
import { closuresChallenges } from './closures';
import { eventLoopChallenges } from './eventLoop';
import { recursionChallenges } from './recursion';
import { referencesChallenges } from './references';

export interface ModuleMetadata {
  conceptId: ConceptId;
  title: string;
  tagline: string;
  evidenceBadge: string;
  diagnosticId: string;
  transferId: string;
}

export const MODULES: ModuleMetadata[] = [
  {
    conceptId: 'recursion',
    title: 'Recursion & Call-Stack Unwinding',
    tagline: 'Why hitting the base case does not end the function: LIFO suspended frames.',
    evidenceBadge: 'OCR A-Level Examiners’ Report',
    diagnosticId: 'rec-diag',
    transferId: 'rec-transfer',
  },
  {
    conceptId: 'references',
    title: 'References, Aliasing & Mutation',
    tagline: 'Heap pointers vs. copies, reassignment vs. mutation, and shallow spread traps.',
    evidenceBadge: 'Stack Overflow · AP CS A',
    diagnosticId: 'ref-diag',
    transferId: 'ref-transfer',
  },
  {
    conceptId: 'closures',
    title: 'Closures & Lexical Scope',
    tagline: 'Live environment bindings vs. frozen snapshots across loops and factories.',
    evidenceBadge: 'Stack Overflow (1.6M+ views)',
    diagnosticId: 'clo-diag',
    transferId: 'clo-transfer',
  },
  {
    conceptId: 'event-loop',
    title: 'Async & the Event Loop',
    tagline: 'How synchronous code, Promises / await, and 0ms timers actually line up.',
    evidenceBadge: 'Stack Overflow (2.2M+ views)',
    diagnosticId: 'async-diag',
    transferId: 'async-transfer',
  },
];

export const CURRICULUM: Challenge[] = [
  ...recursionChallenges,
  ...referencesChallenges,
  ...closuresChallenges,
  ...eventLoopChallenges,
];

export function getChallengeById(id: string): Challenge | undefined {
  return CURRICULUM.find((ch) => ch.id === id);
}

export function getPairedChallenge(challenge: Challenge): Challenge | undefined {
  const targetRole = challenge.role === 'diagnostic' ? 'transfer-probe' : 'diagnostic';
  return CURRICULUM.find((ch) => ch.pairId === challenge.pairId && ch.role === targetRole);
}

export { recursionChallenges, referencesChallenges, closuresChallenges, eventLoopChallenges };
