import { useEffect, useState } from 'react';
import { getPairedChallenge } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';
import { CONCEPT_TITLES } from '../common/moduleLabels';
import { CodeStage } from './CodeStage';
import { DivergenceModal } from './DivergenceModal';
import { RuntimeStage } from './RuntimeStage';

export function LabView() {
  const {
    modules,
    activeChallenge,
    runnerState,
    runnerStates,
    activeCheckpoint,
    openChallenge,
  } = useSessionStore();
  const [modalDismissedForGate, setModalDismissedForGate] = useState(false);
  const [wrongChoiceIds, setWrongChoiceIds] = useState<string[]>([]);
  const handleRecordWrongChoice = (choiceId: string) => {
    setWrongChoiceIds((prev) => (prev.includes(choiceId) ? prev : [...prev, choiceId]));
  };

  // Re-open DivergenceModal automatically whenever a new why-check lock triggers,
  // and clear stale wrong-choice markers when leaving/restarting a gate.
  useEffect(() => {
    setModalDismissedForGate(false);
    setWrongChoiceIds([]);
  }, [runnerState.phase, activeChallenge.id, activeCheckpoint?.id]);

  const showModal =
    runnerState.phase === 'awaiting-why-check' && !modalDismissedForGate;

  const isPerturb = runnerState.mode === 'perturb' && Boolean(activeChallenge.perturbVariant);
  const pairedChallenge = getPairedChallenge(activeChallenge);
  const diagChallenge =
    activeChallenge.role === 'diagnostic' ? activeChallenge : pairedChallenge;
  const transferChallenge =
    activeChallenge.role === 'transfer-probe' ? activeChallenge : pairedChallenge;

  const diagDone = Boolean(
    diagChallenge && runnerStates[diagChallenge.id]?.phase === 'completed'
  );
  const transDone = Boolean(
    transferChallenge && runnerStates[transferChallenge.id]?.phase === 'completed'
  );

  return (
    <section id="view-lab" className="lab-shell" aria-label="Interactive runtime lab">
      <div className="scope-bar">
        <div className="module-switcher" role="tablist" aria-label="Curriculum modules">
          {modules.map((mod) => {
            const isCurrentMod = mod.conceptId === activeChallenge.conceptId;
            const modDiagDone = runnerStates[mod.diagnosticId]?.phase === 'completed';
            const modTransDone = runnerStates[mod.transferId]?.phase === 'completed';
            const targetId = modDiagDone && !modTransDone ? mod.transferId : mod.diagnosticId;

            return (
              <button
                key={mod.conceptId}
                type="button"
                role="tab"
                aria-selected={isCurrentMod}
                className={`module-tab ${isCurrentMod ? 'is-active' : ''}`}
                onClick={() => openChallenge(targetId, 'challenge')}
              >
                <span
                  className={`tab-dot ${
                    modDiagDone && modTransDone
                      ? 'is-done'
                      : modDiagDone
                        ? 'is-partial'
                        : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{CONCEPT_TITLES[mod.conceptId]}</span>
              </button>
            );
          })}
        </div>

        <div className="stage-segment" role="tablist" aria-label="Module stages">
          {diagChallenge && (
            <button
              type="button"
              role="tab"
              aria-selected={!isPerturb && activeChallenge.role === 'diagnostic'}
              className={`stage-btn ${
                !isPerturb && activeChallenge.role === 'diagnostic' ? 'is-active' : ''
              }`}
              onClick={() => openChallenge(diagChallenge.id, 'challenge')}
            >
              Diagnostic{diagDone ? ' ✓' : ''}
            </button>
          )}
          {transferChallenge && (
            <button
              type="button"
              role="tab"
              aria-selected={!isPerturb && activeChallenge.role === 'transfer-probe'}
              className={`stage-btn ${
                !isPerturb && activeChallenge.role === 'transfer-probe' ? 'is-active' : ''
              }`}
              onClick={() => openChallenge(transferChallenge.id, 'challenge')}
            >
              Transfer check{transDone ? ' ✓' : ''}
            </button>
          )}
          {diagChallenge?.perturbVariant && (
            <button
              type="button"
              role="tab"
              aria-selected={isPerturb}
              disabled={!diagDone}
              title={
                diagDone
                  ? `Compare: ${diagChallenge.perturbVariant.label}`
                  : 'Complete the Diagnostic first to unlock the what-if change.'
              }
              className={`stage-btn ${isPerturb ? 'is-active' : ''}`}
              onClick={() => openChallenge(diagChallenge.id, 'perturb')}
            >
              What-if change
            </button>
          )}
        </div>
      </div>

      <div className="proof-grid">
        <CodeStage onOpenDivergenceModal={() => setModalDismissedForGate(false)} />
        <RuntimeStage />
      </div>

      {showModal && (
        <DivergenceModal
          wrongChoiceIds={wrongChoiceIds}
          onRecordWrongChoice={handleRecordWrongChoice}
          onPeekWorkspace={() => setModalDismissedForGate(true)}
        />
      )}
    </section>
  );
}
