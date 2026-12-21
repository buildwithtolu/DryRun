import { getMisconceptionMeta, getPairedChallenge } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES, ROLE_LABELS } from '../common/moduleLabels';

export function PostRunSummaryView() {
  const {
    curriculum,
    activeChallenge,
    challengeRunnerState,
    runnerStates,
    elapsedSeconds,
    navigateTo,
    openChallenge,
  } = useSessionStore();

  const resolutions = Object.values(challengeRunnerState.resolutions);
  const conceptTitle = CONCEPT_TITLES[activeChallenge.conceptId] ?? activeChallenge.conceptId;
  const roleTitle = ROLE_LABELS[activeChallenge.role];

  if (challengeRunnerState.phase !== 'completed' || resolutions.length === 0) {
    return (
      <section id="view-summary" className="folio-shell" aria-label="Challenge in progress">
        <div className="folio-sheet">
          <h1 className="ts-title folio-title">Challenge in progress</h1>
          <p className="folio-lead">
            Complete every checkpoint in <strong>{activeChallenge.title}</strong> to generate a
            verified accuracy and confidence summary.
          </p>
          <div className="folio-actions">
            <button
              type="button"
              className="ts-button"
              onClick={() => openChallenge(activeChallenge.id, 'challenge')}
            >
              Resume challenge
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigateTo('entry')}
            >
              All modules
            </button>
          </div>
        </div>
      </section>
    );
  }

  const totalGates = activeChallenge.checkpoints.length;
  const clearedCount = resolutions.filter((r) => r.isCorrect).length;
  const divergenceCount = resolutions.filter((r) => !r.isCorrect).length;
  const illusionCount = resolutions.filter((r) => r.illusionAlert).length;

  const rawAccuracyPct = totalGates > 0 ? Math.round((clearedCount / totalGates) * 100) : 0;
  const avgSecPerGate = totalGates > 0 ? (elapsedSeconds / totalGates).toFixed(1) : '0.0';

  const certainCount = resolutions.filter((r) => r.confidence === 'certain').length;
  const unsureCount = resolutions.filter((r) => r.confidence === 'unsure').length;
  const resTotal = Math.max(1, resolutions.length);

  const certainPct = Math.round((certainCount / resTotal) * 100);
  const unsurePct = Math.round((unsureCount / resTotal) * 100);
  const guessPct = Math.max(0, 100 - certainPct - unsurePct);

  const certaintyTier =
    certainPct >= 60 ? 'High' : certainPct + unsurePct >= 60 ? 'Balanced' : 'Cautious';

  const triggeredMeta = resolutions
    .filter((r) => !r.isCorrect && r.misconceptionId)
    .map((r) => getMisconceptionMeta(r.misconceptionId!));

  const diagnosisLead =
    divergenceCount === 0
      ? 'Mental model matched runtime execution on every checkpoint.'
      : illusionCount > 0
        ? 'High-confidence mismatch detected and explained.'
        : 'Knowledge gap surfaced and repaired.';

  const diagnosisDetail =
    triggeredMeta.length > 0
      ? `Primary mismatch: ${triggeredMeta[0]!.title}.`
      : `All ${totalGates} checkpoints cleared on the first attempt.`;

  const pairedChallenge = getPairedChallenge(activeChallenge);
  const nextIncompleteChallenge = curriculum.find(
    (ch) => ch.id !== activeChallenge.id && runnerStates[ch.id]?.phase !== 'completed'
  );

  return (
    <section id="view-summary" className="folio-shell" aria-label="Run summary">
      <div className="folio-sheet">
        <div className="folio-head">
          <div>
            <h1 className="ts-title folio-title">
              {conceptTitle} {roleTitle.toLowerCase()} complete
            </h1>
            <p className="folio-lead">
              {diagnosisLead} {diagnosisDetail}
            </p>
          </div>
        </div>

        <div className="summary-metrics">
          <div className="metric-block">
            <span className="metric-label">First-try accuracy</span>
            <span className="metric-number">{rawAccuracyPct}%</span>
            <span className="metric-detail">
              {clearedCount} of {totalGates} checkpoints matched
            </span>
          </div>

          <div className="metric-block">
            <span className="metric-label">Mismatches</span>
            <span className="metric-number">{divergenceCount}</span>
            <span
              className={`metric-detail ${
                divergenceCount > 0 ? 'is-accent' : 'is-green'
              }`}
            >
              {illusionCount > 0
                ? `${illusionCount} illusion alert${illusionCount === 1 ? '' : 's'}`
                : divergenceCount > 0
                  ? 'Conscious gap logged'
                  : 'Clean run'}
            </span>
          </div>

          <div className="metric-block">
            <span className="metric-label">Elapsed time</span>
            <span className="metric-number">{elapsedSeconds}s</span>
            <span className="metric-detail">{avgSecPerGate}s average per gate</span>
          </div>

          <div className="metric-block">
            <span className="metric-label">Confidence mix</span>
            <span className="metric-number">{certaintyTier}</span>
            <div className="mix-bar" aria-hidden="true">
              <div style={{ width: `${certainPct}%`, background: 'var(--ink-primary)' }} />
              <div style={{ width: `${unsurePct}%`, background: 'var(--ink-muted)' }} />
              <div style={{ width: `${guessPct}%`, background: '#d4cec2' }} />
            </div>
            <span className="metric-detail">
              {certainPct}% certain, {unsurePct}% unsure, {guessPct}% guess
            </span>
          </div>
        </div>

        <div className="folio-actions">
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
              Open diagnostic report
            </button>
          )}

          <button
            type="button"
            className="secondary-btn"
            onClick={() => openChallenge(activeChallenge.id, 'challenge')}
          >
            Review trace
          </button>

          {activeChallenge.perturbVariant && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => openChallenge(activeChallenge.id, 'perturb')}
            >
              Compare what-if
            </button>
          )}

          <button
            type="button"
            className="secondary-btn"
            onClick={() => navigateTo('report')}
          >
            Diagnostic report
          </button>
        </div>
      </div>
    </section>
  );
}
