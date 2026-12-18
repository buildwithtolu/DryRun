import { EntryView } from './components/entry/EntryView';
import { EditorialHeader } from './components/layout/EditorialHeader';
import { DiagnosticReportView } from './components/report/DiagnosticReportView';
import { PostRunSummaryView } from './components/summary/PostRunSummaryView';
import { LabView } from './components/workspace/LabView';
import { SessionProvider, useSessionStore } from './store/useSessionStore';

function DryRunShell() {
  const { activeView } = useSessionStore();

  return (
    <div className="app-container">
      <EditorialHeader />
      <main>
        {activeView === 'entry' && <EntryView />}
        {activeView === 'lab' && <LabView />}
        {activeView === 'summary' && <PostRunSummaryView />}
        {activeView === 'report' && <DiagnosticReportView />}
      </main>
    </div>
  );
}

export function App() {
  return (
    <SessionProvider>
      <DryRunShell />
    </SessionProvider>
  );
}

export default App;
