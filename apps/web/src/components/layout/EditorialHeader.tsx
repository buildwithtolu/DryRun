import { useSessionStore } from '../../store/useSessionStore';

export function EditorialHeader() {
  const {
    activeView,
    report,
    isSamplePreview,
    navigateTo,
    openSampleReport,
    exitSampleReport,
  } = useSessionStore();

  const onEntry = activeView === 'entry';
  const onLab = activeView === 'lab' || activeView === 'summary';
  const onReport = activeView === 'report';

  return (
    <header className="app-header">
      <button
        type="button"
        className="brand-btn"
        onClick={() => navigateTo('entry')}
        aria-label="DryRun home"
      >
        <svg
          className="brand-mark"
          viewBox="0 0 32 32"
          width="32"
          height="32"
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
        <span className="brand-wordmark">DryRun</span>
      </button>

      <nav className="header-nav" aria-label="Primary navigation">
        <button
          type="button"
          className={`nav-link ${onEntry ? 'is-active' : ''}`}
          aria-current={onEntry ? 'page' : undefined}
          onClick={() => navigateTo('entry')}
        >
          Modules
        </button>
        <button
          type="button"
          className={`nav-link ${onLab ? 'is-active' : ''}`}
          aria-current={onLab ? 'page' : undefined}
          onClick={() => navigateTo('lab')}
        >
          Workspace
        </button>
        <button
          type="button"
          className={`nav-link ${onReport && !isSamplePreview ? 'is-active' : ''}`}
          aria-current={onReport && !isSamplePreview ? 'page' : undefined}
          onClick={() => navigateTo('report')}
        >
          {report.totalFirstAttempts > 0 ? `Report (${report.totalFirstAttempts}/18)` : 'Report'}
        </button>
      </nav>

      <div className="header-utility">
        {isSamplePreview && onReport ? (
          <button
            type="button"
            className="nav-utility-btn"
            onClick={exitSampleReport}
          >
            Exit sample
          </button>
        ) : !onEntry && !onReport && report.totalFirstAttempts === 0 ? (
          <button
            type="button"
            className="nav-utility-btn"
            onClick={openSampleReport}
          >
            Sample report
          </button>
        ) : null}
      </div>
    </header>
  );
}
