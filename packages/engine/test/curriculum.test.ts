import { describe, expect, it } from 'vitest';
import {
  CURRICULUM,
  MODULES,
  buildSessionDiagnosticReport,
  createEmptyLedger,
  createRunnerState,
  getActiveCheckpoint,
  getCurrentSnapshot,
  getPairedChallenge,
  recordCheckpointAttempt,
  stepForward,
  submitPrediction,
  submitWhyCheck,
  switchRunnerMode,
  type Challenge,
  type ConfidenceLevel,
} from '@dryrun/engine';

function runChallengeToCompletion(
  challenge: Challenge,
  pickOption: (cpIndex: number, cp: Challenge['checkpoints'][number]) => {
    optionId: string;
    confidence: ConfidenceLevel;
  },
  ledger = createEmptyLedger()
) {
  let state = createRunnerState(challenge);
  let cpIndex = 0;

  while (state.phase !== 'completed') {
    if (state.phase === 'stepping') {
      state = stepForward(challenge, state);
      continue;
    }

    if (state.phase === 'awaiting-prediction') {
      const cp = getActiveCheckpoint(challenge, state);
      expect(cp).not.toBeNull();
      const { optionId, confidence } = pickOption(cpIndex, cp!);
      cpIndex += 1;

      state = submitPrediction(challenge, state, optionId, confidence);
      const res = state.resolutions[cp!.id]!;

      ledger = recordCheckpointAttempt(ledger, {
        challengeId: challenge.id,
        conceptId: challenge.conceptId,
        role: challenge.role,
        pairId: challenge.pairId,
        checkpointId: cp!.id,
        selectedOptionId: optionId,
        confidence,
        isCorrect: res.isCorrect,
        misconceptionId: res.misconceptionId,
      });

      if (state.phase === 'awaiting-why-check') {
        const rightWhy = cp!.whyCheck.choices.find((c) => c.isCorrect)!;
        const whyResult = submitWhyCheck(challenge, state, rightWhy.id);
        expect(whyResult.choiceCorrect).toBe(true);
        state = whyResult.state;
      }
    }
  }

  return { state, ledger };
}

describe('Curated Curriculum End-to-End Engine Walkthroughs', () => {
  it('contains 4 modules (8 challenges + 4 perturb variants) with valid pairing', () => {
    expect(MODULES).toHaveLength(4);
    expect(CURRICULUM).toHaveLength(8);
    for (const ch of CURRICULUM) {
      const paired = getPairedChallenge(ch);
      expect(paired).toBeDefined();
      expect(paired?.conceptId).toBe(ch.conceptId);
      expect(paired?.role).not.toBe(ch.role);
    }
  });

  it('completes all 8 challenges cleanly with 100% accuracy and 0 illusions when predicted accurately', () => {
    let ledger = createEmptyLedger();

    for (const ch of CURRICULUM) {
      const result = runChallengeToCompletion(
        ch,
        (_idx, cp) => ({
          optionId: cp.options.find((o) => o.isCorrect)!.id,
          confidence: 'certain',
        }),
        ledger
      );
      ledger = result.ledger;
      expect(result.state.phase).toBe('completed');
      expect(getCurrentSnapshot(ch, result.state).consoleOutput).toEqual(ch.expectedFinalConsole);
    }

    const report = buildSessionDiagnosticReport(ledger, CURRICULUM);
    expect(report.accuracy.overallPct).toBe(100);
    expect(report.illusionOfCompetence.count).toBe(0);
    expect(report.calibration.score).toBe(100);
    expect(report.misconceptions).toHaveLength(0);
  });

  it('detects Illusion of Competence on diagnostic misses, enforces whyCheck, and verifies transfer repair', () => {
    let ledger = createEmptyLedger();

    for (const ch of CURRICULUM) {
      const result = runChallengeToCompletion(
        ch,
        (_idx, cp) => {
          if (ch.role === 'diagnostic') {
            return {
              optionId: cp.options.find((o) => !o.isCorrect)!.id,
              confidence: 'certain',
            };
          }
          return {
            optionId: cp.options.find((o) => o.isCorrect)!.id,
            confidence: 'certain',
          };
        },
        ledger
      );
      ledger = result.ledger;
      expect(result.state.phase).toBe('completed');
    }

    const report = buildSessionDiagnosticReport(ledger, CURRICULUM);
    expect(report.accuracy.diagnosticPct).toBe(0);
    expect(report.accuracy.transferPct).toBe(100);
    expect(report.accuracy.transferGainPct).toBe(100);
    expect(report.illusionOfCompetence.count).toBeGreaterThan(0);
    expect(report.misconceptions.length).toBeGreaterThan(0);
    for (const item of report.misconceptions) {
      expect(item.status).toBe('repaired-on-transfer');
    }
  });

  it('runs all 4 perturbVariants cleanly in perturb mode', () => {
    const withPerturb = CURRICULUM.filter((ch) => ch.perturbVariant);
    expect(withPerturb).toHaveLength(4);

    for (const ch of withPerturb) {
      let state = switchRunnerMode(ch, 'perturb');
      while (state.phase !== 'completed') {
        state = stepForward(ch, state);
      }
      expect(getCurrentSnapshot(ch, state).consoleOutput).toEqual(
        ch.perturbVariant!.expectedFinalConsole
      );
    }
  });
});
