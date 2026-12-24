import { useState } from 'react';
import {
  CURRICULUM,
  getPairedChallenge,
  makeCheckpointKey,
  type MisconceptionRepairStatus,
} from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES } from '../common/moduleLabels';

const STATUS_LABEL: Record<MisconceptionRepairStatus, { text: string; tone: string }> = {
  'still-active': { text: 'Still active', tone: 'is-accent' },
  'repaired-on-transfer': { text: 'Repaired on transfer', tone: 'is-green' },
  'awaiting-transfer': { text: 'Awaiting transfer', tone: '' },
};

const BIAS_LABEL = {
  'well-calibrated': 'Well-calibrated',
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
        // Clipboard unavailable
      }
    }
  };

  return (
    <section id="view-report" className="report-shell" aria-label="Diagnostic report">
      <div className="report-header">
        <div>
          <h1 className="ts-title report-title">Diagnostic report</h1>
          <p className="report-subtitle">
            All scores reflect first-attempt predictions so retries never inflate mastery.
          </p>
        </div>

        <div className="report-controls">
          {!isSamplePreview && activeReport.totalFirstAttempts > 0 && (
            <button key="sample-btn" type="button" className="secondary-btn" onClick={openSampleReport}>
              Sample report
            </button>
          )}
          {isSamplePreview && (
            <button key="live-btn" type="button" className="secondary-btn is-strong" onClick={exitSampleReport}>
              Live session ({report.totalFirstAttempts}/18)
            </button>
          )}
          {activeReport.totalFirstAttempts > 0 && (
            <button type="button" className="secondary-btn" onClick={handleExportMarkdown}>
              {copiedNotice ? 'Copied summary' : 'Copy summary'}
            </button>
          )}

          {!isSamplePreview && hasAnySessionProgress && (
            !showResetConfirm ? (
              <button
                type="button"
                className="text-action-btn"
                onClick={() => setShowResetConfirm(true)}
              >
                Reset progress
              </button>
            ) : (
              <div className="reset-group" role="group" aria-label="Confirm reset">
                <button
                  type="button"
                  className="secondary-btn is-danger"
                  onClick={() => {
                    setShowResetConfirm(false);
                    resetAllSession();
                    navigateTo('entry');
                  }}
                >
                  Clear all progress
                </button>
                <button
                  type="button"
                  className="text-action-btn"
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
        <div className="sample-notice" role="status">
          <span>
            <strong>Sample preview.</strong> Example session across all four modules. Your live
            progress is untouched.
          </span>
          <button type="button" className="text-action-btn" onClick={exitSampleReport}>
            Back to live report
          </button>
        </div>
      )}

      {activeReport.totalFirstAttempts === 0 ? (
        <div className="folio-sheet empty-report">
          <h2 className="ts-title section-heading">No predictions recorded yet</h2>
          <p className="folio-lead">
            Commit at least one checkpoint in any module to measure accuracy, illusion of
            competence events, and confidence calibration.
          </p>
          <div className="folio-actions">
            <button
              type="button"
              className="ts-button"
              onClick={() => navigateTo('entry')}
            >
              Browse modules
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={openSampleReport}
            >
              Preview sample report
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="report-metrics-grid">
            <div className="report-metric-card">
              <span className="metric-label">First-try accuracy</span>
              <span className="metric-number">{activeReport.accuracy.overallPct}%</span>
              <span className="metric-detail">
                Diagnostic {diagStr}, transfer {transStr}
                {activeReport.accuracy.transferGainPct !== null
                  ? ` (${activeReport.accuracy.transferGainPct >= 0 ? '+' : ''}${activeReport.accuracy.transferGainPct}%)`
                  : ''}
              </span>
              {latestPracticePct !== null && (
                <span className="metric-detail is-green">
                  Latest practice accuracy with retries: {latestPracticePct}%
                </span>
              )}
            </div>

            <div className="report-metric-card">
              <span className="metric-label">Illusion of competence</span>
              <span className="metric-number">
                {activeReport.illusionOfCompetence.count}{' '}
                <span className="metric-unit">
                  {activeReport.illusionOfCompetence.count === 1 ? 'event' : 'events'}
                </span>
              </span>
              <span className="metric-detail">
                Certain and wrong rate: {activeReport.illusionOfCompetence.ratePct}%
              </span>
            </div>

            <div className="report-metric-card">
              <span className="metric-label">Confidence calibration</span>
              <span className="metric-number">
                {activeReport.calibration.score}
                <span className="metric-unit"> / 100</span>
              </span>
              <span className="metric-detail is-accent">
                {activeReport.calibration.bias === 'overconfident' &&
                activeReport.illusionOfCompetence.count === 0 &&
                activeReport.accuracy.overallPct < 50
                  ? 'Confidence above accuracy'
                  : BIAS_LABEL[activeReport.calibration.bias]}
              </span>
              <p className="metric-explain">{activeReport.calibration.interpretation}</p>
            </div>
          </div>

          <div className="report-sheet">
            <h2 className="section-heading">Module breakdown</h2>
            <div className="table-scroll">
              <table className="data-table is-responsive module-breakdown-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Diagnostic</th>
                    <th>Transfer check</th>
                    <th>Gain</th>
                    <th className="col-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map((mod) => {
                    const summary = activeReport.byConcept[mod.conceptId];
                    const diagDone = runnerStates[mod.diagnosticId]?.phase === 'completed';
                    const transDone = runnerStates[mod.transferId]?.phase === 'completed';
                    const hasPartialAnswers =
                      summary.diagnosticAnswered > 0 || summary.transferAnswered > 0;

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
                      ? 'Try live'
                      : diagDone && transDone
                        ? 'Review'
                        : diagDone
                          ? 'Start transfer'
                          : hasPartialAnswers
                            ? 'Resume'
                            : 'Start';

                    return (
                      <tr key={mod.conceptId}>
                        <td className="cell-strong cell-primary" data-label="Module">
                          {CONCEPT_TITLES[mod.conceptId]}
                        </td>
                        <td className="mono cell-metric" data-label="Diagnostic">
                          {diagCell}
                        </td>
                        <td className="mono cell-metric" data-label="Transfer">
                          {transCell}
                        </td>
                        <td
                          data-label="Gain"
                          className={`mono cell-metric ${
                            summary.transferGainPct !== null && summary.transferGainPct >= 0
                              ? 'is-green-text'
                              : ''
                          }`}
                        >
                          {gainCell}
                        </td>
                        <td className="col-action cell-action">
                          <button
                            type="button"
                            className="table-action-btn"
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

          <div className="report-lower-grid">
            <div className="report-sheet">
              <h2 className="section-heading">Confidence and accuracy</h2>
              <div className="quadrant-grid">
                <div className="quadrant-cell">
                  <span className="quadrant-title">Lucky guess</span>
                  <span className="quadrant-count">{activeReport.quadrants['fragile-guess']}</span>
                  <span className="quadrant-sub">Right, low confidence</span>
                </div>

                <div className="quadrant-cell is-mastery">
                  <span className="quadrant-title is-green">Verified mastery</span>
                  <span className="quadrant-count is-green">
                    {activeReport.quadrants['verified-mastery']}
                  </span>
                  <span className="quadrant-sub is-green">Right, certain</span>
                </div>

                <div className="quadrant-cell">
                  <span className="quadrant-title">Conscious gap</span>
                  <span className="quadrant-count">{activeReport.quadrants['conscious-gap']}</span>
                  <span className="quadrant-sub">Wrong, low confidence</span>
                </div>

                <div className="quadrant-cell is-illusion">
                  <span className="quadrant-title is-accent">Illusion of competence</span>
                  <span className="quadrant-count is-accent">
                    {activeReport.quadrants['illusion-of-competence']}
                  </span>
                  <span className="quadrant-sub is-accent">Wrong, certain</span>
                </div>
              </div>
            </div>

            <div className="report-sheet">
              <h2 className="section-heading">Misconceptions</h2>
              {activeReport.misconceptions.length === 0 ? (
                <p className="clean-report-note">
                  No misconceptions triggered yet. Every first-attempt prediction matched actual
                  runtime execution.
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="data-table is-responsive misconceptions-table">
                    <thead>
                      <tr>
                        <th>Concept</th>
                        <th>Status</th>
                        <th className="col-action">Action</th>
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
                            <td className="cell-concept">
                              <div className="cell-strong">{item.meta.shortTag}</div>
                              <div className="cell-sub">{item.meta.title}</div>
                            </td>
                            <td className="cell-status">
                              <div className={`status-text ${st.tone}`}>{st.text}</div>
                              {clearedOnRetry && (
                                <div className="retry-badge-text">Cleared on retry</div>
                              )}
                            </td>
                            <td className="col-action cell-action">
                              {isSamplePreview ? (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  onClick={() => openChallenge(targetChallengeId, 'challenge')}
                                >
                                  Try live
                                </button>
                              ) : item.status === 'awaiting-transfer' && pairedTransfer ? (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  onClick={() => openChallenge(pairedTransfer.id, 'challenge')}
                                >
                                  Run transfer
                                </button>
                              ) : item.status === 'repaired-on-transfer' ? (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  onClick={() => openChallenge(targetChallengeId, 'challenge')}
                                >
                                  View trace
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="table-action-btn"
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
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <div className="report-footer">
        <button
          type="button"
          className="secondary-btn"
          onClick={() => navigateTo('entry')}
        >
          Back to modules
        </button>
      </div>
    </section>
  );
}
