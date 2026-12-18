import { computeGhostComparison } from './differ';
import type {
  Challenge,
  Checkpoint,
  CheckpointResolution,
  ConfidenceLevel,
  RunnerMode,
  RunnerPhase,
  RunnerState,
  RuntimeSnapshot,
} from './types';

function getStepsForMode(challenge: Challenge, mode: RunnerMode): RuntimeSnapshot[] {
  if (mode === 'perturb' && challenge.perturbVariant) {
    return challenge.perturbVariant.steps;
  }
  return challenge.steps;
}

function findGateAtNextStep(
  challenge: Challenge,
  mode: RunnerMode,
  nextStepIndex: number,
  resolutions: Record<string, CheckpointResolution>
): Checkpoint | undefined {
  if (mode === 'perturb') {
    return undefined;
  }
  return challenge.checkpoints.find(
    (cp) => cp.gateBeforeStepIndex === nextStepIndex && !resolutions[cp.id]
  );
}

function computePhaseAtPosition(
  challenge: Challenge,
  mode: RunnerMode,
  unlockedMaxStepIndex: number,
  resolutions: Record<string, CheckpointResolution>
): { phase: RunnerPhase; activeCheckpointId: string | null } {
  const steps = getStepsForMode(challenge, mode);
  const lastStepIndex = steps.length - 1;

  if (mode === 'challenge') {
    for (const cp of challenge.checkpoints) {
      const res = resolutions[cp.id];
      if (res && !res.isCorrect && !res.whyCheckPassed) {
        return { phase: 'awaiting-why-check', activeCheckpointId: cp.id };
      }
    }

    const nextGate = findGateAtNextStep(challenge, mode, unlockedMaxStepIndex + 1, resolutions);
    if (nextGate) {
      return { phase: 'awaiting-prediction', activeCheckpointId: nextGate.id };
    }
  }

  if (unlockedMaxStepIndex >= lastStepIndex) {
    return { phase: 'completed', activeCheckpointId: null };
  }

  return { phase: 'stepping', activeCheckpointId: null };
}

export function createRunnerState(
  challenge: Challenge,
  mode: RunnerMode = 'challenge'
): RunnerState {
  const steps = getStepsForMode(challenge, mode);
  if (steps.length === 0) {
    throw new Error(`Challenge "${challenge.id}" has zero runtime snapshots.`);
  }

  const resolutions: Record<string, CheckpointResolution> = {};
  const { phase, activeCheckpointId } = computePhaseAtPosition(challenge, mode, 0, resolutions);

  return {
    challengeId: challenge.id,
    mode,
    phase,
    viewingStepIndex: 0,
    unlockedMaxStepIndex: 0,
    activeCheckpointId,
    lastResolvedCheckpointId: null,
    resolutions,
  };
}

export function getActiveCheckpoint(
  challenge: Challenge,
  state: RunnerState
): Checkpoint | null {
  if (!state.activeCheckpointId || state.mode !== 'challenge') {
    return null;
  }
  return challenge.checkpoints.find((cp) => cp.id === state.activeCheckpointId) ?? null;
}

export function getCurrentSnapshot(
  challenge: Challenge,
  state: RunnerState
): RuntimeSnapshot {
  const steps = getStepsForMode(challenge, state.mode);
  const snapshot = steps[state.viewingStepIndex];
  if (!snapshot) {
    throw new Error(
      `Invalid viewingStepIndex ${state.viewingStepIndex} for challenge "${challenge.id}".`
    );
  }
  return snapshot;
}

export function canAutoAdvance(state: RunnerState): boolean {
  return state.phase === 'stepping';
}

export function scrubToStep(
  challenge: Challenge,
  state: RunnerState,
  targetStepIndex: number
): RunnerState {
  if (challenge.id !== state.challengeId) {
    throw new Error(`Runner state belongs to "${state.challengeId}", not "${challenge.id}".`);
  }
  const clamped = Math.max(0, Math.min(targetStepIndex, state.unlockedMaxStepIndex));
  if (clamped === state.viewingStepIndex) {
    return state;
  }
  return {
    ...state,
    viewingStepIndex: clamped,
    lastResolvedCheckpointId: null,
  };
}

export function stepForward(challenge: Challenge, state: RunnerState): RunnerState {
  if (challenge.id !== state.challengeId) {
    throw new Error(`Runner state belongs to "${state.challengeId}", not "${challenge.id}".`);
  }

  // If the learner scrubbed backward into already-unlocked history, step forward through history first.
  if (state.viewingStepIndex < state.unlockedMaxStepIndex) {
    return {
      ...state,
      viewingStepIndex: state.viewingStepIndex + 1,
      lastResolvedCheckpointId: null,
    };
  }

  // Hard invariant: never advance past an unresolved prediction gate or why-check lock.
  if (
    state.phase === 'awaiting-prediction' ||
    state.phase === 'awaiting-why-check' ||
    state.phase === 'completed'
  ) {
    return state;
  }

  const steps = getStepsForMode(challenge, state.mode);
  const nextIndex = state.unlockedMaxStepIndex + 1;
  if (nextIndex >= steps.length) {
    return {
      ...state,
      phase: 'completed',
      activeCheckpointId: null,
    };
  }

  // Defensive double-check against checkpoint bypass.
  const blockingGate = findGateAtNextStep(challenge, state.mode, nextIndex, state.resolutions);
  if (blockingGate) {
    return {
      ...state,
      phase: 'awaiting-prediction',
      activeCheckpointId: blockingGate.id,
    };
  }

  const { phase, activeCheckpointId } = computePhaseAtPosition(
    challenge,
    state.mode,
    nextIndex,
    state.resolutions
  );

  return {
    ...state,
    viewingStepIndex: nextIndex,
    unlockedMaxStepIndex: nextIndex,
    phase,
    activeCheckpointId,
    lastResolvedCheckpointId: null,
  };
}

