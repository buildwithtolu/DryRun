import { useEffect, useRef } from 'react';
import { getMisconceptionMeta } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { InlineCodeText } from '../common/InlineCodeText';
import { CONCEPT_TITLES, ROLE_LABELS } from '../common/moduleLabels';
import { highlightLine } from '../common/syntaxHighlight';

export function DivergenceModal({
  wrongChoiceIds,
  onRecordWrongChoice,
  onPeekWorkspace,
}: {
  wrongChoiceIds: string[];
  onRecordWrongChoice: (choiceId: string) => void;
  onPeekWorkspace: () => void;
}) {
  const {
    activeChallenge,
    runnerState,
    currentSnapshot,
    activeCheckpoint,
    lastWhyError,
    commitWhyCheck,
  } = useSessionStore();

  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    if (runnerState.phase !== 'awaiting-why-check' || !activeCheckpoint) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onPeekWorkspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runnerState.phase, activeCheckpoint, onPeekWorkspace]);

  if (runnerState.phase !== 'awaiting-why-check' || !activeCheckpoint) {
    return null;
  }

  const resolution = runnerState.resolutions[activeCheckpoint.id];
  if (!resolution || resolution.isCorrect) {
    return null;
  }

  const selectedOption = activeCheckpoint.options.find(
    (o) => o.id === resolution.selectedOptionId
  );
  const meta = resolution.misconceptionId
    ? getMisconceptionMeta(resolution.misconceptionId)
    : null;
  const cmp = resolution.ghostComparison;

  const lines = activeChallenge.code.split('\n');
  const startIdx = Math.max(0, currentSnapshot.line - 3);
  const endIdx = Math.min(lines.length, currentSnapshot.line + 2);
  const excerpt = lines.slice(startIdx, endIdx);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="divergence-title"
    >
      <div className="modal-sheet" ref={sheetRef} tabIndex={-1}>
        <div className="modal-header">
          <div>
            <h2 className="ts-title modal-heading">
              Prediction mismatch on line {currentSnapshot.line}
            </h2>
            <p className="modal-context">
              {CONCEPT_TITLES[activeChallenge.conceptId]}, {ROLE_LABELS[activeChallenge.role].toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            className="secondary-btn"
            onClick={onPeekWorkspace}
          >
            Inspect runtime
          </button>
        </div>

        <div className="modal-grid">
          <div className="modal-evidence-col">
            <div className="compare-pair">
              <div className="compare-card is-predicted">
                <span className="compare-label">What you predicted</span>
                <span className="compare-target">{cmp.targetLabel}</span>
                <div className="compare-value">{cmp.predictedDisplay}</div>
                {selectedOption && (
                  <p className="compare-note">
                    Picked: <span className="mono">{selectedOption.label}</span>
                  </p>
                )}
              </div>

              <div className="compare-card is-actual">
                <span className="compare-label is-accent">What actually happened</span>
                <span className="compare-target">{cmp.targetLabel}</span>
                <div className="compare-value is-accent">{cmp.actualDisplay}</div>
              </div>
            </div>

            <div className="excerpt-sheet" aria-label="Diverging code line">
              {excerpt.map((text, i) => {
                const lineNum = startIdx + i + 1;
                const isTarget = lineNum === currentSnapshot.line;
                return (
                  <div
                    key={lineNum}
                    className={`excerpt-line ${isTarget ? 'is-highlight' : ''}`}
                  >
                    <span className="excerpt-num">{lineNum}</span>
                    <span className="line-code">{highlightLine(text)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="modal-explain-col">
            {resolution.illusionAlert && (
              <div className="illusion-callout">
                <strong>Illusion of competence.</strong> You rated this prediction{' '}
                <strong>Certain</strong>, yet actual runtime execution diverged.
              </div>
            )}

            <div className="misconception-detail">
              <h3 id="divergence-title" className="misconception-title">
                {meta ? meta.title : 'Runtime mental-model mismatch'}
              </h3>
              <p className="explanation-body">
                <InlineCodeText text={resolution.divergenceSummary} />
              </p>
              {meta && (
                <p className="explanation-body">
                  <strong>Rule:</strong> <InlineCodeText text={meta.runtimeRule} />
                </p>
              )}
              <dl className="evidence-facts">
                <div>
                  <dt>Confidence</dt>
                  <dd className={resolution.illusionAlert ? 'is-accent' : ''}>
                    {resolution.confidence.charAt(0).toUpperCase() + resolution.confidence.slice(1)}
                  </dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{meta?.evidenceSource ?? 'Verified runtime specification'}</dd>
                </div>
              </dl>
            </div>

            <div className="reflection-band">
              <div className="decision-head">
                <h4 className="decision-title">Why did this happen?</h4>
                <span className="decision-hint">Required to continue</span>
              </div>
              <p className="decision-prompt">
                <InlineCodeText text={activeCheckpoint.whyCheck.question} />
              </p>
              <div className="option-list">
                {activeCheckpoint.whyCheck.choices.map((ch) => {
                  const isTriedWrong = wrongChoiceIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`option-row is-reflection ${isTriedWrong ? 'is-wrong' : ''}`}
                      onClick={() => {
                        if (!ch.isCorrect) {
                          onRecordWrongChoice(ch.id);
                        }
                        commitWhyCheck(ch.id);
                      }}
                    >
                      <span className="option-text">
                        <InlineCodeText text={ch.text} />
                      </span>
                      {isTriedWrong && (
                        <span className="option-error-note">
                          Not quite. Compare Predicted and Actual on the left.
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {lastWhyError && wrongChoiceIds.length === 0 && (
                <p className="inline-error">
                  Not quite. Compare Predicted and Actual on the left and try the other explanation.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
