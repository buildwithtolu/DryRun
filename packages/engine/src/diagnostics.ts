import { getMisconceptionMeta } from './misconceptions';
import type {
  AttemptLedger,
  CalibrationBias,
  Challenge,
  CheckpointAttemptRecord,
  ConceptDiagnosticSummary,
  ConceptId,
  ConfidenceLevel,
  MasteryQuadrant,
  MisconceptionId,
  MisconceptionRepairStatus,
  MisconceptionReportItem,
  SessionDiagnosticReport,
} from './types';

const ALL_CONCEPTS: ConceptId[] = ['recursion', 'references', 'closures', 'event-loop'];

export const CONFIDENCE_WEIGHTS: Record<ConfidenceLevel, number> = {
  guess: 0.33,
  unsure: 0.66,
  certain: 1.0,
};

export function makeCheckpointKey(challengeId: string, checkpointId: string): string {
  return `${challengeId}::${checkpointId}`;
}

export function createEmptyLedger(): AttemptLedger {
  return {
    firstAttempts: {},
    latestAttempts: {},
    totalSubmissions: 0,
  };
}

export function classifyQuadrant(
  isCorrect: boolean,
  confidence: ConfidenceLevel
): MasteryQuadrant {
  if (isCorrect) {
    return confidence === 'certain' ? 'verified-mastery' : 'fragile-guess';
  }
  return confidence === 'certain' ? 'illusion-of-competence' : 'conscious-gap';
}

export function recordCheckpointAttempt(
  ledger: AttemptLedger,
  input: Omit<CheckpointAttemptRecord, 'quadrant' | 'attemptNumber'>
): AttemptLedger {
  const key = makeCheckpointKey(input.challengeId, input.checkpointId);
  const existingFirst = ledger.firstAttempts[key];
  const existingLatest = ledger.latestAttempts[key];
  const attemptNumber = existingLatest ? existingLatest.attemptNumber + 1 : 1;

  const record: CheckpointAttemptRecord = {
    ...input,
    quadrant: classifyQuadrant(input.isCorrect, input.confidence),
    attemptNumber,
  };

  return {
    firstAttempts: existingFirst
      ? ledger.firstAttempts
      : { ...ledger.firstAttempts, [key]: record },
    latestAttempts: {
      ...ledger.latestAttempts,
      [key]: record,
    },
    totalSubmissions: ledger.totalSubmissions + 1,
  };
}

function pctOrNull(correct: number, total: number): number | null {
  if (total === 0) return null;
  return Math.round((correct / total) * 100);
}

function classifyCalibrationBias(meanSignedBias: number): CalibrationBias {
  if (meanSignedBias > 0.12) return 'overconfident';
  if (meanSignedBias < -0.12) return 'underconfident';
  return 'well-calibrated';
}

function buildCalibrationInterpretation(
  total: number,
  overallAccuracyPct: number,
  bias: CalibrationBias,
  illusionCount: number
): string {
  if (total === 0) {
    return 'Complete at least one prediction gate to measure confidence calibration.';
  }
  if (overallAccuracyPct < 50 && illusionCount === 0) {
    return bias === 'overconfident'
      ? 'Conscious knowledge gap: accuracy is low with zero high-confidence misses. Average confidence still exceeded accuracy, though you recognized uncertainty rather than falling into an illusion of competence.'
      : 'Conscious knowledge gap: accuracy is low with zero high-confidence misses. You recognized uncertainty rather than falling into an illusion of competence.';
  }
  if (illusionCount > 0 && bias === 'overconfident') {
    return `Overconfident calibration (${illusionCount} high-confidence miss${illusionCount === 1 ? '' : 'es'}): mental model felt certain where machine execution diverged.`;
  }
  if (bias === 'overconfident') {
    return 'Mild overconfidence: average confidence exceeded actual execution accuracy.';
  }
  if (bias === 'underconfident') {
    return 'Underconfident calibration: your predictions outperformed your self-rated confidence.';
  }
  return 'Well-calibrated mastery: your confidence closely tracks actual machine execution.';
}

