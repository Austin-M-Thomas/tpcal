import { describe, expect, it } from 'vitest';
import {
  getDashboardAttentionJobs,
  getJobWorkspaceMetrics,
  jobMatchesWorkspaceFilter,
  sortJobsForWorkspace,
} from './jobWorkspace.js';
import { JOB_STATUS } from './models.js';

const baseForecast = {
  jobName: '',
  customerName: '',
  category: '',
  laborHours: 4,
  laborCostPerHour: 50,
  billableLaborRate: 100,
  materialsCost: 100,
  materialsMarkupPercent: 20,
  otherCosts: 50,
  overheadPercent: 10,
  targetMarginPercent: 25,
  quotedPrice: 600,
};

const createJob = (overrides = {}) => ({
  id: overrides.id ?? 'job-1',
  status: overrides.status ?? JOB_STATUS.FORECAST,
  createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
  forecast: {
    ...baseForecast,
    jobName: overrides.jobName ?? 'Base job',
    quotedPrice: overrides.quotedPrice ?? baseForecast.quotedPrice,
  },
  actuals: overrides.actuals ?? null,
});

describe('getJobWorkspaceMetrics', () => {
  it('uses actual results for closed jobs', () => {
    const metrics = getJobWorkspaceMetrics(
      createJob({
        status: JOB_STATUS.CLOSED,
        actuals: {
          laborHours: 5,
          revenue: 700,
          materialsCost: 120,
          otherCosts: 60,
        },
      }),
    );

    expect(metrics.revenue).toBe(700);
    expect(metrics.profit).toBe(200);
    expect(metrics.marginPercent).toBeCloseTo(28.57, 2);
    expect(metrics.isBelowTarget).toBe(false);
    expect(metrics.isLosingMoney).toBe(false);
  });

  it('uses forecast estimates for open jobs', () => {
    const metrics = getJobWorkspaceMetrics(createJob({ quotedPrice: 500 }));

    expect(metrics.revenue).toBe(500);
    expect(metrics.profit).toBe(100);
    expect(metrics.marginPercent).toBe(20);
    expect(metrics.isBelowTarget).toBe(true);
  });
});

describe('sortJobsForWorkspace', () => {
  const jobs = [
    createJob({
      id: 'job-b',
      createdAt: '2026-01-02T00:00:00.000Z',
      jobName: 'Beta install',
      quotedPrice: 500,
    }),
    createJob({
      id: 'job-a',
      createdAt: '2026-01-03T00:00:00.000Z',
      jobName: 'alpha repair',
      quotedPrice: 900,
    }),
    createJob({
      id: 'job-c',
      createdAt: '2026-01-01T00:00:00.000Z',
      jobName: 'Cabinet trim',
      status: JOB_STATUS.CLOSED,
      actuals: {
        laborHours: 4,
        revenue: 700,
        materialsCost: 100,
        otherCosts: 50,
      },
    }),
  ];

  it('sorts newest first by default', () => {
    expect(sortJobsForWorkspace(jobs).map((job) => job.id)).toEqual([
      'job-a',
      'job-b',
      'job-c',
    ]);
  });

  it('sorts by revenue, profit, margin, and job name', () => {
    expect(sortJobsForWorkspace(jobs, 'revenue').map((job) => job.id)).toEqual([
      'job-a',
      'job-c',
      'job-b',
    ]);
    expect(sortJobsForWorkspace(jobs, 'profit').map((job) => job.id)).toEqual([
      'job-a',
      'job-c',
      'job-b',
    ]);
    expect(sortJobsForWorkspace(jobs, 'margin').map((job) => job.id)).toEqual([
      'job-a',
      'job-c',
      'job-b',
    ]);
    expect(sortJobsForWorkspace(jobs, 'jobName').map((job) => job.id)).toEqual([
      'job-a',
      'job-b',
      'job-c',
    ]);
  });
});

describe('jobMatchesWorkspaceFilter', () => {
  it('matches status and performance filters', () => {
    const forecastJob = createJob({ status: JOB_STATUS.FORECAST, quotedPrice: 500 });
    const losingJob = createJob({
      status: JOB_STATUS.CLOSED,
      actuals: {
        laborHours: 8,
        revenue: 300,
        materialsCost: 200,
        otherCosts: 50,
      },
    });

    expect(jobMatchesWorkspaceFilter(forecastJob, JOB_STATUS.FORECAST)).toBe(true);
    expect(jobMatchesWorkspaceFilter(forecastJob, 'belowTarget')).toBe(true);
    expect(jobMatchesWorkspaceFilter(losingJob, JOB_STATUS.CLOSED)).toBe(true);
    expect(jobMatchesWorkspaceFilter(losingJob, 'losingMoney')).toBe(true);
  });
});

describe('getDashboardAttentionJobs', () => {
  it('groups losing jobs, below-target jobs, and actual profit misses by severity', () => {
    const losingJob = createJob({
      id: 'losing',
      jobName: 'Losing job',
      status: JOB_STATUS.CLOSED,
      actuals: {
        laborHours: 10,
        revenue: 400,
        materialsCost: 300,
        otherCosts: 150,
      },
    });
    const belowTargetJob = createJob({
      id: 'below-target',
      jobName: 'Below target job',
      quotedPrice: 500,
    });
    const forecastMissJob = createJob({
      id: 'miss',
      jobName: 'Forecast miss',
      quotedPrice: 900,
      status: JOB_STATUS.CLOSED,
      actuals: {
        laborHours: 5,
        revenue: 760,
        materialsCost: 200,
        otherCosts: 75,
      },
    });
    const onTargetJob = createJob({
      id: 'on-target',
      jobName: 'On target job',
      quotedPrice: 900,
    });

    const attentionJobs = getDashboardAttentionJobs([
      onTargetJob,
      forecastMissJob,
      belowTargetJob,
      losingJob,
    ]);

    expect(attentionJobs.losingJobs.map(({ job }) => job.id)).toEqual(['losing']);
    expect(attentionJobs.belowTargetJobs.map(({ job }) => job.id)).toEqual([
      'below-target',
      'miss',
    ]);
    expect(attentionJobs.forecastMisses.map(({ job }) => job.id)).toEqual(['losing', 'miss']);
    expect(attentionJobs.forecastMisses[0].variance.profitVariance).toBeLessThan(
      attentionJobs.forecastMisses[1].variance.profitVariance,
    );
  });

  it('limits each dashboard attention section', () => {
    const jobs = [
      createJob({ id: 'first', quotedPrice: 500 }),
      createJob({ id: 'second', quotedPrice: 505 }),
      createJob({ id: 'third', quotedPrice: 510 }),
    ];

    expect(getDashboardAttentionJobs(jobs, 2).belowTargetJobs).toHaveLength(2);
  });
});
