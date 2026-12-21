import { CURRICULUM, getChallengeById, type ConceptId } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES } from '../common/moduleLabels';

const CODE_PREVIEW_BY_CONCEPT: Record<ConceptId, string> = {
  recursion: 'if (n === 0) return;\ntrace(n - 1);',
  references: 'let b = a;\nconst c = { ...a };',
  closures: 'for (var i = 0; i < 3; i++)\n  fns.push(() => i);',
  'event-loop': 'setTimeout(() => log("B"), 0);\nPromise.resolve().then(...);',
};

export function EntryView() {
  const {
    modules,
    runnerStates,
    report,
    startQuickChallenge,
    openChallenge,
    openSampleReport,
    navigateTo,
  } = useSessionStore();

  const allCompleted = CURRICULUM.every(
    (ch) => runnerStates[ch.id]?.phase === 'completed'
  );
  const anyStarted = report.totalFirstAttempts > 0;

  const primaryLabel = allCompleted
    ? 'Open diagnostic report'
    : anyStarted
      ? 'Continue practice'
      : 'Start first diagnostic';

  return (
    <section id="view-entry" className="entry-shell" aria-label="DryRun modules">
      <div className="entry-opening">
        <h1 className="ts-title entry-title">Commit your mental model.</h1>
        <p className="entry-lead">
          Writing code is cheap; reading code and trusting a broken mental model is where bugs
          ship. Predict runtime state at critical lines before execution advances. No login, no
          passive watching, and no guessing without rating how sure you are.
        </p>
        <div className="entry-actions">
          <button
            type="button"
            className="ts-button"
            onClick={allCompleted ? () => navigateTo('report') : startQuickChallenge}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={openSampleReport}
          >
            View sample report
          </button>
          <span className="entry-meta">4 core runtime modules, about 90 seconds each, no login.</span>
        </div>
      </div>

      <ol className="method-strip" aria-label="How DryRun works">
        <li className="method-step">
          <span className="method-step-label">1. Step to the key line</span>
          <span className="method-step-copy">
            Execution pauses right before a common runtime trap.
          </span>
        </li>
        <li className="method-step">
          <span className="method-step-label">2. Commit outcome &amp; confidence</span>
          <span className="method-step-copy">
            Pick what happens next and rate whether you&apos;re guessing, unsure, or certain.
          </span>
        </li>
        <li className="method-step">
          <span className="method-step-label">3. Compare &amp; prove transfer</span>
          <span className="method-step-copy">
            Inspect any mismatch against actual runtime state, then verify on a fresh problem.
          </span>
        </li>
      </ol>

      <div className="module-directory" role="region" aria-label="Curriculum modules">
        <ul className="directory-list">
          {modules.map((mod) => {
            const diagCh = getChallengeById(mod.diagnosticId);
            const transCh = getChallengeById(mod.transferId);
            const diagState = runnerStates[mod.diagnosticId];
            const transState = runnerStates[mod.transferId];

            const totalGates =
              (diagCh?.checkpoints.length ?? 0) + (transCh?.checkpoints.length ?? 0);
            const resolvedGates =
              Object.keys(diagState?.resolutions ?? {}).length +
              Object.keys(transState?.resolutions ?? {}).length;

            const diagDone = diagState?.phase === 'completed';
            const transDone = transState?.phase === 'completed';
            const inProgress = !diagDone && resolvedGates > 0;
            const targetId = diagDone && !transDone ? mod.transferId : mod.diagnosticId;

            const statusText =
              diagDone && transDone
                ? `Completed (${resolvedGates} of ${totalGates} gates)`
                : diagDone
                  ? `Diagnostic done (${resolvedGates} of ${totalGates} gates)`
                  : inProgress
                    ? `In progress (${resolvedGates} of ${totalGates} gates)`
                    : `${totalGates} gates in 2 parts`;

            const actionLabel =
              diagDone && transDone
                ? 'Review'
                : diagDone
                  ? 'Start transfer'
                  : inProgress
                    ? 'Resume'
                    : 'Start';

            return (
              <li key={mod.conceptId} className="directory-row">
                <div className="directory-card-top">
                  <h2 className="directory-title">{CONCEPT_TITLES[mod.conceptId]}</h2>
                  <span className="directory-source">{mod.evidenceBadge}</span>
                </div>

                <div className="directory-card-body">
                  <p className="directory-desc">{mod.tagline}</p>
                  <pre className="directory-code" aria-hidden="true">
                    {CODE_PREVIEW_BY_CONCEPT[mod.conceptId]}
                  </pre>
                </div>

                <div className="directory-card-foot">
                  <div className={`directory-status ${diagDone && transDone ? 'is-done' : ''}`}>
                    {statusText}
                  </div>

                  <button
                    type="button"
                    className="row-action-btn"
                    onClick={() => openChallenge(targetId, 'challenge')}
                  >
                    {actionLabel}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
