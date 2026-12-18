import {
  CURRICULUM,
  createEmptyLedger,
  getChallengeById,
  recordCheckpointAttempt,
  type AttemptLedger,
  type ConfidenceLevel,
} from '@dryrun/engine';

function addSample(
  ledger: AttemptLedger,
  challengeId: string,
  checkpointIdx: number,
  isCorrect: boolean,
  confidence: ConfidenceLevel
): AttemptLedger {
  const ch = getChallengeById(challengeId);
  const cp = ch?.checkpoints[checkpointIdx];
  if (!ch || !cp) return ledger;

  const opt = isCorrect
    ? cp.options.find((o) => o.isCorrect)
    : cp.options.find((o) => !o.isCorrect);
  if (!opt) return ledger;

  return recordCheckpointAttempt(ledger, {
    challengeId: ch.id,
    conceptId: ch.conceptId,
    role: ch.role,
    pairId: ch.pairId,
    checkpointId: cp.id,
    selectedOptionId: opt.id,
    confidence,
    isCorrect: opt.isCorrect,
    misconceptionId: opt.isCorrect ? undefined : opt.misconceptionId,
  });
}

export function buildSampleLedger(): AttemptLedger {
  let ledger = createEmptyLedger();

  // Module 1 (Recursion): Illusion on diagnostic -> Repaired on Transfer
  ledger = addSample(ledger, 'rec-diag', 0, false, 'certain');
  ledger = addSample(ledger, 'rec-diag', 1, true, 'certain');
  ledger = addSample(ledger, 'rec-transfer', 0, true, 'certain');
  ledger = addSample(ledger, 'rec-transfer', 1, true, 'certain');

  // Module 2 (References): Mix of Fragile Guess & Still Active misconceptions
  ledger = addSample(ledger, 'ref-diag', 0, true, 'guess');
  ledger = addSample(ledger, 'ref-diag', 1, false, 'certain');
  ledger = addSample(ledger, 'ref-diag', 2, false, 'unsure');
  ledger = addSample(ledger, 'ref-transfer', 0, true, 'certain');
  ledger = addSample(ledger, 'ref-transfer', 1, false, 'certain');

  // Module 3 (Closures): Diagnostic triggered SHARED_LOOP_BINDING -> Awaiting Transfer
  ledger = addSample(ledger, 'clo-diag', 0, false, 'certain');
  ledger = addSample(ledger, 'clo-diag', 1, true, 'unsure');

  // Module 4 (Event Loop): Clean mastery across Diagnostic & Transfer
  ledger = addSample(ledger, 'async-diag', 0, true, 'certain');
  ledger = addSample(ledger, 'async-diag', 1, true, 'certain');
  ledger = addSample(ledger, 'async-diag', 2, true, 'certain');
  ledger = addSample(ledger, 'async-transfer', 0, true, 'certain');
  ledger = addSample(ledger, 'async-transfer', 1, true, 'certain');

  return ledger;
}

export const SAMPLE_CURRICULUM = CURRICULUM;
