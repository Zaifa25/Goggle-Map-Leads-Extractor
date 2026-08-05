import * as XLSX from 'xlsx';

const COLUMNS = [
  { key: 'name', header: 'Business Name' },
  { key: 'address', header: 'Address' },
  { key: 'phone', header: 'Phone Number' },
  { key: 'website', header: 'Website' },
  { key: 'email', header: 'Email' },
  { key: 'facebook', header: 'Facebook' },
  { key: 'instagram', header: 'Instagram' },
];

function toRows(results) {
  return results.map((r) => {
    const row = {};
    COLUMNS.forEach(({ key, header }) => {
      row[header] = r[key] && r[key] !== 'Looking up...' ? r[key] : (r[key] === 'Looking up...' ? 'Not Available' : 'Not Available');
    });
    return row;
  });
}

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({ url, filename, saveAs: true }, () => {
    // Revoke after a delay to make sure the download has started
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
}

export function exportToCSV(results, filename = 'google-maps-leads.csv') {
  const rows = toRows(results);
  const headerLine = COLUMNS.map((c) => csvEscape(c.header)).join(',');
  const dataLines = rows.map((row) => COLUMNS.map((c) => csvEscape(row[c.header])).join(','));
  const csvContent = [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

export function exportToExcel(results, filename = 'google-maps-leads.xlsx') {
  const rows = toRows(results);
  const worksheet = XLSX.utils.json_to_sheet(rows, { header: COLUMNS.map((c) => c.header) });

  // Reasonable column widths
  worksheet['!cols'] = [
    { wch: 30 }, // Business Name
    { wch: 40 }, // Address
    { wch: 18 }, // Phone
    { wch: 30 }, // Website
    { wch: 28 }, // Email
    { wch: 32 }, // Facebook
    { wch: 32 }, // Instagram
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], { type: 'application/octet-stream' });
  triggerDownload(blob, filename);
}

/** Removes duplicate businesses based on normalized name + address. */
export function deduplicateResults(results) {
  const seen = new Set();
  const deduped = [];
  for (const r of results) {
    const key = `${(r.name || '').trim().toLowerCase()}|${(r.address || '').trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(r);
    }
  }
  return deduped;
}
