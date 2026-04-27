import { beforeEach, describe, expect, it } from 'vitest';
import {
  APP_STORAGE_KEY,
  clearAppState,
  createExportJson,
  initialAppState,
  loadAppState,
  parseImportJson,
  saveAppState,
} from './storage.js';
import { defaultSettings } from './models.js';

function createMemoryStorage() {
  const values = new Map();

  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

describe('app state storage', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  it('returns the initial app state when storage is empty', () => {
    expect(loadAppState(storage)).toEqual(initialAppState);
  });

  it('saves and loads settings and jobs', () => {
    const state = {
      settings: { ...defaultSettings, businessName: 'North Ridge Electric' },
      jobs: [
        {
          id: 'job-1',
          status: 'forecast',
          createdAt: '2026-04-26T00:00:00.000Z',
          updatedAt: '2026-04-26T00:00:00.000Z',
          forecast: {
            jobName: 'Panel swap',
            customerName: 'Acme',
            category: 'Electrical',
            laborHours: 8,
            laborCostPerHour: 40,
            billableLaborRate: 85,
            materialsCost: 500,
            materialsMarkupPercent: 20,
            otherCosts: 50,
            overheadPercent: 10,
            targetMarginPercent: 30,
            quotedPrice: 1500,
          },
          actuals: null,
          notes: '',
        },
      ],
    };

    expect(saveAppState(state, storage)).toBe(true);
    expect(loadAppState(storage)).toEqual({
      version: 1,
      settings: { ...defaultSettings, businessName: 'North Ridge Electric' },
      jobs: state.jobs,
    });
  });

  it('falls back to the initial state for corrupt stored JSON', () => {
    storage.setItem(APP_STORAGE_KEY, '{bad json');

    expect(loadAppState(storage)).toEqual(initialAppState);
  });

  it('normalizes missing settings and jobs fields', () => {
    storage.setItem(APP_STORAGE_KEY, JSON.stringify({ settings: [], jobs: null }));

    expect(loadAppState(storage)).toEqual(initialAppState);
  });

  it('clears stored app state', () => {
    saveAppState({ jobs: [{ id: 'job-1' }] }, storage);

    expect(clearAppState(storage)).toBe(true);
    expect(loadAppState(storage)).toEqual(initialAppState);
  });

  it('creates normalized export JSON', () => {
    const exported = createExportJson({
      settings: { businessName: 'North Ridge Electric' },
      jobs: [{ id: 'job-1', forecast: { jobName: 'Panel swap' } }],
    });

    expect(JSON.parse(exported)).toMatchObject({
      version: 1,
      settings: {
        ...defaultSettings,
        businessName: 'North Ridge Electric',
      },
      jobs: [
        {
          id: 'job-1',
          status: 'forecast',
          forecast: {
            jobName: 'Panel swap',
          },
        },
      ],
    });
  });

  it('parses import JSON through app state normalization', () => {
    expect(
      parseImportJson(
        JSON.stringify({
          settings: { laborCostPerHour: '55' },
          jobs: [{ id: 'job-2', status: 'closed', actuals: { revenue: '1800' } }],
        }),
      ),
    ).toMatchObject({
      version: 1,
      settings: {
        ...defaultSettings,
        laborCostPerHour: 55,
      },
      jobs: [
        {
          id: 'job-2',
          status: 'closed',
          actuals: {
            revenue: 1800,
          },
        },
      ],
    });
  });

  it('round trips exported JSON through import and storage replacement', () => {
    const currentState = {
      settings: { ...defaultSettings, businessName: 'Old data' },
      jobs: [{ id: 'old-job', forecast: { jobName: 'Old job' } }],
    };
    const exportedState = {
      settings: {
        ...defaultSettings,
        businessName: 'North Ridge Electric',
        laborCostPerHour: '52',
      },
      jobs: [
        {
          id: 'forecast-job',
          status: 'forecast',
          createdAt: '2026-04-20T10:00:00.000Z',
          updatedAt: '2026-04-20T10:00:00.000Z',
          forecast: {
            jobName: 'Panel swap',
            customerName: 'Acme',
            category: 'Electrical',
            laborHours: '8',
            laborCostPerHour: '52',
            billableLaborRate: '110',
            materialsCost: '640',
            materialsMarkupPercent: '25',
            otherCosts: '80',
            overheadPercent: '12',
            targetMarginPercent: '32',
            quotedPrice: '2200',
          },
          actuals: {
            revenue: '9999',
          },
          notes: 'Scheduled for Monday',
        },
        {
          id: 'closed-job',
          status: 'closed',
          createdAt: '2026-04-18T09:00:00.000Z',
          updatedAt: '2026-04-19T17:00:00.000Z',
          forecast: {
            jobName: 'Water heater',
            customerName: 'River Bend',
            category: 'Plumbing',
            laborHours: 4,
            quotedPrice: 1400,
          },
          actuals: {
            laborHours: '5.5',
            revenue: '1400',
            materialsCost: '475',
            otherCosts: '35',
            notes: 'Extra disposal fee',
          },
          notes: 'Closed with small overrun',
        },
      ],
    };

    saveAppState(currentState, storage);

    const importedState = parseImportJson(createExportJson(exportedState));
    expect(saveAppState(importedState, storage)).toBe(true);

    expect(loadAppState(storage)).toEqual({
      version: 1,
      settings: {
        ...defaultSettings,
        businessName: 'North Ridge Electric',
        laborCostPerHour: 52,
      },
      jobs: [
        {
          id: 'forecast-job',
          status: 'forecast',
          createdAt: '2026-04-20T10:00:00.000Z',
          updatedAt: '2026-04-20T10:00:00.000Z',
          forecast: {
            jobName: 'Panel swap',
            customerName: 'Acme',
            category: 'Electrical',
            laborHours: 8,
            laborCostPerHour: 52,
            billableLaborRate: 110,
            materialsCost: 640,
            materialsMarkupPercent: 25,
            otherCosts: 80,
            overheadPercent: 12,
            targetMarginPercent: 32,
            quotedPrice: 2200,
          },
          actuals: null,
          notes: 'Scheduled for Monday',
        },
        {
          id: 'closed-job',
          status: 'closed',
          createdAt: '2026-04-18T09:00:00.000Z',
          updatedAt: '2026-04-19T17:00:00.000Z',
          forecast: {
            jobName: 'Water heater',
            customerName: 'River Bend',
            category: 'Plumbing',
            laborHours: 4,
            laborCostPerHour: 52,
            billableLaborRate: defaultSettings.billableLaborRate,
            materialsCost: 0,
            materialsMarkupPercent: defaultSettings.materialsMarkupPercent,
            otherCosts: 0,
            overheadPercent: defaultSettings.overheadPercent,
            targetMarginPercent: defaultSettings.targetMarginPercent,
            quotedPrice: 1400,
          },
          actuals: {
            laborHours: 5.5,
            revenue: 1400,
            materialsCost: 475,
            otherCosts: 35,
            notes: 'Extra disposal fee',
          },
          notes: 'Closed with small overrun',
        },
      ],
    });
  });
});
