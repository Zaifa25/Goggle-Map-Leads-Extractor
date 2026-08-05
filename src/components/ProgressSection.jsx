import React from 'react';

export default function ProgressSection({ totalFound, extractedCount, current, status }) {
  const pct = totalFound > 0 ? Math.min(100, Math.round((extractedCount / totalFound) * 100)) : 0;
  const isRunning = status === 'Running';

  return (
    <div className="px-3 pt-3">
      <div className="d-flex justify-content-between mb-1" style={{ fontSize: '0.75rem' }}>
        <span className="text-muted">Progress</span>
        <span className="text-muted">{pct}%</span>
      </div>
      <div className="progress" style={{ height: '8px' }}>
        <div
          className={`progress-bar ${isRunning ? 'progress-bar-striped progress-bar-animated' : ''} bg-success`}
          role="progressbar"
          style={{ width: `${pct}%` }}
          aria-valuenow={pct}
          aria-valuemin="0"
          aria-valuemax="100"
        />
      </div>
      {current ? (
        <div className="text-truncate mt-1" style={{ fontSize: '0.72rem' }} title={current}>
          {isRunning && (
            <span className="spinner-border spinner-border-sm text-primary me-1" style={{ width: '0.7rem', height: '0.7rem' }} />
          )}
          <span className="text-muted">Processing:</span> {current}
        </div>
      ) : null}
    </div>
  );
}