export function submitPrediction(
  challenge: Challenge,
  state: RunnerState,
  optionId: string,
  confidence: ConfidenceLevel
): RunnerState {
  if (challenge.id !== state.challengeId) {
    throw new Error(`Runner state belongs to "${state.challengeId}", not "${challenge.id}".`);
  }
  if (state.mode !== 'challenge' || state.phase !== 'awaiting-prediction') {
    throw new Error('Cannot submit prediction when runner is not awaiting a prediction.');
  }

  const checkpoint = getActiveCheckpoint(challenge, state);
  if (!checkpoint) {
    throw new Error('Active checkpoint not found.');
  }

  const option = checkpoint.options.find((opt) => opt.id === optionId);
  if (!option) {
    throw new Error(`Option "${optionId}" does not exist on checkpoint "${checkpoint.id}".`);
  }

  const targetSnapshot = challenge.steps[checkpoint.gateBeforeStepIndex];
  if (!targetSnapshot) {
    throw new Error(
      `Checkpoint "${checkpoint.id}" references missing step ${checkpoint.gateBeforeStepIndex}.`
    );
  }

  const ghostComparison = computeGhostComparison(
    option.ghostDelta,
    targetSnapshot,
    checkpoint.focusPanel
  );

  const isCorrect = option.isCorrect;
  const illusionAlert = !isCorrect && confidence === 'certain';
  const luckyGuessNote =
    isCorrect && confidence === 'guess' ? checkpoint.consolidationNote : undefined;

  const resolution: CheckpointResolution = {
    checkpointId: checkpoint.id,
    selectedOptionId: option.id,
    confidence,
    isCorrect,
    illusionAlert,
    luckyGuessNote,
    misconceptionId: isCorrect ? undefined : option.misconceptionId,
    divergenceSummary: option.divergenceSummary,
    ghostComparison,
    whyCheckPassed: isCorrect, // Right answers skip blocking why-check!
    wrongWhyAttempts: 0,
  };

  const nextResolutions: Record<string, CheckpointResolution> = {
    ...state.resolutions,
    [checkpoint.id]: resolution,
  };

  const unlockedStep = checkpoint.gateBeforeStepIndex;
  const { phase, activeCheckpointId } = computePhaseAtPosition(
    challenge,
    state.mode,
    unlockedStep,
    nextResolutions
  );

  return {
    ...state,
    viewingStepIndex: unlockedStep,
    unlockedMaxStepIndex: unlockedStep,
    resolutions: nextResolutions,
    phase,
    activeCheckpointId,
    lastResolvedCheckpointId: isCorrect ? checkpoint.id : null,
  };
}

export function submitWhyCheck(
  challenge: Challenge,
  state: RunnerState,
  choiceId: string
): { state: RunnerState; choiceCorrect: boolean } {
  if (challenge.id !== state.challengeId) {
    throw new Error(`Runner state belongs to "${state.challengeId}", not "${challenge.id}".`);
  }
  if (state.phase !== 'awaiting-why-check' || !state.activeCheckpointId) {
    throw new Error('Runner is not awaiting a why-check reflection.');
  }

  const checkpoint = getActiveCheckpoint(challenge, state);
  if (!checkpoint) {
    throw new Error('Active checkpoint not found for why-check.');
  }

  const choice = checkpoint.whyCheck.choices.find((c) => c.id === choiceId);
  if (!choice) {
    throw new Error(`Why-check choice "${choiceId}" does not exist on "${checkpoint.id}".`);
  }

  const existing = state.resolutions[checkpoint.id];
  if (!existing) {
    throw new Error(`Missing resolution record for checkpoint "${checkpoint.id}".`);
  }

  if (!choice.isCorrect) {
    const updatedResolutions: Record<string, CheckpointResolution> = {
      ...state.resolutions,
      [checkpoint.id]: {
        ...existing,
        wrongWhyAttempts: existing.wrongWhyAttempts + 1,
      },
    };
    return {
      state: {
        ...state,
        resolutions: updatedResolutions,
      },
      choiceCorrect: false,
    };
  }

  const updatedResolutions: Record<string, CheckpointResolution> = {
    ...state.resolutions,
    [checkpoint.id]: {
      ...existing,
      whyCheckPassed: true,
    },
  };

  const { phase, activeCheckpointId } = computePhaseAtPosition(
    challenge,
    state.mode,
    state.unlockedMaxStepIndex,
    updatedResolutions
  );

  return {
    state: {
      ...state,
      resolutions: updatedResolutions,
      phase,
      activeCheckpointId,
      lastResolvedCheckpointId: checkpoint.id,
    },
    choiceCorrect: true,
  };
}

export function switchRunnerMode(challenge: Challenge, mode: RunnerMode): RunnerState {
  if (mode === 'perturb' && !challenge.perturbVariant) {
    throw new Error(`Challenge "${challenge.id}" does not define a perturbVariant.`);
  }
  return createRunnerState(challenge, mode);
}
