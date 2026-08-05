import React from 'react';

export default function Header() {
  return (
    <div className="d-flex align-items-center gap-2 px-3 py-2 border-bottom bg-primary bg-gradient text-white">
      <span style={{ fontSize: '1.3rem' }}>📍</span>
      <div>
        <div className="fw-bold" style={{ fontSize: '0.95rem', lineHeight: 1.1 }}>
          Google Maps Lead Extractor
        </div>
        <div style={{ fontSize: '0.7rem', opacity: 0.85 }}>Extract & export business leads</div>
      </div>
    </div>
  );
}
