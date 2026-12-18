import { CURRICULUM, getChallengeById, type ConceptId } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES, MODULE_NUMBERS } from '../common/moduleLabels';

const CODE_PREVIEW_BY_CONCEPT: Record<ConceptId, string> = {
  recursion: 'if (n === 0) return;\ntrace(n - 1);',
  references: 'let b = a;\nconst c = { ...a };',
  closures: 'for (var i = 0; i < 3; i++)\n  fns.push(() => i);',
  'event-loop': 'setTimeout(() => log("B"), 0);\nPromise.resolve().then(...);',
};

const HOW_IT_WORKS_STEPS = [
  {
    title: '1. Auto-Step to Key Line',
    desc: 'Execution runs cleanly and pauses right before a common runtime trap.',
  },
  {
    title: '2. Commit Outcome & Confidence',
    desc: "Pick what happens next and rate whether you're guessing, unsure, or certain.",
  },
  {
    title: '3. Compare & Verify Transfer',
    desc: 'Inspect any mismatch against real JS state, then prove it on a fresh problem.',
  },
] as const;

export function EntryView() {
  const {
    modules,
    runnerStates,
    report,
    startQuickChallenge,
    openChallenge,
    navigateTo,
  } = useSessionStore();

  const allCompleted = CURRICULUM.every(
    (ch) => runnerStates[ch.id]?.phase === 'completed'
  );
  const anyStarted =
    report.totalFirstAttempts > 0 ||
    CURRICULUM.some((ch) => (runnerStates[ch.id]?.viewingStepIndex ?? 0) > 0);

  const primaryLabel = allCompleted
    ? 'View Full Diagnostic Report'
    : anyStarted
      ? 'Continue Next Challenge'
      : 'Start 90-Second Challenge';

  return (
    <section id="view-entry" aria-label="Module Selector">
      <div className="entry-hero">
        <h1 className="entry-headline">Commit Your Mental Model.</h1>
        <p className="entry-desc">
          Writing code is cheap; reading code and trusting a broken mental model is where bugs ship.
          Predict live JavaScript runtime state at critical lines before execution advances. No
          login, no passive watching, and no guessing without rating how sure you are.
        </p>
        <div className="entry-cta-row">
          <button
            type="button"
            className="btn-monograph"
            onClick={allCompleted ? () => navigateTo('report') : startQuickChallenge}
          >
            {primaryLabel}
          </button>
          <span className="label-muted">JavaScript (V8) &middot; 4 Modules &middot; ~90s each</span>
        </div>
      </div>

      <div className="how-it-works-strip" aria-label="How DryRun Works">
        {HOW_IT_WORKS_STEPS.map((item) => (
          <div key={item.title} className="how-step">
            <div className="label-tiny">{item.title}</div>
            <p className="how-step-desc">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="module-grid">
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
          const targetId = diagDone && !transDone ? mod.transferId : mod.diagnosticId;

          const statusText =
            diagDone && transDone
              ? `${resolvedGates}/${totalGates} gates · Completed`
              : diagDone
                ? `${resolvedGates}/${totalGates} gates · Part 1 done`
                : resolvedGates > 0 || (diagState?.viewingStepIndex ?? 0) > 0
                  ? `${resolvedGates}/${totalGates} gates · In progress`
                  : `0/${totalGates} gates · 2 parts`;

          const actionLabel =
            diagDone && transDone
              ? 'Review Module →'
              : diagDone
                ? 'Start Part 2: Transfer →'
                : resolvedGates > 0 || (diagState?.viewingStepIndex ?? 0) > 0
                  ? 'Resume Part 1 →'
                  : 'Start Part 1 →';

          return (
            <button
              key={mod.conceptId}
              type="button"
              className="module-card"
              onClick={() => openChallenge(targetId, 'challenge')}
            >
              <div>
                <span className="label-tiny">{MODULE_NUMBERS[mod.conceptId]}</span>
                <h2 className="module-card-title">{CONCEPT_TITLES[mod.conceptId]}</h2>
                <p className="module-card-tagline">{mod.tagline}</p>
              </div>

              <pre className="module-code-preview" aria-hidden="true">
                {CODE_PREVIEW_BY_CONCEPT[mod.conceptId]}
              </pre>

              <div className="module-card-foot">
                <div className="module-foot-row">
                  <span className={`module-status ${diagDone && transDone ? 'is-done' : ''}`}>
                    {statusText}
                  </span>
                  <span className="module-cta-label">{actionLabel}</span>
                </div>
                <span className="module-evidence">{mod.evidenceBadge}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
