import { useEffect, useState } from 'react';
import { getMisconceptionMeta } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { InlineCodeText } from '../common/InlineCodeText';
import { CONCEPT_TITLES, ROLE_LABELS } from '../common/moduleLabels';
import { highlightLine } from '../common/syntaxHighlight';

export function DivergenceModal({ onPeekWorkspace }: { onPeekWorkspace: () => void }) {
  const {
    activeChallenge,
    runnerState,
    currentSnapshot,
    activeCheckpoint,
    lastWhyError,
    commitWhyCheck,
  } = useSessionStore();

  const [wrongChoiceIds, setWrongChoiceIds] = useState<string[]>([]);

  useEffect(() => {
    setWrongChoiceIds([]);
  }, [activeChallenge.id, activeCheckpoint?.id]);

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
      className="divergence-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="divergence-title"
    >
      <div className="divergence-modal">
        <div className="divergence-header">
          <div>
            <div className="label-tiny">
              Prediction Mismatch &middot; Line {currentSnapshot.line}
            </div>
            <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {CONCEPT_TITLES[activeChallenge.conceptId]} &middot; {ROLE_LABELS[activeChallenge.role]}
            </div>
          </div>
          <button
            type="button"
            className="btn-outline"
            onClick={onPeekWorkspace}
          >
            Inspect Runtime Panels (Esc)
          </button>
        </div>

        <div className="divergence-body">
          {/* Left: What You Predicted vs Actual Runtime + Syntax-Highlighted Line Excerpt */}
          <div>
            <div className="comparison-section">
              <div className="stack-column">
                <div className="stack-col-label">What You Predicted</div>
                <div className="diff-frame is-predicted">
                  <span className="mono-pill" style={{ marginBottom: 6, display: 'inline-block' }}>
                    Your Choice &middot; {resolution.confidence}
                  </span>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {cmp.targetLabel}
                  </div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>
                    {cmp.predictedDisplay}
                  </div>
                  {selectedOption && (
                    <div
                      style={{
                        fontSize: 11.5,
                        color: 'var(--ink-secondary)',
                        marginTop: 6,
                        paddingTop: 6,
                        borderTop: 'var(--hairline-subtle)',
                      }}
                    >
                      Option picked: <span className="mono">{selectedOption.label}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="stack-column">
                <div className="stack-col-label">What Actually Happened</div>
                <div className="diff-frame is-diverged">
                  <span
                    className="mono-pill is-vermilion"
                    style={{ marginBottom: 6, display: 'inline-block' }}
                  >
                    Actual Runtime State
                  </span>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    {cmp.targetLabel}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--accent-vermilion)',
                      marginTop: 4,
                    }}
                  >
                    {cmp.actualDisplay}
                  </div>
                </div>
              </div>
            </div>

            <div className="excerpt-box" aria-label="Diverging Code Line">
              {excerpt.map((text, i) => {
                const lineNum = startIdx + i + 1;
                const isTarget = lineNum === currentSnapshot.line;
                return (
                  <span
                    key={lineNum}
                    className={`excerpt-line ${isTarget ? 'is-highlight' : ''}`}
                  >
                    <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 10 }}>
                      {String(lineNum).padStart(2, '0')}
                    </span>
                    {highlightLine(text)}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right: Illusion Alert, Identified Misconception, Evidence & Mandatory Why Check */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {resolution.illusionAlert && (
              <div
                style={{
                  border: '2px solid var(--accent-vermilion)',
                  background: 'var(--accent-vermilion-tint)',
                  padding: '8px 12px',
                  marginBottom: 14,
                }}
              >
                <div className="label-tiny">Illusion of Competence Detected</div>
                <p style={{ fontSize: 12.5, color: 'var(--ink-primary)', marginTop: 2 }}>
                  You marked <strong>Certain</strong>, yet your mental model diverged from
                  actual machine execution.
                </p>
              </div>
            )}

            <div className="misconception-box">
              <div className="label-tiny">Identified Misconception</div>
              <h2 id="divergence-title" className="misconception-name">
                {meta ? meta.title : 'Runtime Mental-Model Divergence'}
              </h2>
              <p className="explanation-text">
                <InlineCodeText text={resolution.divergenceSummary} />
                {meta && (
                  <>
                    <br />
                    <br />
                    <strong>Machine rule:</strong> <InlineCodeText text={meta.runtimeRule} />
                  </>
                )}
              </p>
            </div>

            <div className="telemetry-mini-grid">
              <div className="telemetry-mini-cell">
                <div className="label-muted">Confidence Committed</div>
                <div
                  className="mono"
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: resolution.illusionAlert
                      ? 'var(--accent-vermilion)'
                      : 'var(--ink-primary)',
                    textTransform: 'uppercase',
                    marginTop: 2,
                  }}
                >
                  {resolution.confidence}
                </div>
              </div>
              <div className="telemetry-mini-cell">
                <div className="label-muted">Documented Evidence</div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                  {meta?.evidenceSource ?? 'Curated Runtime Spec'}
                </div>
              </div>
            </div>

            <div className="why-check-box">
              <div className="label-tiny" style={{ marginBottom: 6 }}>
                Why Did It Diverge? (Required to Resume)
              </div>
              <p className="gate-prompt" style={{ marginBottom: 8 }}>
                <InlineCodeText text={activeCheckpoint.whyCheck.question} />
              </p>
              <div className="prediction-choices" style={{ marginBottom: 8 }}>
                {activeCheckpoint.whyCheck.choices.map((ch) => {
                  const isTriedWrong = wrongChoiceIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`choice-btn ${isTriedWrong ? 'is-wrong-choice' : ''}`}
                      style={{
                        fontFamily: 'var(--font-sans)',
                        fontSize: 13,
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: 4,
                      }}
                      onClick={() => {
                        if (!ch.isCorrect) {
                          setWrongChoiceIds((prev) =>
                            prev.includes(ch.id) ? prev : [...prev, ch.id]
                          );
                        }
                        commitWhyCheck(ch.id);
                      }}
                    >
                      <span>
                        <InlineCodeText text={ch.text} />
                      </span>
                      {isTriedWrong && (
                        <span className="label-tiny" style={{ fontSize: 9.5 }}>
                          Not quite. Compare Predicted vs. Actual on the left.
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {lastWhyError && wrongChoiceIds.length === 0 && (
                <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-vermilion)' }}>
                  Not quite. Compare the dashed prediction against Actual Runtime on the left and
                  try the other explanation.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
