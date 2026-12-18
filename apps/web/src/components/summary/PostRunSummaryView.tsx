import { getMisconceptionMeta, getPairedChallenge } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES, MODULE_NUMBERS, ROLE_LABELS } from '../common/moduleLabels';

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
  const moduleNum = MODULE_NUMBERS[activeChallenge.conceptId] ?? 'Module';
  const roleTitle = ROLE_LABELS[activeChallenge.role];

  if (challengeRunnerState.phase !== 'completed' || resolutions.length === 0) {
    return (
      <section id="view-summary" aria-label="Challenge In Progress">
        <div className="summary-container">
          <div className="summary-head">
            <div className="mono" style={{ fontSize: 11 }}>
              {moduleNum} &middot; {conceptTitle} &middot; {roleTitle}
            </div>
            <div className="mono" style={{ fontSize: 11 }}>
              Status: In Progress
            </div>
          </div>
          <h1 className="summary-headline" style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.7rem)' }}>
            CHALLENGE IN PROGRESS.
          </h1>
          <p style={{ color: 'var(--ink-secondary)', maxWidth: '58ch', marginBottom: 22 }}>
            Complete all checkpoint gates in <strong>{activeChallenge.title}</strong> to generate
            a verified accuracy and confidence summary.
          </p>
          <div className="summary-footer">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn-monograph"
                onClick={() => openChallenge(activeChallenge.id, 'challenge')}
              >
                Resume Challenge &rarr;
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => navigateTo('entry')}
              >
                Return to Modules
              </button>
            </div>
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
      ? 'Mental model aligned with machine execution.'
      : illusionCount > 0
        ? 'High-confidence mental model divergence detected.'
        : 'Mental model friction surfaced and repaired.';

  const diagnosisDetail =
    triggeredMeta.length > 0
      ? `Primary collision in ${conceptTitle}: ${triggeredMeta[0]!.title}.`
      : `All ${totalGates} checkpoint gates in ${activeChallenge.title} cleared on first attempt.`;

  const pairedChallenge = getPairedChallenge(activeChallenge);
  const nextIncompleteChallenge = curriculum.find(
    (ch) => ch.id !== activeChallenge.id && runnerStates[ch.id]?.phase !== 'completed'
  );

  return (
    <section id="view-summary" aria-label="Post-Run Summary">
      <div className="summary-container">
        <div className="summary-head">
          <div className="mono" style={{ fontSize: 11 }}>
            {moduleNum} &middot; {conceptTitle}: {activeChallenge.title}
          </div>
          <div className="mono" style={{ fontSize: 11 }}>
            {roleTitle}
          </div>
        </div>

        <h1 className="summary-headline">
          RUN
          <br />
          COMPLETE.
        </h1>

        <div className="stats-grid">
          <div className="stat-block">
            <div className="stat-label">First-Try Accuracy</div>
            <div className="stat-value">
              {rawAccuracyPct}
              <span className="stat-unit">%</span>
            </div>
            <div className="stat-subtext">
              {String(clearedCount).padStart(2, '0')}/{String(totalGates).padStart(2, '0')} gates
              cleared
            </div>
          </div>

          <div className="stat-block">
            <div className="stat-label">Divergences</div>
            <div className="stat-value">{String(divergenceCount).padStart(2, '0')}</div>
            <div
              className="stat-subtext"
              style={{
                color: divergenceCount > 0 ? 'var(--accent-vermilion)' : 'var(--accent-green)',
              }}
            >
              {illusionCount > 0
                ? `${illusionCount} Illusion Alert${illusionCount === 1 ? '' : 's'}`
                : divergenceCount > 0
                  ? 'Conscious gap logged'
                  : 'Clean execution'}
            </div>
          </div>

          <div className="stat-block">
            <div className="stat-label">Time Elapsed</div>
            <div className="stat-value">
              {elapsedSeconds}
              <span className="stat-unit">s</span>
            </div>
            <div className="stat-subtext">{avgSecPerGate}s avg / gate</div>
          </div>

          <div className="stat-block">
            <div className="stat-label">Confidence Mix</div>
            <div className="stat-value">{certaintyTier}</div>
            <div className="distribution-bar" aria-hidden="true">
              <div style={{ width: `${certainPct}%`, background: 'var(--ink-primary)' }} />
              <div style={{ width: `${unsurePct}%`, background: 'var(--ghost-border)' }} />
              <div style={{ width: `${guessPct}%`, background: '#d5d0c5' }} />
            </div>
            <div className="stat-subtext" style={{ marginTop: 8 }}>
              {certainPct}% Certain &middot; {unsurePct}% Unsure &middot; {guessPct}% Guess
            </div>
          </div>
        </div>

        <div className="summary-footer">
          <div style={{ maxWidth: 460 }}>
            <p
              style={{
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontSize: 18,
                marginBottom: 6,
              }}
            >
              {diagnosisLead}
            </p>
            <p className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              {diagnosisDetail}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() => openChallenge(activeChallenge.id, 'challenge')}
            >
              &larr; Review Trace
            </button>

            {activeChallenge.perturbVariant && (
              <button
                type="button"
                className="btn-outline"
                onClick={() => openChallenge(activeChallenge.id, 'perturb')}
              >
                What-If Perturbation
              </button>
            )}

            {pairedChallenge && activeChallenge.role === 'diagnostic' ? (
              <button
                type="button"
                className="btn-monograph"
                style={{ fontSize: 14, padding: '10px 20px' }}
                onClick={() => openChallenge(pairedChallenge.id, 'challenge')}
              >
                Start Part 2: Transfer Check &rarr;
              </button>
            ) : nextIncompleteChallenge ? (
              <button
                type="button"
                className="btn-monograph"
                style={{ fontSize: 14, padding: '10px 20px' }}
                onClick={() => openChallenge(nextIncompleteChallenge.id, 'challenge')}
              >
                Next Module: {CONCEPT_TITLES[nextIncompleteChallenge.conceptId]} &rarr;
              </button>
            ) : null}

            <button
              type="button"
              className="btn-ink"
              onClick={() => navigateTo('report')}
            >
              Diagnostic Report
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
