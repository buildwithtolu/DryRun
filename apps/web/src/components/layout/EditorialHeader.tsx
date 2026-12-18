import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES, MODULE_NUMBERS, ROLE_LABELS } from '../common/moduleLabels';

export function EditorialHeader() {
  const {
    activeView,
    activeChallenge,
    runnerState,
    report,
    isSamplePreview,
    navigateTo,
    openSampleReport,
  } = useSessionStore();

  const modNum = MODULE_NUMBERS[activeChallenge.conceptId] ?? 'Module';
  const conceptTitle = CONCEPT_TITLES[activeChallenge.conceptId] ?? activeChallenge.conceptId;
  const stageLabel =
    runnerState.mode === 'perturb'
      ? 'What-If Perturbation'
      : ROLE_LABELS[activeChallenge.role];

  return (
    <header className="editorial-header">
      <button
        type="button"
        className="brand-btn"
        onClick={() => navigateTo('entry')}
        title="Return to DryRun modules"
      >
        <svg
          className="brand-mark"
          viewBox="0 0 32 32"
          width="38"
          height="38"
          aria-hidden="true"
        >
          <rect width="32" height="32" fill="#1A1A1A" />
          <rect x="2.5" y="2.5" width="27" height="27" fill="none" stroke="#C42B1C" strokeWidth="1.8" />
          <text
            x="7"
            y="22.5"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontWeight="700"
            fontSize="18.5"
            fill="#F3F0E8"
          >
            D
          </text>
        </svg>
        <span className="brand-wordmark">DRYRUN</span>
      </button>

      {(activeView === 'lab' || activeView === 'summary') && (
        <nav className="header-nav-center" aria-label="Workspace Navigation">
          <button
            type="button"
            className="cta-link"
            onClick={() => navigateTo('entry')}
          >
            &larr; Modules
          </button>
          <span className="header-divider" aria-hidden="true">|</span>
          <span className="label-tiny">
            {modNum} &middot; {conceptTitle} &middot; {stageLabel}
          </span>
        </nav>
      )}

      <div className="header-actions">
        {isSamplePreview && activeView === 'report' ? (
          <span className="label-muted">Viewing Sample Report</span>
        ) : report.totalFirstAttempts === 0 ? (
          <button
            type="button"
            className="cta-link"
            onClick={openSampleReport}
          >
            Sample Diagnostic Report
          </button>
        ) : (
          <button
            type="button"
            className="cta-link"
            onClick={() => navigateTo('report')}
          >
            Diagnostic Report ({report.totalFirstAttempts}/18)
          </button>
        )}
      </div>
    </header>
  );
}
