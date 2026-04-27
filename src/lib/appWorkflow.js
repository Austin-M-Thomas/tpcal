import { createJobDraft, JOB_STATUS } from './models.js';

const createTimestamp = () => new Date().toISOString();

export function addForecastJob(state, forecast, options = {}) {
  const now = options.now ?? createTimestamp();
  const id = options.id ?? `job-${Date.now()}`;
  const job = {
    ...createJobDraft({
      id,
      createdAt: now,
      settings: state.settings,
    }),
    forecast,
    updatedAt: now,
  };

  return {
    ...state,
    jobs: [job, ...state.jobs],
  };
}

export function closeJobWithActuals(state, jobId, actuals, options = {}) {
  const now = options.now ?? createTimestamp();

  return {
    ...state,
    jobs: state.jobs.map((job) =>
      job.id === jobId
        ? {
            ...job,
            status: JOB_STATUS.CLOSED,
            actuals,
            updatedAt: now,
          }
        : job,
    ),
  };
}
