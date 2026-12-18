import { useEffect, useState } from 'react';
import { useSessionStore } from '../../store/useSessionStore';
import { CodeStage } from './CodeStage';
import { DivergenceModal } from './DivergenceModal';
import { RuntimeStage } from './RuntimeStage';

export function LabView() {
  const { runnerState, activeCheckpoint } = useSessionStore();
  const [modalDismissedForGate, setModalDismissedForGate] = useState(false);

  // Re-open DivergenceModal automatically whenever a new why-check lock triggers
  useEffect(() => {
    setModalDismissedForGate(false);
  }, [runnerState.phase, activeCheckpoint?.id]);

  const showModal =
    runnerState.phase === 'awaiting-why-check' && !modalDismissedForGate;

  return (
    <section id="view-lab" aria-label="Interactive Lab Workspace">
      <div className="lab-layout">
        <CodeStage onOpenDivergenceModal={() => setModalDismissedForGate(false)} />
        <div className="panel-right">
          <RuntimeStage />
        </div>
      </div>

      {showModal && (
        <DivergenceModal onPeekWorkspace={() => setModalDismissedForGate(true)} />
      )}
    </section>
  );
}
