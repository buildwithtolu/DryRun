import { useState } from 'react';
import {
  CURRICULUM,
  getPairedChallenge,
  makeCheckpointKey,
  type MisconceptionRepairStatus,
} from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES, MODULE_NUMBERS } from '../common/moduleLabels';

const STATUS_LABEL: Record<MisconceptionRepairStatus, { text: string; color: string }> = {
  'still-active': { text: 'Still Active', color: 'var(--accent-vermilion)' },
  'repaired-on-transfer': { text: 'Repaired on Transfer', color: 'var(--accent-green)' },
  'awaiting-transfer': { text: 'Awaiting Transfer', color: 'var(--ink-muted)' },
};

const BIAS_LABEL = {
  'well-calibrated': 'Well-Calibrated',
  overconfident: 'Overconfident',
  underconfident: 'Underconfident',
} as const;

export function DiagnosticReportView() {
  const {
    modules,
    curriculum,
    ledger,
    runnerStates,
    report,
    sampleReport,
    isSamplePreview,
    navigateTo,
    openChallenge,
    retestChallenge,
    openSampleReport,
    exitSampleReport,
    resetAllSession,
  } = useSessionStore();

  const [copiedNotice, setCopiedNotice] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const activeReport = isSamplePreview ? sampleReport : report;
  const diagStr =
    activeReport.accuracy.diagnosticPct !== null
      ? `${activeReport.accuracy.diagnosticPct}%`
      : '-';
  const transStr =
    activeReport.accuracy.transferPct !== null
      ? `${activeReport.accuracy.transferPct}%`
      : '-';

  const latestRecords = Object.values(ledger.latestAttempts);
  const hasRetries = !isSamplePreview && ledger.totalSubmissions > report.totalFirstAttempts;
  const latestPracticePct =
    hasRetries && latestRecords.length > 0
      ? Math.round(
          (latestRecords.filter((r) => r.isCorrect).length / latestRecords.length) * 100
        )
      : null;

  const hasAnySessionProgress =
    report.totalFirstAttempts > 0 ||
    CURRICULUM.some((c) => (runnerStates[c.id]?.viewingStepIndex ?? 0) > 0);

  const isChallengeClearedLatest = (challengeId: string): boolean => {
    const ch = curriculum.find((c) => c.id === challengeId);
    if (!ch || ch.checkpoints.length === 0) return false;
    return ch.checkpoints.every(
      (cp) => ledger.latestAttempts[makeCheckpointKey(ch.id, cp.id)]?.isCorrect === true
    );
  };

  const handleExportMarkdown = async () => {
    const md = [
      `# DryRun Diagnostic Report (${isSamplePreview ? 'Sample Preview' : 'Live Session'})`,
      `- First-Attempt Gates: ${activeReport.totalFirstAttempts}/18`,
      `- Execution Accuracy: ${activeReport.accuracy.overallPct}% (Diagnostic: ${diagStr}, Transfer: ${transStr})`,
      ...(latestPracticePct !== null
        ? [`- Latest Practice Accuracy (with retries): ${latestPracticePct}%`]
        : []),
      `- Illusion of Competence (Certain + Wrong): ${activeReport.illusionOfCompetence.count} (${activeReport.illusionOfCompetence.ratePct}%)`,
      `- Calibration Score: ${activeReport.calibration.score}/100 (${BIAS_LABEL[activeReport.calibration.bias]})`,
      `- Interpretation: ${activeReport.calibration.interpretation}`,
      '',
      '## Misconceptions',
      ...activeReport.misconceptions.map(
        (m) => `- ${m.meta.title}: ${STATUS_LABEL[m.status].text}`
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(md);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = md;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopiedNotice(true);
          window.setTimeout(() => setCopiedNotice(false), 2000);
        }
      } catch {
        // Clipboard fallback ignored safely
      }
    }
  };

  return (
    <section id="view-report" aria-label="Diagnostic Report">
      <div className="report-top-row">
        <div>
          <span className="label-tiny">Mental-Model Telemetry</span>
          <h1 className="italic-header" style={{ fontSize: 32, marginTop: 2 }}>
            Diagnostic Report
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {!isSamplePreview ? (
            <button type="button" className="btn-outline" onClick={openSampleReport}>
              Preview Sample Report
            </button>
          ) : (
            <button type="button" className="btn-ink" onClick={exitSampleReport}>
              Switch to My Live Session ({report.totalFirstAttempts}/18)
            </button>
          )}
          <button type="button" className="btn-outline" onClick={handleExportMarkdown}>
            {copiedNotice ? 'Copied Summary!' : 'Copy Report'}
          </button>

          {!isSamplePreview && hasAnySessionProgress && (
            !showResetConfirm ? (
              <button
                type="button"
                className="cta-link is-muted"
                onClick={() => setShowResetConfirm(true)}
              >
                Reset Session
              </button>
            ) : (
              <div className="reset-confirm-group" role="group" aria-label="Confirm session reset">
                <button
                  type="button"
                  className="btn-outline is-danger"
                  onClick={() => {
                    setShowResetConfirm(false);
                    resetAllSession();
                    navigateTo('entry');
                  }}
                >
                  Clear All Progress
                </button>
                <button
                  type="button"
                  className="cta-link is-muted"
                  onClick={() => setShowResetConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {isSamplePreview && (
        <div className="sample-banner" role="status">
          <div>
            <strong className="label-tiny">Sample Session Preview</strong>
            <span style={{ marginLeft: 10, fontSize: 13, color: 'var(--ink-primary)' }}>
              Demonstrating telemetry across all 4 modules without altering your live progress.
            </span>
          </div>
          <button type="button" className="cta-link" onClick={exitSampleReport}>
            Back to Live Telemetry &rarr;
          </button>
        </div>
      )}

      {activeReport.totalFirstAttempts === 0 ? (
        <div
          style={{
            border: 'var(--hairline-ink)',
            background: 'var(--surface-white)',
            padding: 28,
            marginBottom: 28,
          }}
        >
          <h2 className="italic-header" style={{ fontSize: 20, marginBottom: 8 }}>
            No Gates Committed Yet
          </h2>
          <p style={{ color: 'var(--ink-secondary)', maxWidth: '62ch', marginBottom: 18 }}>
            Complete at least one Prediction Gate in any module to measure your Execution Accuracy,
            Illusion of Competence count, and Confidence Calibration quadrant.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-monograph"
              onClick={() => navigateTo('entry')}
            >
              Choose a Module
            </button>
            <button type="button" className="btn-outline" onClick={openSampleReport}>
              Load Sample Session Preview
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 3 Clearly Separated Headline Metric Cards */}
          <div className="metrics-row">
            <div className="metric-card">
              <span className="label-tiny">Execution Accuracy</span>
              <div className="metric-value">{activeReport.accuracy.overallPct}%</div>
              <span className="label-muted">
                Part 1: {diagStr} / Part 2: {transStr}
                {activeReport.accuracy.transferGainPct !== null
                  ? ` (${activeReport.accuracy.transferGainPct >= 0 ? '+' : ''}${activeReport.accuracy.transferGainPct}% gain)`
                  : ''}
              </span>
              {latestPracticePct !== null && (
                <span className="label-tiny" style={{ color: 'var(--accent-green)', marginTop: 2 }}>
                  Latest Practice Accuracy (with retries): {latestPracticePct}%
                </span>
              )}
            </div>

            <div className="metric-card">
              <span className="label-tiny">Illusion of Competence</span>
              <div className="metric-value">
                {activeReport.illusionOfCompetence.count}{' '}
                <span style={{ fontSize: 14, fontFamily: 'var(--font-sans)' }}>
                  event{activeReport.illusionOfCompetence.count === 1 ? '' : 's'}
                </span>
              </div>
              <span className="label-muted">
                Certain + Wrong Rate: {activeReport.illusionOfCompetence.ratePct}%
              </span>
            </div>

            <div className="metric-card">
              <span className="label-tiny">Confidence Calibration</span>
              <div className="metric-value">{activeReport.calibration.score} / 100</div>
              <span className="label-tiny" style={{ color: 'var(--accent-vermilion)' }}>
                {BIAS_LABEL[activeReport.calibration.bias]}
              </span>
              <p style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                {activeReport.calibration.interpretation}
              </p>
            </div>
          </div>

          {/* Per-Module Progress Breakdown */}
          <div className="module-progress-section">
            <span className="label-tiny">Module Breakdown: Diagnostic vs. Transfer Check</span>
            <div className="table-scroll-wrap">
              <table className="misconception-table module-progress-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Part 1: Diagnostic</th>
                    <th>Part 2: Transfer</th>
                    <th>Transfer Gain</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map((mod) => {
                    const summary = activeReport.byConcept[mod.conceptId];
                    const diagDone = runnerStates[mod.diagnosticId]?.phase === 'completed';
                    const transDone = runnerStates[mod.transferId]?.phase === 'completed';

                    const diagCell =
                      summary.diagnosticAnswered > 0
                        ? `${summary.diagnosticAccuracyPct}% (${summary.diagnosticCorrect}/${summary.diagnosticAnswered})`
                        : '-';
                    const transCell =
                      summary.transferAnswered > 0
                        ? `${summary.transferAccuracyPct}% (${summary.transferCorrect}/${summary.transferAnswered})`
                        : '-';
                    const gainCell =
                      summary.transferGainPct !== null
                        ? `${summary.transferGainPct >= 0 ? '+' : ''}${summary.transferGainPct}%`
                        : '-';

                    const targetId =
                      !isSamplePreview && diagDone && !transDone
                        ? mod.transferId
                        : mod.diagnosticId;
                    const actionText = isSamplePreview
                      ? 'Try Live →'
                      : diagDone && transDone
                        ? 'Review →'
                        : diagDone
                          ? 'Start Transfer →'
                          : 'Start →';

                    return (
                      <tr key={mod.conceptId}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {MODULE_NUMBERS[mod.conceptId]} &middot; {CONCEPT_TITLES[mod.conceptId]}
                          </div>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          {diagCell}
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          {transCell}
                        </td>
                        <td
                          className="mono"
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color:
                              summary.transferGainPct !== null && summary.transferGainPct >= 0
                                ? 'var(--accent-green)'
                                : 'var(--ink-muted)',
                          }}
                        >
                          {gainCell}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="cta-link"
                            onClick={() => openChallenge(targetId, 'challenge')}
                          >
                            {actionText}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2-Column Body: 2x2 Quadrant + Misconception Table */}
          <div className="report-split">
            <div>
              <span className="label-tiny">Confidence vs Accuracy Quadrant</span>
              <div className="quadrant-grid">
                <div className="quadrant-cell">
                  <span className="label-muted">Fragile / Lucky Guess</span>
                  <div className="quadrant-count">{activeReport.quadrants['fragile-guess']}</div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    Right + Low Confidence
                  </span>
                </div>

                <div className="quadrant-cell is-mastery">
                  <span className="label-tiny" style={{ color: 'var(--accent-green)' }}>
                    Verified Mastery
                  </span>
                  <div className="quadrant-count" style={{ color: 'var(--accent-green)' }}>
                    {activeReport.quadrants['verified-mastery']}
                  </div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--accent-green)' }}>
                    Right + Certain
                  </span>
                </div>

                <div className="quadrant-cell">
                  <span className="label-muted">Conscious Gap</span>
                  <div className="quadrant-count">{activeReport.quadrants['conscious-gap']}</div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    Wrong + Low Confidence
                  </span>
                </div>

                <div className="quadrant-cell is-illusion">
                  <span className="label-tiny">Illusion of Competence</span>
                  <div className="quadrant-count" style={{ color: 'var(--accent-vermilion)' }}>
                    {activeReport.quadrants['illusion-of-competence']}
                  </div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--accent-vermilion)' }}>
                    Wrong + Certain
                  </span>
                </div>
              </div>
            </div>

            <div>
              <span className="label-tiny">Misconception Diagnostic</span>
              {activeReport.misconceptions.length === 0 ? (
                <div
                  style={{
                    marginTop: 14,
                    border: 'var(--hairline-ink)',
                    background: 'var(--surface-white)',
                    padding: 20,
                  }}
                >
                  <strong style={{ color: 'var(--accent-green)' }}>
                    Zero misconceptions triggered so far.
                  </strong>
                  <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Every committed first-attempt prediction matched actual machine execution.
                  </p>
                </div>
              ) : (
                <table className="misconception-table">
                  <thead>
                    <tr>
                      <th>Identified Misconception</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeReport.misconceptions.map((item) => {
                      const st = STATUS_LABEL[item.status];
                      const targetChallengeId =
                        item.triggeredInChallengeIds[item.triggeredInChallengeIds.length - 1] ??
                        'rec-diag';
                      const targetCh = curriculum.find((c) => c.id === targetChallengeId);
                      const pairedTransfer = targetCh ? getPairedChallenge(targetCh) : undefined;
                      const clearedOnRetry =
                        !isSamplePreview &&
                        item.status === 'still-active' &&
                        isChallengeClearedLatest(targetChallengeId);

                      return (
                        <tr key={item.misconceptionId}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{item.meta.shortTag}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                              {item.meta.title}
                            </div>
                          </td>
                          <td className="mono" style={{ fontSize: 11, color: st.color, fontWeight: 700 }}>
                            <div>{st.text}</div>
                            {clearedOnRetry && (
                              <div style={{ fontSize: 10, color: 'var(--accent-green)', marginTop: 2 }}>
                                Cleared on practice retry
                              </div>
                            )}
                          </td>
                          <td>
                            {isSamplePreview ? (
                              <button
                                type="button"
                                className="cta-link"
                                onClick={() => openChallenge(targetChallengeId, 'challenge')}
                              >
                                Try Module &rarr;
                              </button>
                            ) : item.status === 'awaiting-transfer' && pairedTransfer ? (
                              <button
                                type="button"
                                className="cta-link"
                                onClick={() => openChallenge(pairedTransfer.id, 'challenge')}
                              >
                                Run Transfer &rarr;
                              </button>
                            ) : item.status === 'repaired-on-transfer' ? (
                              <button
                                type="button"
                                className="cta-link"
                                onClick={() => openChallenge(targetChallengeId, 'challenge')}
                              >
                                View Trace
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="cta-link"
                                onClick={() => retestChallenge(targetChallengeId)}
                              >
                                Re-test
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

      <div style={{ marginTop: 32 }}>
        <button
          type="button"
          className="btn-monograph"
          onClick={() => navigateTo('entry')}
        >
          Return to Modules
        </button>
      </div>
    </section>
  );
}
