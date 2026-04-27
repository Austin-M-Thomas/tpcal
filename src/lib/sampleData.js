import { JOB_STATUS, defaultSettings, normalizeJobs, normalizeSettings } from './models.js';

export const sampleSettings = {
  ...defaultSettings,
  businessName: 'Sample Trade Co.',
  laborCostPerHour: 42,
  billableLaborRate: 92,
  overheadPercent: 12,
  targetMarginPercent: 32,
  materialsMarkupPercent: 22,
};

export const sampleJobs = normalizeJobs(
  [
    {
      id: 'sample-water-heater-install',
      status: JOB_STATUS.CLOSED,
      createdAt: '2026-04-21T16:00:00.000Z',
      updatedAt: '2026-04-22T18:30:00.000Z',
      forecast: {
        jobName: 'Water heater install',
        customerName: 'Parker Residence',
        category: 'Plumbing',
        laborHours: 4.5,
        laborCostPerHour: 42,
        billableLaborRate: 92,
        materialsCost: 720,
        materialsMarkupPercent: 22,
        otherCosts: 45,
        overheadPercent: 12,
        targetMarginPercent: 32,
        quotedPrice: 1650,
      },
      actuals: {
        laborHours: 5,
        revenue: 1650,
        materialsCost: 760,
        otherCosts: 55,
        notes: 'Good job overall. Material run added one trip.',
      },
    },
    {
      id: 'sample-panel-repair',
      status: JOB_STATUS.CLOSED,
      createdAt: '2026-04-18T15:00:00.000Z',
      updatedAt: '2026-04-19T20:45:00.000Z',
      forecast: {
        jobName: 'Panel repair',
        customerName: 'Riverside Market',
        category: 'Electrical',
        laborHours: 6,
        laborCostPerHour: 42,
        billableLaborRate: 92,
        materialsCost: 410,
        materialsMarkupPercent: 22,
        otherCosts: 80,
        overheadPercent: 12,
        targetMarginPercent: 32,
        quotedPrice: 1450,
      },
      actuals: {
        laborHours: 9,
        revenue: 1450,
        materialsCost: 520,
        otherCosts: 140,
        notes: 'Labor ran long after hidden wiring issue.',
      },
    },
    {
      id: 'sample-door-trim-forecast',
      status: JOB_STATUS.FORECAST,
      createdAt: '2026-04-24T17:30:00.000Z',
      updatedAt: '2026-04-24T17:30:00.000Z',
      forecast: {
        jobName: 'Interior door trim',
        customerName: 'Lopez Remodel',
        category: 'Carpentry',
        laborHours: 7,
        laborCostPerHour: 42,
        billableLaborRate: 92,
        materialsCost: 260,
        materialsMarkupPercent: 22,
        otherCosts: 35,
        overheadPercent: 12,
        targetMarginPercent: 32,
        quotedPrice: 1280,
      },
      actuals: null,
    },
    {
      id: 'sample-drywall-patch',
      status: JOB_STATUS.CLOSED,
      createdAt: '2026-04-13T14:15:00.000Z',
      updatedAt: '2026-04-14T21:10:00.000Z',
      forecast: {
        jobName: 'Drywall patch and paint',
        customerName: 'Northside Office',
        category: 'Repair',
        laborHours: 5,
        laborCostPerHour: 42,
        billableLaborRate: 92,
        materialsCost: 120,
        materialsMarkupPercent: 22,
        otherCosts: 30,
        overheadPercent: 12,
        targetMarginPercent: 32,
        quotedPrice: 780,
      },
      actuals: {
        laborHours: 4.25,
        revenue: 820,
        materialsCost: 115,
        otherCosts: 25,
        notes: 'Finished under hours after prep went cleanly.',
      },
    },
    {
      id: 'sample-gutter-cleanout',
      status: JOB_STATUS.FORECAST,
      createdAt: '2026-04-25T18:45:00.000Z',
      updatedAt: '2026-04-25T18:45:00.000Z',
      forecast: {
        jobName: 'Gutter cleanout',
        customerName: 'Chen Duplex',
        category: 'Maintenance',
        laborHours: 3,
        laborCostPerHour: 42,
        billableLaborRate: 92,
        materialsCost: 35,
        materialsMarkupPercent: 22,
        otherCosts: 20,
        overheadPercent: 12,
        targetMarginPercent: 32,
        quotedPrice: 325,
      },
      actuals: null,
    },
  ],
  sampleSettings,
);

const hasDefaultSettings = (settings) =>
  JSON.stringify(normalizeSettings(settings)) === JSON.stringify(defaultSettings);

export function addSampleDataToState(state = {}) {
  const currentJobs = normalizeJobs(state.jobs, state.settings);
  const existingIds = new Set(currentJobs.map((job) => job.id));
  const missingSampleJobs = sampleJobs.filter((job) => !existingIds.has(job.id));
  const settings =
    currentJobs.length === 0 && hasDefaultSettings(state.settings)
      ? sampleSettings
      : normalizeSettings(state.settings);

  return {
    version: 1,
    settings,
    jobs: [...missingSampleJobs, ...currentJobs],
  };
}
