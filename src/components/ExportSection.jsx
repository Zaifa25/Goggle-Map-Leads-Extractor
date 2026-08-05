import React from 'react';
import { exportToCSV, exportToExcel, deduplicateResults } from '../utils/exportUtils';

export default function ExportSection({ results, onExported }) {
  const disabled = !results || results.length === 0;

  const handleCSV = () => {
    const deduped = deduplicateResults(results);
    exportToCSV(deduped);
    onExported?.('CSV file exported.');
  };

  const handleExcel = () => {
    const deduped = deduplicateResults(results);
    exportToExcel(deduped);
    onExported?.('Excel file exported.');
  };

  return (
    <div className="px-3 py-3">
      <div className="d-flex gap-2">
        <button className="btn btn-outline-primary btn-sm flex-fill" disabled={disabled} onClick={handleCSV}>
          ⬇ Export CSV
        </button>
        <button className="btn btn-primary btn-sm flex-fill" disabled={disabled} onClick={handleExcel}>
          ⬇ Export Excel
        </button>
      </div>
    </div>
  );
}
