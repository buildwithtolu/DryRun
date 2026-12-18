import { describe, expect, it } from 'vitest';
import {
  canAutoAdvance,
  createRunnerState,
  getActiveCheckpoint,
  getCurrentSnapshot,
  scrubToStep,
  stepForward,
  submitPrediction,
  submitWhyCheck,
  switchRunnerMode,
  type Challenge,
  type RuntimeSnapshot,
} from '@dryrun/engine';

function makeSnap(stepIndex: number, line: number, consoleOutput: string[]): RuntimeSnapshot {
  return {
    stepIndex,
    line,
    annotation: `Step ${stepIndex}`,
    callStack: [],
    heap: [],
    closureEnvs: [],
    microtaskQueue: [],
    macrotaskQueue: [],
    consoleOutput,
  };
}

const mockChallenge: Challenge = {
  id: 'test-rec-diag',
  conceptId: 'recursion',
  role: 'diagnostic',
  pairId: 'pair-rec',
  title: 'Test Recursion Unwind',
  subtitle: 'Verify gate locking and why-check invariants',
  code: 'function f(n) {\n  if (n === 0) return;\n  f(n - 1);\n  console.log(n);\n}\nf(2);',
  expectedFinalConsole: ['1', '2'],
  visiblePanels: ['stack', 'console'],
  steps: [
    makeSnap(0, 6, []),
    makeSnap(1, 2, []),
    makeSnap(2, 4, ['1']),
    makeSnap(3, 4, ['1', '2']),
  ],
  checkpoints: [
    {
      id: 'cp-1',
      gateBeforeStepIndex: 2,
      prompt: 'After base case returns, what prints first?',
      focusPanel: 'console',
      consolidationNote: 'LIFO call stack unwinds innermost frame n=1 first.',
      options: [
        {
          id: 'opt-right',
          label: 'Prints "1"',
          ghostDelta: { kind: 'console-next', predictedOutput: ['1'] },
          isCorrect: true,
          divergenceSummary: 'Frame f(1) resumes right after f(0) returns.',
        },
        {
          id: 'opt-wrong',
          label: 'Prints nothing (exits immediately)',
          ghostDelta: { kind: 'console-next', predictedOutput: [] },
          isCorrect: false,
          misconceptionId: 'STACK_COLLAPSE',
          divergenceSummary: 'You predicted immediate exit; f(1) and f(2) were still suspended on the stack.',
        },
      ],
      whyCheck: {
        question: 'Why did execution continue after n === 0 returned?',
        choices: [
          { id: 'w-wrong', text: 'Because return restarts the function.', isCorrect: false },
          {
            id: 'w-right',
            text: 'Because return only pops f(0), resuming suspended caller f(1).',
            isCorrect: true,
          },
        ],
      },
    },
  ],
  perturbVariant: {
    label: 'Log before recursive call',
    code: 'function f(n) {\n  if (n === 0) return;\n  console.log(n);\n  f(n - 1);\n}\nf(2);',
    expectedFinalConsole: ['2', '1'],
    steps: [makeSnap(0, 6, []), makeSnap(1, 3, ['2']), makeSnap(2, 3, ['2', '1'])],
    takeaway: 'Moving work before the recursive call shifts execution from unwind order to call order.',
  },
};

