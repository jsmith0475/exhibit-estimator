/**
 * Storage utilities for saving/loading estimates via Supabase.
 * Falls back to localStorage if Supabase is not configured.
 */

import { supabaseWithAuth } from '../lib/supabase';

const STORAGE_KEY = 'exhibit-estimator-data';
const SETTINGS_KEY = 'exhibit-estimator-settings';

function checkSupabaseConfig() {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
    console.warn('Supabase not configured. Using localStorage fallback.');
    return false;
  }
  return true;
}

function migrateEstimateToWorksheets(estimate) {
  // If already has worksheets array, no migration needed
  if (estimate.worksheets && Array.isArray(estimate.worksheets)) {
    return estimate;
  }

  // Migrate old format to new format
  const migrated = { ...estimate };

  // Create worksheets array with old data in first worksheet
  migrated.worksheets = [];

  // If has old parts array, create first worksheet with it
  if (estimate.parts && estimate.parts.length > 0) {
    migrated.worksheets.push({
      id: 'ws-1',
      name: estimate.worksheetName || 'Worksheet 1',
      description: estimate.worksheetDescription || '',
      parts: estimate.parts
    });
  }

  // Create default 6 worksheets (Excel's Tab 1-6)
  while (migrated.worksheets.length < 6) {
    const num = migrated.worksheets.length + 1;
    migrated.worksheets.push({
      id: `ws-${num}`,
      name: `Worksheet ${num}`,
      description: '',
      parts: []
    });
  }

  // Remove old fields
  delete migrated.parts;
  delete migrated.worksheetName;
  delete migrated.worksheetDescription;

  return migrated;
}

export async function saveEstimate(estimate, getToken) {
  // Apply migration before saving
  const migratedEstimate = migrateEstimateToWorksheets(estimate);

  // Auto-increment version on save
  if (migratedEstimate.settings) {
    const estimates = !checkSupabaseConfig() || !getToken
      ? getAllEstimatesLocal()
      : await getAllEstimates(getToken);
    const existingEstimate = estimates.find(e => e.id === migratedEstimate.id);

    // Only increment version if this is an update (not a new estimate)
    if (existingEstimate && existingEstimate.settings?.version) {
      migratedEstimate.settings.version = (existingEstimate.settings.version || 1) + 1;
    } else if (!migratedEstimate.settings.version) {
      migratedEstimate.settings.version = 1;
    }
  }

  if (!checkSupabaseConfig() || !getToken) {
    const estimates = getAllEstimatesLocal();
    const idx = estimates.findIndex(e => e.id === migratedEstimate.id);
    if (idx >= 0) {
      estimates[idx] = { ...migratedEstimate, updatedAt: new Date().toISOString() };
    } else {
      estimates.push({ ...migratedEstimate, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
    return migratedEstimate;
  }

  try {
    const token = await getToken({ template: 'supabase' });
    if (!token) {
      alert('No Supabase JWT token returned from Clerk. Check JWT template name is exactly "supabase".');
      throw new Error('No token');
    }
    const supabase = await supabaseWithAuth(getToken);
    const payload = JSON.parse(atob(token.split('.')[1]));
    const userId = payload.sub;

    const estimateData = {
      user_id: userId,
      client_name: migratedEstimate.clientName || null,
      show_name: migratedEstimate.showName || null,
      show_open_date: migratedEstimate.showOpenDate || null,
      show_close_date: migratedEstimate.showCloseDate || null,
      data: migratedEstimate,
      updated_at: new Date().toISOString()
    };

    if (migratedEstimate.id && migratedEstimate.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      estimateData.id = migratedEstimate.id;
    }

    const { data, error } = await supabase
      .from('estimates')
      .upsert(estimateData, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      alert('Supabase save error: ' + error.message);
      throw error;
    }

    return { ...migratedEstimate, id: data.id };
  } catch (error) {
    alert('Save failed: ' + (error?.message || JSON.stringify(error)));
    console.error('Error saving estimate:', error);
    throw error;
  }
}

export async function getAllEstimates(getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    return getAllEstimatesLocal().map(migrateEstimateToWorksheets);
  }

  try {
    const supabase = await supabaseWithAuth(getToken);
    const { data, error } = await supabase
      .from('estimates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data.map(row => {
      const migrated = migrateEstimateToWorksheets(row.data);
      return {
        ...migrated,
        id: row.id,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    });
  } catch (error) {
    console.error('Error loading estimates:', error);
    return getAllEstimatesLocal().map(migrateEstimateToWorksheets);
  }
}

export async function getEstimate(id, getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    const estimate = getAllEstimatesLocal().find(e => e.id === id);
    return estimate ? migrateEstimateToWorksheets(estimate) : null;
  }

  try {
    const supabase = await supabaseWithAuth(getToken);
    const { data, error } = await supabase
      .from('estimates')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    const migrated = migrateEstimateToWorksheets(data.data);
    return {
      ...migrated,
      id: data.id,
      createdAt: data.created_at,
      updatedAt: data.updated_at
    };
  } catch (error) {
    console.error('Error loading estimate:', error);
    return null;
  }
}

export async function deleteEstimate(id, getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    const estimates = getAllEstimatesLocal().filter(e => e.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
    return;
  }

  try {
    const supabase = await supabaseWithAuth(getToken);
    const { error } = await supabase
      .from('estimates')
      .delete()
      .eq('id', id);

    if (error) throw error;
  } catch (error) {
    console.error('Error deleting estimate:', error);
    throw error;
  }
}

function getAllEstimatesLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch { return []; }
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
