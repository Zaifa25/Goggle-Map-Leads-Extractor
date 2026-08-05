import React from 'react';
import Header from './components/Header';
import StatsBar from './components/StatsBar';
import ProgressSection from './components/ProgressSection';
import Controls from './components/Controls';
import ResultsTable from './components/ResultsTable';
import ExportSection from './components/ExportSection';
import Alerts from './components/Alerts';
import { useExtractionState } from './hooks/useExtractionState';

export default function App() {
  const { state, notice, start, pause, resume, stop, clear } = useExtractionState();

  return (
    <div style={{ width: '540px' }}>
      <Header />
      <Alerts notice={notice} />
      <StatsBar totalFound={state.totalFound} extractedCount={state.extractedCount} status={state.status} />
      <ProgressSection
        totalFound={state.totalFound}
        extractedCount={state.extractedCount}
        current={state.current}
        status={state.status}
      />
      <Controls status={state.status} onStart={start} onPause={pause} onResume={resume} onStop={stop} onClear={clear} />
      <ResultsTable results={state.results} />
      <ExportSection results={state.results} onExported={() => {}} />
      <div className="text-center text-muted py-2 border-top" style={{ fontSize: '0.65rem' }}>
        Only use this tool on publicly visible business listings and in accordance with Google's Terms of Service.
      </div>
    </div>
  );
}