describe('Runner State Machine Invariants', () => {
  it('auto-steps to checkpoint gate and refuses to bypass gate via stepForward or scrubToStep', () => {
    let state = createRunnerState(mockChallenge);
    expect(state.phase).toBe('stepping');
    expect(canAutoAdvance(state)).toBe(true);

    // Step 0 -> Step 1: Step 2 has a checkpoint gate, so phase immediately locks at awaiting-prediction!
    state = stepForward(mockChallenge, state);
    expect(state.viewingStepIndex).toBe(1);
    expect(state.unlockedMaxStepIndex).toBe(1);
    expect(state.phase).toBe('awaiting-prediction');
    expect(canAutoAdvance(state)).toBe(false);
    expect(getActiveCheckpoint(mockChallenge, state)?.id).toBe('cp-1');

    // Attempt repeated stepForward calls -> strictly blocked at step 1!
    const afterBypassAttempt = stepForward(mockChallenge, stepForward(mockChallenge, state));
    expect(afterBypassAttempt.unlockedMaxStepIndex).toBe(1);
    expect(afterBypassAttempt.viewingStepIndex).toBe(1);

    // Attempt scrubToStep past gate -> clamped strictly to unlockedMaxStepIndex (1)!
    const afterScrubPastGate = scrubToStep(mockChallenge, state, 3);
    expect(afterScrubPastGate.viewingStepIndex).toBe(1);

    // Backward scrubbing to step 0 works cleanly without unlocking anything new
    const scrubbedBack = scrubToStep(mockChallenge, state, 0);
    expect(scrubbedBack.viewingStepIndex).toBe(0);
    expect(scrubbedBack.unlockedMaxStepIndex).toBe(1);
    expect(getCurrentSnapshot(mockChallenge, scrubbedBack).stepIndex).toBe(0);

    // Stepping forward from scrubbed step 0 returns to step 1 while remaining gated
    const steppedBackToGate = stepForward(mockChallenge, scrubbedBack);
    expect(steppedBackToGate.viewingStepIndex).toBe(1);
    expect(steppedBackToGate.phase).toBe('awaiting-prediction');
  });

  it('unlocks immediately on a correct prediction without blocking on whyCheck, and attaches luckyGuessNote only on Guess', () => {
    let state = stepForward(mockChallenge, createRunnerState(mockChallenge));
    state = submitPrediction(mockChallenge, state, 'opt-right', 'guess');

    expect(state.viewingStepIndex).toBe(2);
    expect(state.unlockedMaxStepIndex).toBe(2);
    expect(state.phase).toBe('stepping');
    const res = state.resolutions['cp-1'];
    expect(res?.isCorrect).toBe(true);
    expect(res?.whyCheckPassed).toBe(true);
    expect(res?.illusionAlert).toBe(false);
    expect(res?.luckyGuessNote).toContain('LIFO call stack');

    // Next step completes the challenge
    state = stepForward(mockChallenge, state);
    expect(state.viewingStepIndex).toBe(3);
    expect(state.phase).toBe('completed');
  });

  it('flags Illusion of Competence on Certain+Wrong and locks progression until whyCheck passes', () => {
    let state = stepForward(mockChallenge, createRunnerState(mockChallenge));
    state = submitPrediction(mockChallenge, state, 'opt-wrong', 'certain');

    // Unlocks step 2 so learner observes actual machine state + ghost diff, but locks onward stepping!
    expect(state.viewingStepIndex).toBe(2);
    expect(state.unlockedMaxStepIndex).toBe(2);
    expect(state.phase).toBe('awaiting-why-check');

    const res = state.resolutions['cp-1'];
    expect(res?.isCorrect).toBe(false);
    expect(res?.illusionAlert).toBe(true);
    expect(res?.misconceptionId).toBe('STACK_COLLAPSE');
    expect(res?.ghostComparison.matched).toBe(false);

    // Cannot step forward past step 2 while awaiting why-check
    expect(stepForward(mockChallenge, state).unlockedMaxStepIndex).toBe(2);

    // Wrong why-check choice increments wrongWhyAttempts and stays locked
    const wrongWhy = submitWhyCheck(mockChallenge, state, 'w-wrong');
    expect(wrongWhy.choiceCorrect).toBe(false);
    expect(wrongWhy.state.phase).toBe('awaiting-why-check');
    expect(wrongWhy.state.resolutions['cp-1']?.wrongWhyAttempts).toBe(1);

    // Correct why-check choice unlocks onward progression
    const rightWhy = submitWhyCheck(mockChallenge, wrongWhy.state, 'w-right');
    expect(rightWhy.choiceCorrect).toBe(true);
    expect(rightWhy.state.phase).toBe('stepping');

    const finalState = stepForward(mockChallenge, rightWhy.state);
    expect(finalState.phase).toBe('completed');
    expect(finalState.viewingStepIndex).toBe(3);
  });

  it('runs perturbVariant cleanly without checkpoint locks', () => {
    let pState = switchRunnerMode(mockChallenge, 'perturb');
    expect(pState.mode).toBe('perturb');
    expect(pState.phase).toBe('stepping');
    pState = stepForward(mockChallenge, pState);
    pState = stepForward(mockChallenge, pState);
    expect(pState.phase).toBe('completed');
    expect(getCurrentSnapshot(mockChallenge, pState).consoleOutput).toEqual(['2', '1']);
  });

  it('tracks lastResolvedCheckpointId across consecutive back-to-back checkpoints', () => {
    const backToBackChallenge: Challenge = {
      ...mockChallenge,
      checkpoints: [
        mockChallenge.checkpoints[0]!,
        {
          id: 'cp-2',
          gateBeforeStepIndex: 3,
          prompt: 'Next output?',
          focusPanel: 'console',
          consolidationNote: 'Second consecutive gate note.',
          options: [
            {
              id: 'cp2-right',
              label: '["1", "2"]',
              ghostDelta: { kind: 'console-next', predictedOutput: ['1', '2'] },
              isCorrect: true,
              divergenceSummary: 'Matches.',
            },
            {
              id: 'cp2-wrong',
              label: '["2", "1"]',
              ghostDelta: { kind: 'console-next', predictedOutput: ['2', '1'] },
              isCorrect: false,
              misconceptionId: 'POST_CALL_BLINDNESS',
              divergenceSummary: 'Reversed.',
            },
          ],
          whyCheck: {
            question: 'Why?',
            choices: [
              { id: 'y', text: 'LIFO.', isCorrect: true },
              { id: 'n', text: 'FIFO.', isCorrect: false },
            ],
          },
        },
      ],
    };

    let state = stepForward(backToBackChallenge, createRunnerState(backToBackChallenge));
    expect(state.lastResolvedCheckpointId).toBeNull();
    expect(state.activeCheckpointId).toBe('cp-1');

    // Resolve cp-1 rightly on step 2: activeCheckpointId immediately moves to cp-2,
    // while lastResolvedCheckpointId preserves 'cp-1' so UI can show its confirmation!
    state = submitPrediction(backToBackChallenge, state, 'opt-right', 'certain');
    expect(state.viewingStepIndex).toBe(2);
    expect(state.phase).toBe('awaiting-prediction');
    expect(state.activeCheckpointId).toBe('cp-2');
    expect(state.lastResolvedCheckpointId).toBe('cp-1');

    // Scrubbing back clears lastResolvedCheckpointId
    const scrubbed = scrubToStep(backToBackChallenge, state, 1);
    expect(scrubbed.lastResolvedCheckpointId).toBeNull();
  });
});
