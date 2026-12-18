import { describe, expect, it } from 'vitest';
import {
  buildSessionDiagnosticReport,
  createEmptyLedger,
  recordCheckpointAttempt,
  type Challenge,
} from '@dryrun/engine';

const stubCurriculum: Challenge[] = [
  {
    id: 'rec-diag',
    conceptId: 'recursion',
    role: 'diagnostic',
    pairId: 'pair-rec',
    title: 'Diag',
    subtitle: '',
    code: '',
    expectedFinalConsole: [],
    visiblePanels: ['console'],
    steps: [],
    checkpoints: [{ id: 'cp1' } as Challenge['checkpoints'][number]],
  },
  {
    id: 'rec-transfer',
    conceptId: 'recursion',
    role: 'transfer-probe',
    pairId: 'pair-rec',
    title: 'Transfer',
    subtitle: '',
    code: '',
    expectedFinalConsole: [],
    visiblePanels: ['console'],
    steps: [],
    checkpoints: [{ id: 'cp1' } as Challenge['checkpoints'][number]],
  },
];

describe('Diagnostics, Calibration & Transfer Verification Engine', () => {
  it('preserves immutable firstAttempts across retries and tracks retryImprovementCount separately', () => {
    let ledger = createEmptyLedger();

    // First attempt: Certain + Wrong -> Illusion of Competence
    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong',
      confidence: 'certain',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });

    // Retry on same checkpoint: Certain + Right
    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-right',
      confidence: 'certain',
      isCorrect: true,
    });

    const report = buildSessionDiagnosticReport(ledger, stubCurriculum);
    // First-attempt diagnostic accuracy stays honest (0%), not inflated by retry!
    expect(report.accuracy.overallPct).toBe(0);
    expect(report.illusionOfCompetence.count).toBe(1);
    expect(report.retryImprovementCount).toBe(1);
    expect(report.misconceptions[0]?.status).toBe('awaiting-transfer');
  });

  it('transitions misconception status from awaiting-transfer -> repaired-on-transfer when unseen transfer passes', () => {
    let ledger = createEmptyLedger();

    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong',
      confidence: 'certain',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });

    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-transfer',
      conceptId: 'recursion',
      role: 'transfer-probe',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-right',
      confidence: 'certain',
      isCorrect: true,
    });

    const report = buildSessionDiagnosticReport(ledger, stubCurriculum);
    expect(report.accuracy.diagnosticPct).toBe(0);
    expect(report.accuracy.transferPct).toBe(100);
    expect(report.accuracy.transferGainPct).toBe(100);
    expect(report.misconceptions[0]?.status).toBe('repaired-on-transfer');
  });

  it('marks misconception still-active if re-triggered on transfer-probe', () => {
    let ledger = createEmptyLedger();

    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong',
      confidence: 'unsure',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });

    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-transfer',
      conceptId: 'recursion',
      role: 'transfer-probe',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong-2',
      confidence: 'certain',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });

    const report = buildSessionDiagnosticReport(ledger, stubCurriculum);
    expect(report.misconceptions[0]?.status).toBe('still-active');
  });

  it('keeps diagnostic misconception still-active if transfer probe completes with another failure, and marks repaired-on-transfer only after 100% completion', () => {
    const multiCheckpointCurriculum: Challenge[] = [
      stubCurriculum[0]!,
      {
        ...stubCurriculum[1]!,
        checkpoints: [
          { id: 'cp1' } as Challenge['checkpoints'][number],
          { id: 'cp2' } as Challenge['checkpoints'][number],
        ],
      },
    ];

    let ledger = createEmptyLedger();
    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong',
      confidence: 'certain',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });
    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-transfer',
      conceptId: 'recursion',
      role: 'transfer-probe',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-right',
      confidence: 'certain',
      isCorrect: true,
    });

    // Only 1 of 2 transfer checkpoints answered -> still awaiting-transfer
    const partialReport = buildSessionDiagnosticReport(ledger, multiCheckpointCurriculum);
    expect(
      partialReport.misconceptions.find((m) => m.misconceptionId === 'STACK_COLLAPSE')?.status
    ).toBe('awaiting-transfer');

    // Failing cp2 on the transfer probe means the concept did NOT cleanly transfer -> still-active
    const failedTransferLedger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-transfer',
      conceptId: 'recursion',
      role: 'transfer-probe',
      pairId: 'pair-rec',
      checkpointId: 'cp2',
      selectedOptionId: 'opt-other-wrong',
      confidence: 'unsure',
      isCorrect: false,
      misconceptionId: 'POST_CALL_BLINDNESS',
    });
    const failedReport = buildSessionDiagnosticReport(
      failedTransferLedger,
      multiCheckpointCurriculum
    );
    expect(
      failedReport.misconceptions.find((m) => m.misconceptionId === 'STACK_COLLAPSE')?.status
    ).toBe('still-active');
    expect(
      failedReport.misconceptions.find((m) => m.misconceptionId === 'POST_CALL_BLINDNESS')?.status
    ).toBe('still-active');

    // Passing cp2 on the transfer probe -> repaired-on-transfer
    const passedTransferLedger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-transfer',
      conceptId: 'recursion',
      role: 'transfer-probe',
      pairId: 'pair-rec',
      checkpointId: 'cp2',
      selectedOptionId: 'opt-right-2',
      confidence: 'certain',
      isCorrect: true,
    });
    const passedReport = buildSessionDiagnosticReport(
      passedTransferLedger,
      multiCheckpointCurriculum
    );
    expect(
      passedReport.misconceptions.find((m) => m.misconceptionId === 'STACK_COLLAPSE')?.status
    ).toBe('repaired-on-transfer');
  });

  it('handles the "0% Accuracy + All Guess" edge case cleanly without confusing calibration for mastery', () => {
    let ledger = createEmptyLedger();

    ledger = recordCheckpointAttempt(ledger, {
      challengeId: 'rec-diag',
      conceptId: 'recursion',
      role: 'diagnostic',
      pairId: 'pair-rec',
      checkpointId: 'cp1',
      selectedOptionId: 'opt-wrong',
      confidence: 'guess',
      isCorrect: false,
      misconceptionId: 'STACK_COLLAPSE',
    });

    const report = buildSessionDiagnosticReport(ledger, stubCurriculum);
    expect(report.accuracy.overallPct).toBe(0);
    expect(report.illusionOfCompetence.count).toBe(0);
    expect(report.calibration.score).toBe(89); // 100 * (1 - 0.33^2) = 89
    expect(report.quadrants['conscious-gap']).toBe(1);
    expect(report.calibration.interpretation).toContain('Conscious knowledge gap');
    expect(report.calibration.interpretation).not.toContain('mastery');
  });
});
