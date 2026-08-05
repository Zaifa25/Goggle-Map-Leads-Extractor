import React from 'react';

export default function Controls({ status, onStart, onPause, onResume, onStop, onClear }) {
  const isRunning = status === 'Running';
  const isPaused = status === 'Paused';
  const isIdleLike = status === 'Idle' || status === 'Stopped' || status === 'Completed';

  return (
    <div className="px-3 pt-3">
      <div className="d-flex flex-wrap gap-2">
        {isIdleLike && (
          <button className="btn btn-success btn-sm flex-fill" onClick={onStart}>
            ▶ Start Extraction
          </button>
        )}
        {isRunning && (
          <button className="btn btn-warning btn-sm flex-fill" onClick={onPause}>
            ⏸ Pause
          </button>
        )}
        {isPaused && (
          <button className="btn btn-success btn-sm flex-fill" onClick={onResume}>
            ▶ Resume
          </button>
        )}
        {(isRunning || isPaused) && (
          <button className="btn btn-danger btn-sm flex-fill" onClick={onStop}>
            ■ Stop
          </button>
        )}
        <button className="btn btn-outline-secondary btn-sm flex-fill" onClick={onClear}>
          🗑 Clear Results
        </button>
      </div>
    </div>
  );
}
