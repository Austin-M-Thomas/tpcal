import {
  calculateActualVariance,
  calculateJobProfit,
  estimateForecastProfit,
} from './calculations.js';
import { JOB_STATUS } from './models.js';

const jobNameCollator = new Intl.Collator('en-US', {
  numeric: true,
  sensitivity: 'base',
});

const getTimestamp = (value) => {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

export const jobSortOptions = [
  { value: 'newest', label: 'Newest' },
  { value: 'revenue', label: 'Highest revenue' },
  { value: 'profit', label: 'Highest profit' },
  { value: 'margin', label: 'Highest margin' },
  { value: 'jobName', label: 'Job name A-Z' },
];

export function getJobWorkspaceMetrics(job) {
  const forecastTotals = estimateForecastProfit(job.forecast);
  const actualTotals = job.actuals
    ? calculateJobProfit({
        ...job.forecast,
        laborHours: job.actuals.laborHours,
        materialsCost: job.actuals.materialsCost,
        otherCosts: job.actuals.otherCosts,
        revenue: job.actuals.revenue,
      })
    : null;
  const revenue = actualTotals ? job.actuals.revenue : forecastTotals.estimatedRevenue;
  const profit = actualTotals ? actualTotals.profit : forecastTotals.profit;
  const marginPercent = actualTotals ? actualTotals.marginPercent : forecastTotals.marginPercent;
  const isLosingMoney = profit < 0;
  const isBelowTarget = revenue > 0 && marginPercent < job.forecast.targetMarginPercent;

  return {
    forecastTotals,
    actualTotals,
    isBelowTarget,
    isLosingMoney,
    marginPercent,
    profit,
    revenue,
  };
}

export function sortJobsForWorkspace(jobs = [], sortBy = 'newest') {
  if (!Array.isArray(jobs)) {
    return [];
  }

  return [...jobs].sort((firstJob, secondJob) => {
    const firstMetrics = getJobWorkspaceMetrics(firstJob);
    const secondMetrics = getJobWorkspaceMetrics(secondJob);
    const newestFallback = getTimestamp(secondJob.createdAt) - getTimestamp(firstJob.createdAt);

    if (sortBy === 'revenue') {
      return secondMetrics.revenue - firstMetrics.revenue || newestFallback;
    }

    if (sortBy === 'profit') {
      return secondMetrics.profit - firstMetrics.profit || newestFallback;
    }

    if (sortBy === 'margin') {
      return secondMetrics.marginPercent - firstMetrics.marginPercent || newestFallback;
    }

    if (sortBy === 'jobName') {
      const firstName = firstJob.forecast.jobName || 'Untitled job';
      const secondName = secondJob.forecast.jobName || 'Untitled job';

      return jobNameCollator.compare(firstName, secondName) || newestFallback;
    }

    return newestFallback;
  });
}

export function jobMatchesWorkspaceFilter(job, activeFilter) {
  const metrics = getJobWorkspaceMetrics(job);

  if (activeFilter === JOB_STATUS.FORECAST || activeFilter === JOB_STATUS.CLOSED) {
    return job.status === activeFilter;
  }

  if (activeFilter === 'belowTarget') {
    return metrics.isBelowTarget;
  }

  if (activeFilter === 'losingMoney') {
    return metrics.isLosingMoney;
  }

  return true;
}

export function getDashboardAttentionJobs(jobs = [], limit = 3) {
  if (!Array.isArray(jobs)) {
    return {
      losingJobs: [],
      belowTargetJobs: [],
      forecastMisses: [],
    };
  }

  const jobsWithMetrics = jobs.map((job) => ({
    job,
    metrics: getJobWorkspaceMetrics(job),
  }));

  const losingJobs = jobsWithMetrics
    .filter(({ metrics }) => metrics.isLosingMoney)
    .sort((first, second) => first.metrics.profit - second.metrics.profit)
    .slice(0, limit);

  const belowTargetJobs = jobsWithMetrics
    .filter(({ metrics }) => metrics.isBelowTarget && !metrics.isLosingMoney)
    .sort(
      (first, second) =>
        first.metrics.marginPercent - second.metrics.marginPercent ||
        first.metrics.profit - second.metrics.profit,
    )
    .slice(0, limit);

  const forecastMisses = jobsWithMetrics
    .filter(({ job, metrics }) => job.actuals && metrics.actualTotals)
    .map(({ job, metrics }) => {
      const variance = calculateActualVariance(
        {
          laborHours: job.forecast.laborHours,
          profit: metrics.forecastTotals.profit,
          revenue: metrics.forecastTotals.estimatedRevenue,
        },
        {
          laborHours: job.actuals.laborHours,
          profit: metrics.actualTotals.profit,
          revenue: job.actuals.revenue,
        },
      );

      return { job, metrics, variance };
    })
    .filter(({ variance }) => variance.profitVariance < 0)
    .sort((first, second) => first.variance.profitVariance - second.variance.profitVariance)
    .slice(0, limit);

  return {
    losingJobs,
    belowTargetJobs,
    forecastMisses,
  };
}
