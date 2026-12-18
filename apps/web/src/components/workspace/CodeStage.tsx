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

  // Keyboard shortcuts (1-4 option select, G/U/C confidence, Enter commit) when awaiting prediction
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
  const diagChallenge =
    activeChallenge.role === 'diagnostic' ? activeChallenge : pairedChallenge;
  const transferChallenge =
    activeChallenge.role === 'transfer-probe' ? activeChallenge : pairedChallenge;

  const diagDone = Boolean(
    diagChallenge && runnerStates[diagChallenge.id]?.phase === 'completed'
  );
  const transDone = Boolean(
    transferChallenge && runnerStates[transferChallenge.id]?.phase === 'completed'
  );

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
  const roleLabel = isPerturb
    ? `What-If Perturbation · ${activeChallenge.perturbVariant!.label}`
    : activeChallenge.role === 'transfer-probe'
      ? 'Part 2: Transfer Check'
      : 'Part 1: Diagnostic';

  const commitButtonLabel = !selectedOptionId
    ? 'Select an Answer Above'
    : !selectedConfidence
      ? 'Select Confidence Level Above'
      : 'Commit Prediction';

  return (
    <div className="panel-left">
      <div className="code-container">
        <div className="stage-switcher" role="tablist" aria-label="Module Stages">
          {diagChallenge && (
            <button
              type="button"
              role="tab"
              aria-selected={!isPerturb && activeChallenge.role === 'diagnostic'}
              className={`stage-tab ${
                !isPerturb && activeChallenge.role === 'diagnostic' ? 'is-active' : ''
              }`}
              onClick={() => openChallenge(diagChallenge.id, 'challenge')}
            >
              1. Diagnostic {diagDone ? '✓' : ''}
            </button>
          )}
          {transferChallenge && (
            <button
              type="button"
              role="tab"
              aria-selected={!isPerturb && activeChallenge.role === 'transfer-probe'}
              className={`stage-tab ${
                !isPerturb && activeChallenge.role === 'transfer-probe' ? 'is-active' : ''
              }`}
              onClick={() => openChallenge(transferChallenge.id, 'challenge')}
            >
              2. Transfer Check {transDone ? '✓' : ''}
            </button>
          )}
          {diagChallenge?.perturbVariant && (
            <button
              type="button"
              role="tab"
              aria-selected={isPerturb}
              disabled={!diagDone}
              title={
                diagDone
                  ? `Compare: ${diagChallenge.perturbVariant.label}`
                  : 'Complete Part 1: Diagnostic first to unlock What-If Perturb'
              }
              className={`stage-tab ${isPerturb ? 'is-active' : ''}`}
              onClick={() => openChallenge(diagChallenge.id, 'perturb')}
            >
              What-If Perturb
            </button>
          )}
        </div>

        <div className="code-top-bar">
          <div>
            <div className="label-tiny">
              JavaScript (V8) &middot; {sourceFile} &middot; <InlineCodeText text={roleLabel} />
            </div>
            <h1 className="code-title">
              <InlineCodeText text={activeChallenge.title} />
            </h1>
            <p className="code-subtitle">
              <InlineCodeText text={activeChallenge.subtitle} />
            </p>
          </div>
          {canRestart && (
            <button
              type="button"
              className="cta-link is-muted"
              onClick={resetCurrentChallenge}
            >
              Restart
            </button>
          )}
        </div>

        <div className="code-snippet" role="region" aria-label="Source Code">
          {codeLines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const isCurrentLine = currentSnapshot.line === lineNum;
            const pin = checkpointByLine.get(lineNum);
            const isGateLockedHere =
              isCurrentLine && runnerState.phase === 'awaiting-prediction';

            return (
              <div
                key={lineNum}
                className={`code-line ${
                  isGateLockedHere ? 'is-gate-locked' : isCurrentLine ? 'is-active' : ''
                }`}
              >
                <span className="line-num">{lineNum}</span>
                <span className="line-code">{highlightLine(lineText)}</span>
                <span>
                  {pin && (
                    <span
                      className={`gate-pin ${
                        pin.status === 'active'
                          ? 'is-active'
                          : pin.status === 'passed'
                            ? 'is-passed'
                            : pin.status === 'missed'
                              ? 'is-missed'
                              : ''
                      }`}
                    >
                      {pin.status === 'active'
                        ? 'Gate Locked'
                        : pin.status === 'passed'
                          ? 'Verified'
                          : pin.status === 'missed'
                            ? 'Diverged'
                            : 'Gate'}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {lastResolution && lastResolution.isCorrect && isAtHistoryTip && (
          <div className="confirm-strip" role="status">
            <strong>Mental model matched machine state.</strong>
            {lastResolution.luckyGuessNote && (
              <span style={{ color: 'var(--ink-secondary)' }}>
                Rule note (marked as Guess): <InlineCodeText text={lastResolution.luckyGuessNote} />
              </span>
            )}
          </div>
        )}

        {runnerState.phase === 'stepping' && (
          <div className="gate-overlay" role="status" aria-label="Execution Status">
            <div className="gate-header-row">
              <span className="label-tiny">
                {isPerturb ? 'What-If Perturbation Trace' : 'Stepping to Next Checkpoint'}
              </span>
              <span className="label-muted">
                Line {currentSnapshot.line} &middot; Step {currentSnapshot.stepIndex + 1}/{totalSteps}
              </span>
            </div>
            <p className="stepping-note">
              {isPerturb
                ? 'Step through the modified code to compare how the change alters runtime state.'
                : 'Watch the runtime panels on the right update until execution locks at the next inflection point.'}
            </p>
            <div className="stepping-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={toggleAutoPlay}
              >
                {isAutoPlaying ? 'Pause Auto-Step' : 'Resume Auto-Step'}
              </button>
              <button
                type="button"
                className="btn-ink"
                onClick={step}
              >
                Next Step &rarr;
              </button>
            </div>
          </div>
        )}

        {runnerState.phase === 'awaiting-prediction' && activeCheckpoint && (
          <div className="gate-overlay" role="region" aria-label="Prediction Gate">
            <div className="gate-header-row">
              <h2 className="italic-header" style={{ fontSize: 14 }}>
                Prediction Gate
              </h2>
              <span className="label-muted">
                Keys 1&ndash;{activeCheckpoint.options.length} &middot; G/U/C &middot; Enter
              </span>
            </div>

            <p className="gate-prompt">
              <InlineCodeText text={activeCheckpoint.prompt} />
            </p>

            <div className="prediction-choices" role="radiogroup" aria-label="Prediction options">
              {activeCheckpoint.options.map((opt, idx) => {
                const isSelected = selectedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`choice-btn ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedOptionId(opt.id)}
                  >
                    <span className="choice-key">{idx + 1}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="label-tiny" style={{ marginBottom: 5 }}>
              How sure are you? (Keys G &middot; U &middot; C)
            </div>
            <div className="confidence-row" role="group" aria-label="Confidence level">
              {CONFIDENCE_OPTIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`conf-btn ${selectedConfidence === c.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedConfidence(c.id)}
                  aria-pressed={selectedConfidence === c.id}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn-monograph"
              style={{ width: '100%', fontSize: 14 }}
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
          <div className="gate-overlay" role="region" aria-label="Divergence Locked">
            <div className="label-tiny" style={{ marginBottom: 6 }}>
              Execution Paused: Reflection Required
            </div>
            <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginBottom: 10 }}>
              Inspect the runtime panels on the right, then return to answer why the output
              diverged and unlock the next step.
            </p>
            <button
              type="button"
              className="btn-monograph"
              style={{ width: '100%', fontSize: 14 }}
              onClick={onOpenDivergenceModal}
            >
              Return to Divergence Comparison
            </button>
          </div>
        )}

        {runnerState.phase === 'completed' && (
          <div className="lab-complete-box" role="region" aria-label="Run Complete Actions">
            {isPerturb ? (
              <>
                <div className="label-tiny">What-If Takeaway</div>
                <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  <InlineCodeText text={activeChallenge.perturbVariant!.takeaway} />
                </p>
                <div className="lab-complete-actions">
                  <button
                    type="button"
                    className="btn-ink"
                    onClick={() => setMode('challenge')}
                  >
                    Return to Challenge
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => navigateTo('summary')}
                  >
                    View Run Summary &rarr;
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="label-tiny" style={{ color: 'var(--accent-green)' }}>
                  Trace Complete &middot; All Gates Committed
                </div>
                <div className="lab-complete-actions">
                  {pairedChallenge && activeChallenge.role === 'diagnostic' ? (
                    <button
                      type="button"
                      className="btn-monograph"
                      style={{ fontSize: 14, padding: '8px 18px', minHeight: 38 }}
                      onClick={() => openChallenge(pairedChallenge.id, 'challenge')}
                    >
                      Start Part 2: Transfer Check &rarr;
                    </button>
                  ) : nextIncompleteChallenge ? (
                    <button
                      type="button"
                      className="btn-monograph"
                      style={{ fontSize: 14, padding: '8px 18px', minHeight: 38 }}
                      onClick={() => openChallenge(nextIncompleteChallenge.id, 'challenge')}
                    >
                      Next Module: {CONCEPT_TITLES[nextIncompleteChallenge.conceptId]} &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-monograph"
                      style={{ fontSize: 14, padding: '8px 18px', minHeight: 38 }}
                      onClick={() => navigateTo('report')}
                    >
                      View Diagnostic Report &rarr;
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-ink"
                    onClick={() => navigateTo('summary')}
                  >
                    View Run Summary
                  </button>

                  {activeChallenge.perturbVariant && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setMode('perturb')}
                    >
                      Perturb &amp; Compare
                    </button>
                  )}

                  {activeChallenge.role === 'transfer-probe' && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => navigateTo('entry')}
                    >
                      All Modules
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="narration-foot">
        <span className="narration-text">
          <strong className="label-tiny">
            Step {currentSnapshot.stepIndex + 1}/{totalSteps}:
          </strong>{' '}
          {currentSnapshot.annotation}
        </span>

        <div className="scrubber-controls">
          <button
            type="button"
            className="mini-step-btn"
            onClick={() => scrub(runnerState.viewingStepIndex - 1)}
            disabled={runnerState.viewingStepIndex === 0}
          >
            &larr; Back
          </button>

          {isPerturb && (
            <button
              type="button"
              className="mini-step-btn"
              onClick={toggleAutoPlay}
              disabled={stepDisabled && isAtHistoryTip}
            >
              {isAutoPlaying ? 'Pause' : 'Play'}
            </button>
          )}

          <div className="step-dots" role="group" aria-label="Execution History">
            {displaySteps.map((s) => {
              const isUnlocked = s.stepIndex <= runnerState.unlockedMaxStepIndex;
              const isCurrent = s.stepIndex === runnerState.viewingStepIndex;
              const dotLabel = isUnlocked
                ? `Jump to step ${s.stepIndex + 1}`
                : `Step ${s.stepIndex + 1} (locked behind checkpoint)`;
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
            className="mini-step-btn"
            onClick={step}
            disabled={stepDisabled}
            title={stepDisabled && isAtHistoryTip ? 'Commit the active gate to advance' : undefined}
          >
            Next &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
