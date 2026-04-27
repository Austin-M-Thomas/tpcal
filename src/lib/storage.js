import { defaultSettings, normalizeJobs, normalizeSettings } from './models.js';

export const APP_STORAGE_KEY = 'trade-profit-calculator:v1';

export const initialAppState = {
  version: 1,
  settings: defaultSettings,
  jobs: [],
};

const getBrowserStorage = () => {
  if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
    return null;
  }

  return globalThis.localStorage;
};

export const normalizeAppState = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...initialAppState };
  }

  const settings = normalizeSettings(value.settings);

  return {
    version: 1,
    settings,
    jobs: normalizeJobs(value.jobs, settings),
  };
};

export function loadAppState(storage = getBrowserStorage()) {
  if (!storage) {
    return { ...initialAppState };
  }

  try {
    const storedValue = storage.getItem(APP_STORAGE_KEY);
    return storedValue ? normalizeAppState(JSON.parse(storedValue)) : { ...initialAppState };
  } catch {
    return { ...initialAppState };
  }
}

export function saveAppState(state, storage = getBrowserStorage()) {
  if (!storage) {
    return false;
  }

  storage.setItem(APP_STORAGE_KEY, JSON.stringify(normalizeAppState(state)));
  return true;
}

export function createExportJson(state) {
  return JSON.stringify(normalizeAppState(state), null, 2);
}

export function parseImportJson(value) {
  return normalizeAppState(JSON.parse(value));
}

export function clearAppState(storage = getBrowserStorage()) {
  if (!storage) {
    return false;
  }

  storage.removeItem(APP_STORAGE_KEY);
  return true;
}
