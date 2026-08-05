import React from 'react';

const STATUS_VARIANT = {
  Idle: 'secondary',
  Running: 'success',
  Paused: 'warning',
  Stopped: 'danger',
  Completed: 'primary',
};

export default function StatsBar({ totalFound, extractedCount, status }) {
  const variant = STATUS_VARIANT[status] || 'secondary';
  return (
    <div className="row g-2 px-3 pt-3">
      <div className="col-4">
        <div className="border rounded p-2 text-center h-100 bg-light">
          <div className="fs-5 fw-bold">{totalFound}</div>
          <div className="text-muted" style={{ fontSize: '0.7rem' }}>
            Found
          </div>
        </div>
      </div>
      <div className="col-4">
        <div className="border rounded p-2 text-center h-100 bg-light">
          <div className="fs-5 fw-bold">{extractedCount}</div>
          <div className="text-muted" style={{ fontSize: '0.7rem' }}>
            Extracted
          </div>
        </div>
      </div>
      <div className="col-4">
        <div className="border rounded p-2 text-center h-100 d-flex flex-column justify-content-center align-items-center bg-light">
          <span className={`badge bg-${variant}`}>{status}</span>
        </div>
      </div>
    </div>
  );
}
