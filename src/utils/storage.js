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

export async function saveEstimate(estimate, getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    const estimates = getAllEstimatesLocal();
    const idx = estimates.findIndex(e => e.id === estimate.id);
    if (idx >= 0) {
      estimates[idx] = { ...estimate, updatedAt: new Date().toISOString() };
    } else {
      estimates.push({ ...estimate, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
    return estimate;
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
      client_name: estimate.clientName || null,
      show_name: estimate.showName || null,
      data: estimate,
      updated_at: new Date().toISOString()
    };

    if (estimate.id && estimate.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      estimateData.id = estimate.id;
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

    return { ...estimate, id: data.id };
  } catch (error) {
    alert('Save failed: ' + (error?.message || JSON.stringify(error)));
    console.error('Error saving estimate:', error);
    throw error;
  }
}

export async function getAllEstimates(getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    return getAllEstimatesLocal();
  }

  try {
    const supabase = await supabaseWithAuth(getToken);
    const { data, error } = await supabase
      .from('estimates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data.map(row => ({
      ...row.data,
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  } catch (error) {
    console.error('Error loading estimates:', error);
    return getAllEstimatesLocal();
  }
}

export async function getEstimate(id, getToken) {
  if (!checkSupabaseConfig() || !getToken) {
    return getAllEstimatesLocal().find(e => e.id === id);
  }

  try {
    const supabase = await supabaseWithAuth(getToken);
    const { data, error } = await supabase
      .from('estimates')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    return {
      ...data.data,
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