export function buildSessionDiagnosticReport(
  ledger: AttemptLedger,
  curriculum: Challenge[] = []
): SessionDiagnosticReport {
  const firstEntries = Object.entries(ledger.firstAttempts);
  const firstRecords = firstEntries.map(([, rec]) => rec);
  const total = firstRecords.length;

  const correctCount = firstRecords.filter((r) => r.isCorrect).length;
  const overallPct = total === 0 ? 0 : Math.round((correctCount / total) * 100);

  const diagRecords = firstRecords.filter((r) => r.role === 'diagnostic');
  const transferRecords = firstRecords.filter((r) => r.role === 'transfer-probe');

  const diagnosticPct = pctOrNull(
    diagRecords.filter((r) => r.isCorrect).length,
    diagRecords.length
  );
  const transferPct = pctOrNull(
    transferRecords.filter((r) => r.isCorrect).length,
    transferRecords.length
  );
  const transferGainPct =
    diagnosticPct !== null && transferPct !== null ? transferPct - diagnosticPct : null;

  const illusionKeys = firstEntries
    .filter(([, rec]) => !rec.isCorrect && rec.confidence === 'certain')
    .map(([key]) => key);

  const illusionCount = illusionKeys.length;
  const illusionRatePct = total === 0 ? 0 : Math.round((illusionCount / total) * 100);

  // Brier-style calibration + signed directional bias
  let brierSum = 0;
  let signedBiasSum = 0;
  for (const rec of firstRecords) {
    const c = CONFIDENCE_WEIGHTS[rec.confidence];
    const y = rec.isCorrect ? 1 : 0;
    brierSum += (c - y) * (c - y);
    signedBiasSum += c - y;
  }

  const rawBrier = total === 0 ? 0 : Number((brierSum / total).toFixed(4));
  const calibrationScore = total === 0 ? 0 : Math.round(100 * (1 - brierSum / total));
  const meanSignedBias = total === 0 ? 0 : Number((signedBiasSum / total).toFixed(4));
  const bias = classifyCalibrationBias(meanSignedBias);

  const quadrants: Record<MasteryQuadrant, number> = {
    'verified-mastery': 0,
    'fragile-guess': 0,
    'illusion-of-competence': 0,
    'conscious-gap': 0,
  };
  for (const rec of firstRecords) {
    quadrants[rec.quadrant] += 1;
  }

  // Per-concept breakdown
  const byConcept = {} as Record<ConceptId, ConceptDiagnosticSummary>;
  for (const conceptId of ALL_CONCEPTS) {
    const cDiag = diagRecords.filter((r) => r.conceptId === conceptId);
    const cTrans = transferRecords.filter((r) => r.conceptId === conceptId);
    const cDiagCorrect = cDiag.filter((r) => r.isCorrect).length;
    const cTransCorrect = cTrans.filter((r) => r.isCorrect).length;
    const cDiagPct = pctOrNull(cDiagCorrect, cDiag.length);
    const cTransPct = pctOrNull(cTransCorrect, cTrans.length);
    const cIllusions = firstRecords.filter(
      (r) => r.conceptId === conceptId && !r.isCorrect && r.confidence === 'certain'
    ).length;

    byConcept[conceptId] = {
      conceptId,
      diagnosticAnswered: cDiag.length,
      diagnosticCorrect: cDiagCorrect,
      diagnosticAccuracyPct: cDiagPct,
      transferAnswered: cTrans.length,
      transferCorrect: cTransCorrect,
      transferAccuracyPct: cTransPct,
      transferGainPct: cDiagPct !== null && cTransPct !== null ? cTransPct - cDiagPct : null,
      illusionCount: cIllusions,
    };
  }

  // Misconception profile & unseen transfer repair verification
  const triggeredIds = new Set<MisconceptionId>();
  for (const rec of firstRecords) {
    if (!rec.isCorrect && rec.misconceptionId) {
      triggeredIds.add(rec.misconceptionId);
    }
  }

  const misconceptions: MisconceptionReportItem[] = [];
  for (const misconceptionId of triggeredIds) {
    const meta = getMisconceptionMeta(misconceptionId);
    const triggers = firstRecords.filter(
      (r) => !r.isCorrect && r.misconceptionId === misconceptionId
    );
    const challengeIds = Array.from(new Set(triggers.map((t) => t.challengeId)));
    const highConfidenceTriggerCount = triggers.filter((t) => t.confidence === 'certain').length;

    // Check whether triggered on transfer-probe vs only diagnostic, and whether paired transfer-probe was completed cleanly.
    const triggeredOnTransfer = triggers.some((t) => t.role === 'transfer-probe');
    let status: MisconceptionRepairStatus;

    if (triggeredOnTransfer) {
      status = 'still-active';
    } else {
      const triggeredPairIds = Array.from(new Set(triggers.map((t) => t.pairId)));
      const allPairedTransfersCompleted = triggeredPairIds.every((pairId) => {
        const transferChallenge = curriculum.find(
          (ch) => ch.pairId === pairId && ch.role === 'transfer-probe'
        );
        const answeredTransferForPair = transferRecords.filter((r) => r.pairId === pairId);
        if (transferChallenge) {
          return answeredTransferForPair.length >= transferChallenge.checkpoints.length;
        }
        return answeredTransferForPair.length > 0;
      });

      if (!allPairedTransfersCompleted) {
        status = 'awaiting-transfer';
      } else {
        const allPairedTransfersPassed = triggeredPairIds.every((pairId) => {
          const answeredTransferForPair = transferRecords.filter((r) => r.pairId === pairId);
          return (
            answeredTransferForPair.length > 0 &&
            answeredTransferForPair.every((r) => r.isCorrect)
          );
        });
        status = allPairedTransfersPassed ? 'repaired-on-transfer' : 'still-active';
      }
    }

    misconceptions.push({
      misconceptionId,
      meta,
      triggeredInChallengeIds: challengeIds,
      highConfidenceTriggerCount,
      status,
    });
  }

  let retryImprovementCount = 0;
  for (const [key, firstRec] of firstEntries) {
    const latestRec = ledger.latestAttempts[key];
    if (!firstRec.isCorrect && latestRec && latestRec.isCorrect) {
      retryImprovementCount += 1;
    }
  }

  return {
    totalFirstAttempts: total,
    accuracy: {
      overallPct,
      correctCount,
      diagnosticPct,
      transferPct,
      transferGainPct,
    },
    illusionOfCompetence: {
      count: illusionCount,
      ratePct: illusionRatePct,
      checkpointKeys: illusionKeys,
    },
    calibration: {
      score: calibrationScore,
      rawBrier,
      meanSignedBias,
      bias,
      interpretation: buildCalibrationInterpretation(total, overallPct, bias, illusionCount),
    },
    quadrants,
    misconceptions,
    byConcept,
    retryImprovementCount,
  };
}
