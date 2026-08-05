import React from 'react';

function cell(value) {
  if (!value || value === 'Not Available') return <span className="text-muted fst-italic">Not Available</span>;
  if (value === 'Looking up...') {
    return (
      <span className="text-muted">
        <span className="spinner-border spinner-border-sm me-1" style={{ width: '0.65rem', height: '0.65rem' }} />
        Looking up...
      </span>
    );
  }
  return value;
}

export default function ResultsTable({ results }) {
  if (!results || results.length === 0) {
    return (
      <div className="px-3 pt-3">
        <div className="text-center text-muted border rounded p-4" style={{ fontSize: '0.8rem' }}>
          No results yet. Click <strong>Start Extraction</strong> on a Google Maps search page.
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 pt-3">
      <div className="table-responsive border rounded" style={{ maxHeight: '260px', overflowY: 'auto' }}>
        <table className="table table-sm table-hover table-striped mb-0" style={{ fontSize: '0.72rem' }}>
          <thead className="table-dark" style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th>Business Name</th>
              <th>Address</th>
              <th>Phone</th>
              <th>Website</th>
              <th>Email</th>
              <th>Facebook</th>
              <th>Instagram</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.id}>
                <td className="text-truncate" style={{ maxWidth: '110px' }} title={r.name}>
                  {cell(r.name)}
                </td>
                <td className="text-truncate" style={{ maxWidth: '130px' }} title={r.address}>
                  {cell(r.address)}
                </td>
                <td className="text-truncate" style={{ maxWidth: '85px' }} title={r.phone}>
                  {cell(r.phone)}
                </td>
                <td className="text-truncate" style={{ maxWidth: '85px' }} title={r.website}>
                  {r.website && r.website !== 'Not Available' && r.website !== 'Looking up...' ? (
                    <a href={r.website} target="_blank" rel="noreferrer">
                      link
                    </a>
                  ) : (
                    cell(r.website)
                  )}
                </td>
                <td className="text-truncate" style={{ maxWidth: '110px' }} title={r.email}>
                  {cell(r.email)}
                </td>
                <td className="text-truncate" style={{ maxWidth: '90px' }} title={r.facebook}>
                  {r.facebook && r.facebook.startsWith('http') ? (
                    <a href={r.facebook} target="_blank" rel="noreferrer">
                      Facebook
                    </a>
                  ) : (
                    cell(r.facebook)
                  )}
                </td>
                <td className="text-truncate" style={{ maxWidth: '90px' }} title={r.instagram}>
                  {r.instagram && r.instagram.startsWith('http') ? (
                    <a href={r.instagram} target="_blank" rel="noreferrer">
                      Instagram
                    </a>
                  ) : (
                    cell(r.instagram)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
