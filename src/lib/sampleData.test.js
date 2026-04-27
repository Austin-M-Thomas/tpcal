import { describe, expect, it } from 'vitest';
import { summarizeJobs } from './calculations.js';
import { JOB_STATUS, defaultSettings } from './models.js';
import { addSampleDataToState, sampleJobs, sampleSettings } from './sampleData.js';

describe('sample data', () => {
  it('provides forecast and closed jobs that exercise dashboard states', () => {
    expect(sampleJobs).toHaveLength(5);
    expect(sampleJobs.some((job) => job.status === JOB_STATUS.FORECAST)).toBe(true);
    expect(sampleJobs.some((job) => job.status === JOB_STATUS.CLOSED)).toBe(true);

    const summary = summarizeJobs(sampleJobs);
    expect(summary.totalJobs).toBe(5);
    expect(summary.jobsBelowTarget).toBeGreaterThan(0);
    expect(summary.actualRevenue).toBeGreaterThan(0);
  });

  it('loads sample settings for a blank default app state', () => {
    expect(addSampleDataToState({ settings: defaultSettings, jobs: [] })).toEqual({
      version: 1,
      settings: sampleSettings,
      jobs: sampleJobs,
    });
  });

  it('adds missing sample jobs without replacing existing work', () => {
    const existingJob = {
      id: 'real-job',
      status: JOB_STATUS.FORECAST,
      createdAt: '2026-04-26T00:00:00.000Z',
      updatedAt: '2026-04-26T00:00:00.000Z',
      forecast: {
        jobName: 'Customer work',
      },
      actuals: null,
    };

    const nextState = addSampleDataToState({
      settings: { ...defaultSettings, businessName: 'Real Business' },
      jobs: [sampleJobs[0], existingJob],
    });

    expect(nextState.settings.businessName).toBe('Real Business');
    expect(nextState.jobs.map((job) => job.id)).toEqual([
      ...sampleJobs.slice(1).map((job) => job.id),
      sampleJobs[0].id,
      'real-job',
    ]);
  });
});
