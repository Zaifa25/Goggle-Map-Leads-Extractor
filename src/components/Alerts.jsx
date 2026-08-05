import React from 'react';

export default function Alerts({ notice }) {
  if (!notice) return null;
  const variant = notice.type === 'error' ? 'danger' : 'success';
  return (
    <div className="px-3 pt-2">
      <div className={`alert alert-${variant} py-1 px-2 mb-0`} style={{ fontSize: '0.72rem' }} role="alert">
        {notice.message}
      </div>
    </div>
  );
}
