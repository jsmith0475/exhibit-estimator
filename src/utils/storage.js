/**
 * Local storage utilities for saving/loading estimates.
 */

const STORAGE_KEY = 'exhibit-estimator-data';
const SETTINGS_KEY = 'exhibit-estimator-settings';

export function saveEstimate(estimate) {
  const estimates = getAllEstimates();
  const idx = estimates.findIndex(e => e.id === estimate.id);
  if (idx >= 0) {
    estimates[idx] = { ...estimate, updatedAt: new Date().toISOString() };
  } else {
    estimates.push({ ...estimate, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
  return estimate;
}

export function getAllEstimates() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch { return []; }
}

export function getEstimate(id) {
  return getAllEstimates().find(e => e.id === id);
}

export function deleteEstimate(id) {
  const estimates = getAllEstimates().filter(e => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
}

export function exportEstimate(estimate) {
  const blob = new Blob([JSON.stringify(estimate, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `estimate-${estimate.clientName || 'untitled'}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importEstimate(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        resolve(data);
      } catch (err) {
        reject(new Error('Invalid JSON file'));
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

export function getSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  } catch { return {}; }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
