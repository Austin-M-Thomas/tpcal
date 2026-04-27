import { describe, expect, it } from 'vitest';
import {
  JOB_STATUS,
  createForecastFromSettings,
  createJobDraft,
  defaultSettings,
  normalizeForecast,
  normalizeJob,
  normalizeSettings,
} from './models.js';

describe('settings model', () => {
  it('provides sensible default business settings', () => {
    expect(normalizeSettings()).toEqual(defaultSettings);
  });

  it('normalizes invalid settings fields back to defaults', () => {
    expect(
      normalizeSettings({
        businessName: 12,
        laborCostPerHour: '55',
        billableLaborRate: null,
        overheadPercent: 'bad',
        targetMarginPercent: 35,
        materialsMarkupPercent: undefined,
      }),
    ).toEqual({
      ...defaultSettings,
      laborCostPerHour: 55,
      targetMarginPercent: 35,
    });
  });

  it('preserves valid zero values while defaulting blanks and nulls', () => {
    expect(
      normalizeSettings({
        laborCostPerHour: 0,
        billableLaborRate: '',
        overheadPercent: null,
        targetMarginPercent: 0,
        materialsMarkupPercent: 0,
      }),
    ).toEqual({
      ...defaultSettings,
      laborCostPerHour: 0,
      targetMarginPercent: 0,
      materialsMarkupPercent: 0,
    });
  });
});

describe('job model', () => {
  it('creates a forecast draft using current settings defaults', () => {
    const settings = {
      ...defaultSettings,
      laborCostPerHour: 50,
      billableLaborRate: 100,
      targetMarginPercent: 35,
    };

    expect(createForecastFromSettings(settings)).toMatchObject({
      laborCostPerHour: 50,
      billableLaborRate: 100,
      targetMarginPercent: 35,
      materialsCost: 0,
    });

    expect(
      createJobDraft({
        id: 'job-1',
        createdAt: '2026-04-26T00:00:00.000Z',
        settings,
      }),
    ).toEqual({
      id: 'job-1',
      status: JOB_STATUS.FORECAST,
      createdAt: '2026-04-26T00:00:00.000Z',
      updatedAt: '2026-04-26T00:00:00.000Z',
      forecast: createForecastFromSettings(settings),
      actuals: null,
      notes: '',
    });
  });

  it('normalizes closed jobs and actuals', () => {
    expect(
      normalizeJob({
        id: 'job-2',
        status: JOB_STATUS.CLOSED,
        createdAt: '2026-04-26T00:00:00.000Z',
        forecast: {
          jobName: 'Panel swap',
          laborHours: '8',
          materialsCost: '600',
        },
        actuals: {
          laborHours: '9.5',
          revenue: '1800',
          materialsCost: '650',
          otherCosts: '50',
          notes: 42,
        },
      }),
    ).toMatchObject({
      id: 'job-2',
      status: JOB_STATUS.CLOSED,
      forecast: {
        jobName: 'Panel swap',
        laborHours: 8,
        materialsCost: 600,
      },
      actuals: {
        laborHours: 9.5,
        revenue: 1800,
        materialsCost: 650,
        otherCosts: 50,
        notes: '',
      },
    });
  });

  it('normalizes missing forecast fields from current settings defaults', () => {
    expect(
      normalizeForecast(
        { jobName: 'Water heater', laborHours: '', quotedPrice: null },
        {
          ...defaultSettings,
          laborCostPerHour: 65,
          billableLaborRate: 120,
          overheadPercent: 15,
          targetMarginPercent: 40,
          materialsMarkupPercent: 30,
        },
      ),
    ).toMatchObject({
      jobName: 'Water heater',
      laborHours: 0,
      laborCostPerHour: 65,
      billableLaborRate: 120,
      overheadPercent: 15,
      targetMarginPercent: 40,
      materialsMarkupPercent: 30,
      quotedPrice: 0,
    });
  });

  it('drops actuals when an imported job is not closed', () => {
    expect(
      normalizeJob({
        id: 'job-3',
        status: JOB_STATUS.FORECAST,
        actuals: {
          revenue: 1200,
        },
      }),
    ).toMatchObject({
      id: 'job-3',
      status: JOB_STATUS.FORECAST,
      actuals: null,
    });
  });
});
