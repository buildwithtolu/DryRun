import { useEffect, useState } from 'react';
import { getPairedChallenge, type ConfidenceLevel } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { InlineCodeText } from '../common/InlineCodeText';
import { CONCEPT_TITLES } from '../common/moduleLabels';
import { highlightLine } from '../common/syntaxHighlight';

const SOURCE_FILE_BY_CONCEPT: Record<string, string> = {
  recursion: 'recursion.js',
  references: 'references.js',
  closures: 'closures.js',
  'event-loop': 'event-loop.js',
};

const CONFIDENCE_OPTIONS: { id: ConfidenceLevel; label: string; keyHint: string }[] = [
  { id: 'guess', label: 'Guess', keyHint: 'G' },
  { id: 'unsure', label: 'Unsure', keyHint: 'U' },
  { id: 'certain', label: 'Certain', keyHint: 'C' },
];

export function CodeStage({
  onOpenDivergenceModal,
}: {
  onOpenDivergenceModal: () => void;
}) {
  const {
    curriculum,
    activeChallenge,
    runnerState,
    runnerStates,
    currentSnapshot,
    activeCheckpoint,
    lastResolvedCheckpoint,
    isAutoPlaying,
    step,
    scrub,
    toggleAutoPlay,
    resetCurrentChallenge,
    setMode,
    commitPrediction,
    navigateTo,
    openChallenge,
  } = useSessionStore();

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedConfidence, setSelectedConfidence] = useState<ConfidenceLevel | null>(null);

  useEffect(() => {
    setSelectedOptionId(null);
    setSelectedConfidence(null);
  }, [activeChallenge.id, activeCheckpoint?.id, runnerState.mode]);

  useEffect(() => {
    if (runnerState.phase !== 'awaiting-prediction' || !activeCheckpoint) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const num = Number(e.key);
      if (num >= 1 && num <= activeCheckpoint.options.length) {
        const opt = activeCheckpoint.options[num - 1];
        if (opt) {
          e.preventDefault();
          setSelectedOptionId(opt.id);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'g') {
        e.preventDefault();
        setSelectedConfidence('guess');
        return;
      }
      if (lower === 'u') {
        e.preventDefault();
        setSelectedConfidence('unsure');
        return;
      }
      if (lower === 'c') {
        e.preventDefault();
        setSelectedConfidence('certain');
        return;
      }

      if (e.key === 'Enter' && selectedOptionId && selectedConfidence) {
        e.preventDefault();
        commitPrediction(selectedOptionId, selectedConfidence);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    runnerState.phase,
    activeCheckpoint,
    selectedOptionId,
    selectedConfidence,
    commitPrediction,
  ]);

  const isPerturb = runnerState.mode === 'perturb' && Boolean(activeChallenge.perturbVariant);
  const displayCode = isPerturb
    ? activeChallenge.perturbVariant!.code
    : activeChallenge.code;
  const displaySteps = isPerturb
    ? activeChallenge.perturbVariant!.steps
    : activeChallenge.steps;

  const codeLines = displayCode.split('\n');
  const totalSteps = displaySteps.length;

  const checkpointByLine = new Map<
    number,
    { status: 'locked' | 'active' | 'passed' | 'missed' }
  >();
  if (!isPerturb) {
    for (const cp of activeChallenge.checkpoints) {
      const targetSnap = activeChallenge.steps[cp.gateBeforeStepIndex];
      if (!targetSnap) continue;
      const res = runnerState.resolutions[cp.id];
      const status = res
        ? res.isCorrect
          ? 'passed'
          : 'missed'
        : activeCheckpoint?.id === cp.id && runnerState.phase === 'awaiting-prediction'
          ? 'active'
          : 'locked';
      checkpointByLine.set(targetSnap.line, { status });
    }
  }

  const lastResolution = lastResolvedCheckpoint
    ? runnerState.resolutions[lastResolvedCheckpoint.id]
    : undefined;

  const pairedChallenge = getPairedChallenge(activeChallenge);
  const nextIncompleteChallenge = curriculum.find(
    (ch) => ch.id !== activeChallenge.id && runnerStates[ch.id]?.phase !== 'completed'
  );

  const isAtHistoryTip = runnerState.viewingStepIndex === runnerState.unlockedMaxStepIndex;
  const stepDisabled =
    isAtHistoryTip &&
    (runnerState.phase === 'awaiting-prediction' ||
      runnerState.phase === 'awaiting-why-check' ||
      runnerState.phase === 'completed');

  const canRestart =
    !isPerturb &&
    (runnerState.viewingStepIndex > 0 || Object.keys(runnerState.resolutions).length > 0);

  const sourceFile = SOURCE_FILE_BY_CONCEPT[activeChallenge.conceptId] ?? 'snippet.js';
  const commitButtonLabel = !selectedOptionId
    ? 'Select an answer'
    : !selectedConfidence
      ? 'Select confidence'
      : 'Commit prediction';

  return (
    <div className="proof-work">
      <div className="code-sheet">
        <div className="code-head">
          <div className="code-head-copy">
            <h1 className="ts-title code-title">
              <InlineCodeText text={activeChallenge.title} />
            </h1>
            <p className="code-subtitle">
              <InlineCodeText text={isPerturb ? activeChallenge.perturbVariant!.label : activeChallenge.subtitle} />
            </p>
          </div>
          <div className="code-head-meta">
            <span className="code-filename">{sourceFile}</span>
            {canRestart && (
              <button
                type="button"
                className="text-action-btn"
                onClick={resetCurrentChallenge}
              >
                Restart
              </button>
            )}
          </div>
        </div>

        <div className="code-surface" role="region" aria-label={`Source code: ${sourceFile}`}>
          <div className="code-lines">
          {codeLines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const isCurrentLine = currentSnapshot.line === lineNum;
            const pin = checkpointByLine.get(lineNum);
            const isGateLockedHere =
              isCurrentLine && runnerState.phase === 'awaiting-prediction';
            const pinLabel = pin
              ? pin.status === 'active'
                ? 'Active checkpoint'
                : pin.status === 'passed'
                  ? 'Prediction matched'
                  : pin.status === 'missed'
                    ? 'Prediction diverged'
                    : 'Checkpoint'
              : undefined;

            return (
              <div
                key={lineNum}
                className={`code-line ${
                  isGateLockedHere ? 'is-gate-locked' : isCurrentLine ? 'is-active' : ''
                }`}
              >
                <span className="line-num">{lineNum}</span>
                <span className="line-code">{highlightLine(lineText)}</span>
                <span className="line-pin-slot">
                  {pin && (
                    <span
                      className={`line-pin-dot is-${pin.status}`}
                      title={pinLabel}
                      aria-label={pinLabel}
                    />
                  )}
                </span>
              </div>
            );
          })}
          </div>
        </div>

        {lastResolution && lastResolution.isCorrect && isAtHistoryTip && (
          <div className="feedback-strip is-match" role="status">
            <strong>Matched runtime state.</strong>
            {lastResolution.luckyGuessNote && (
              <span className="feedback-subnote">
                {' '}Note on guess: <InlineCodeText text={lastResolution.luckyGuessNote} />
              </span>
            )}
          </div>
        )}

        {runnerState.phase === 'stepping' && (
          <div className="decision-band" role="status" aria-label="Execution status">
            <div className="decision-head">
              <span className="decision-title">
                {isPerturb ? 'What-if comparison' : 'Running to next checkpoint'}
              </span>
              <span className="decision-hint">
                Line {currentSnapshot.line}, step {currentSnapshot.stepIndex + 1} of {totalSteps}
              </span>
            </div>
            <p className="decision-copy">
              {isPerturb
                ? 'Compare how the modified line changes the runtime panels on the right.'
                : 'Watch the runtime panels update until execution pauses at the next trap.'}
            </p>
            <div className="inline-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={toggleAutoPlay}
              >
                {isAutoPlaying ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                className="secondary-btn is-strong"
                onClick={step}
              >
                Next step
              </button>
            </div>
          </div>
        )}

        {runnerState.phase === 'awaiting-prediction' && activeCheckpoint && (
          <div className="decision-band is-locked" role="region" aria-label="Prediction gate">
            <div className="decision-head">
              <h2 className="decision-title">Your prediction</h2>
              <span className="decision-hint">
                Keys 1 to {activeCheckpoint.options.length}, G / U / C, Enter
              </span>
            </div>

            <p className="decision-prompt">
              <InlineCodeText text={activeCheckpoint.prompt} />
            </p>

            <div className="option-list" role="radiogroup" aria-label="Prediction options">
              {activeCheckpoint.options.map((opt, idx) => {
                const isSelected = selectedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`option-row ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedOptionId(opt.id)}
                  >
                    <span className={`option-radio ${isSelected ? 'is-checked' : ''}`} aria-hidden="true" />
                    <span className="option-text">{opt.label}</span>
                    <span className="option-key" aria-hidden="true">{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            <div className="confidence-group">
              <span className="confidence-label">How sure are you?</span>
              <div className="confidence-segment" role="group" aria-label="Confidence level">
                {CONFIDENCE_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`conf-choice ${selectedConfidence === c.id ? 'is-selected' : ''}`}
                    onClick={() => setSelectedConfidence(c.id)}
                    aria-pressed={selectedConfidence === c.id}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="ts-button commit-btn"
              disabled={!selectedOptionId || !selectedConfidence}
              onClick={() => {
                if (selectedOptionId && selectedConfidence) {
                  commitPrediction(selectedOptionId, selectedConfidence);
                }
              }}
            >
              {commitButtonLabel}
            </button>
          </div>
        )}

        {runnerState.phase === 'awaiting-why-check' && (
          <div className="decision-band is-diverged" role="region" aria-label="Reflection required">
            <h2 className="decision-title">Execution paused for reflection</h2>
            <p className="decision-copy">
              Inspect the runtime panels beside the code, then reopen the comparison to explain why
              it diverged and unlock the next step.
            </p>
            <button
              type="button"
              className="ts-button commit-btn"
              onClick={onOpenDivergenceModal}
            >
              Open comparison
            </button>
          </div>
        )}

        {runnerState.phase === 'completed' && (
          <div className="decision-band is-complete" role="region" aria-label="Stage complete">
            {isPerturb ? (
              <>
                <h2 className="decision-title">What-if takeaway</h2>
                <p className="decision-copy">
                  <InlineCodeText text={activeChallenge.perturbVariant!.takeaway} />
                </p>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="ts-button"
                    onClick={() => setMode('challenge')}
                  >
                    Back to diagnostic
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => navigateTo('summary')}
                  >
                    Run summary
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="decision-title is-green">All checkpoints completed</h2>
                <div className="inline-actions">
                  {pairedChallenge && activeChallenge.role === 'diagnostic' ? (
                    <button
                      type="button"
                      className="ts-button"
                      onClick={() => openChallenge(pairedChallenge.id, 'challenge')}
                    >
                      Start transfer check
                    </button>
                  ) : nextIncompleteChallenge ? (
                    <button
                      type="button"
                      className="ts-button"
                      onClick={() => openChallenge(nextIncompleteChallenge.id, 'challenge')}
                    >
                      Next: {CONCEPT_TITLES[nextIncompleteChallenge.conceptId]}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ts-button"
                      onClick={() => navigateTo('report')}
                    >
                      Open report
                    </button>
                  )}

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => navigateTo('summary')}
                  >
                    Run summary
                  </button>

                  {activeChallenge.perturbVariant && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => setMode('perturb')}
                    >
                      Compare what-if
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="step-footer">
        <p className="step-narration">
          <span className="step-count">
            Step {currentSnapshot.stepIndex + 1} of {totalSteps}.
          </span>{' '}
          {currentSnapshot.annotation}
        </p>

        <div className="step-controls">
          <button
            type="button"
            className="step-nav-btn"
            onClick={() => scrub(runnerState.viewingStepIndex - 1)}
            disabled={runnerState.viewingStepIndex === 0}
          >
            Back
          </button>

          {isPerturb && (
            <button
              type="button"
              className="step-nav-btn"
              onClick={toggleAutoPlay}
              disabled={stepDisabled && isAtHistoryTip}
            >
              {isAutoPlaying ? 'Pause' : 'Play'}
            </button>
          )}

          <div className="step-dots" role="group" aria-label="Execution history">
            {displaySteps.map((s) => {
              const isUnlocked = s.stepIndex <= runnerState.unlockedMaxStepIndex;
              const isCurrent = s.stepIndex === runnerState.viewingStepIndex;
              const dotLabel = isUnlocked
                ? `Jump to step ${s.stepIndex + 1}`
                : `Step ${s.stepIndex + 1} locked behind checkpoint`;
              return (
                <button
                  key={s.stepIndex}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => scrub(s.stepIndex)}
                  title={dotLabel}
                  className={`step-dot ${
                    isCurrent ? 'is-current' : isUnlocked ? 'is-unlocked' : 'is-locked'
                  }`}
                  aria-label={dotLabel}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="step-dot-core" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="step-nav-btn"
            onClick={step}
            disabled={stepDisabled}
            title={stepDisabled && isAtHistoryTip ? 'Commit the active checkpoint to continue' : undefined}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
