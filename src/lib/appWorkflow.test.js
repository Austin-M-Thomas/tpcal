import { describe, expect, it } from 'vitest';
import { addForecastJob, closeJobWithActuals } from './appWorkflow.js';
import { JOB_STATUS, defaultSettings } from './models.js';
import { APP_STORAGE_KEY, initialAppState, loadAppState, saveAppState } from './storage.js';

function createMemoryStorage() {
  const values = new Map();

  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

const forecast = {
  jobName: 'Water heater swap',
  customerName: 'Riverside Rentals',
  category: 'Plumbing',
  laborHours: 6,
  laborCostPerHour: 45,
  billableLaborRate: 95,
  materialsCost: 650,
  materialsMarkupPercent: 25,
  otherCosts: 80,
  overheadPercent: 12,
  targetMarginPercent: 28,
  quotedPrice: 1550,
};

describe('app workflow', () => {
  it('creates a forecast, closes it with actuals, and preserves it through storage', () => {
    const storage = createMemoryStorage();
    const forecastSavedAt = '2026-04-26T15:00:00.000Z';
    const actualsSavedAt = '2026-04-27T18:30:00.000Z';
    const actuals = {
      laborHours: 7,
      revenue: 1600,
      materialsCost: 700,
      otherCosts: 90,
      notes: 'Extra shutoff valve added.',
    };

    const stateWithForecast = addForecastJob(
      { ...initialAppState, settings: defaultSettings, jobs: [] },
      forecast,
      { id: 'job-water-heater', now: forecastSavedAt },
    );

    expect(saveAppState(stateWithForecast, storage)).toBe(true);

    const reloadedForecastState = loadAppState(storage);
    expect(reloadedForecastState.jobs).toHaveLength(1);
    expect(reloadedForecastState.jobs[0]).toMatchObject({
      id: 'job-water-heater',
      status: JOB_STATUS.FORECAST,
      createdAt: forecastSavedAt,
      updatedAt: forecastSavedAt,
      forecast,
      actuals: null,
    });

    const closedState = closeJobWithActuals(
      reloadedForecastState,
      'job-water-heater',
      actuals,
      { now: actualsSavedAt },
    );

    expect(saveAppState(closedState, storage)).toBe(true);

    const reloadedClosedState = loadAppState(storage);
    expect(JSON.parse(storage.getItem(APP_STORAGE_KEY))).toMatchObject({
      jobs: [
        {
          id: 'job-water-heater',
          status: JOB_STATUS.CLOSED,
        },
      ],
    });
    expect(reloadedClosedState.jobs[0]).toMatchObject({
      id: 'job-water-heater',
      status: JOB_STATUS.CLOSED,
      createdAt: forecastSavedAt,
      updatedAt: actualsSavedAt,
      forecast,
      actuals,
    });
  });
});
