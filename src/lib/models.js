export const JOB_STATUS = {
  FORECAST: 'forecast',
  CLOSED: 'closed',
};

export const defaultSettings = {
  businessName: '',
  laborCostPerHour: 40,
  billableLaborRate: 85,
  overheadPercent: 10,
  targetMarginPercent: 30,
  materialsMarkupPercent: 20,
};

export const defaultForecast = {
  jobName: '',
  customerName: '',
  category: '',
  laborHours: 0,
  laborCostPerHour: defaultSettings.laborCostPerHour,
  billableLaborRate: defaultSettings.billableLaborRate,
  materialsCost: 0,
  materialsMarkupPercent: defaultSettings.materialsMarkupPercent,
  otherCosts: 0,
  overheadPercent: defaultSettings.overheadPercent,
  targetMarginPercent: defaultSettings.targetMarginPercent,
  quotedPrice: 0,
};

export const defaultActuals = {
  laborHours: 0,
  revenue: 0,
  materialsCost: 0,
  otherCosts: 0,
  notes: '',
};

const numberOrDefault = (value, fallback = 0) => {
  if (value === null || value === '') {
    return fallback;
  }

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
};

const stringOrDefault = (value, fallback = '') =>
  typeof value === 'string' ? value : fallback;

const objectOrEmpty = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};

export function normalizeSettings(value) {
  const settings = objectOrEmpty(value);

  return {
    businessName: stringOrDefault(settings.businessName, defaultSettings.businessName),
    laborCostPerHour: numberOrDefault(
      settings.laborCostPerHour,
      defaultSettings.laborCostPerHour,
    ),
    billableLaborRate: numberOrDefault(
      settings.billableLaborRate,
      defaultSettings.billableLaborRate,
    ),
    overheadPercent: numberOrDefault(settings.overheadPercent, defaultSettings.overheadPercent),
    targetMarginPercent: numberOrDefault(
      settings.targetMarginPercent,
      defaultSettings.targetMarginPercent,
    ),
    materialsMarkupPercent: numberOrDefault(
      settings.materialsMarkupPercent,
      defaultSettings.materialsMarkupPercent,
    ),
  };
}

export function createForecastFromSettings(settings = defaultSettings) {
  const normalizedSettings = normalizeSettings(settings);

  return {
    ...defaultForecast,
    laborCostPerHour: normalizedSettings.laborCostPerHour,
    billableLaborRate: normalizedSettings.billableLaborRate,
    materialsMarkupPercent: normalizedSettings.materialsMarkupPercent,
    overheadPercent: normalizedSettings.overheadPercent,
    targetMarginPercent: normalizedSettings.targetMarginPercent,
  };
}

export function normalizeForecast(value, settings = defaultSettings) {
  const forecast = objectOrEmpty(value);
  const defaults = createForecastFromSettings(settings);

  return {
    jobName: stringOrDefault(forecast.jobName, defaults.jobName),
    customerName: stringOrDefault(forecast.customerName, defaults.customerName),
    category: stringOrDefault(forecast.category, defaults.category),
    laborHours: numberOrDefault(forecast.laborHours, defaults.laborHours),
    laborCostPerHour: numberOrDefault(forecast.laborCostPerHour, defaults.laborCostPerHour),
    billableLaborRate: numberOrDefault(forecast.billableLaborRate, defaults.billableLaborRate),
    materialsCost: numberOrDefault(forecast.materialsCost, defaults.materialsCost),
    materialsMarkupPercent: numberOrDefault(
      forecast.materialsMarkupPercent,
      defaults.materialsMarkupPercent,
    ),
    otherCosts: numberOrDefault(forecast.otherCosts, defaults.otherCosts),
    overheadPercent: numberOrDefault(forecast.overheadPercent, defaults.overheadPercent),
    targetMarginPercent: numberOrDefault(
      forecast.targetMarginPercent,
      defaults.targetMarginPercent,
    ),
    quotedPrice: numberOrDefault(forecast.quotedPrice, defaults.quotedPrice),
  };
}

export function normalizeActuals(value) {
  if (value === null) {
    return null;
  }

  const actuals = objectOrEmpty(value);

  return {
    laborHours: numberOrDefault(actuals.laborHours, defaultActuals.laborHours),
    revenue: numberOrDefault(actuals.revenue, defaultActuals.revenue),
    materialsCost: numberOrDefault(actuals.materialsCost, defaultActuals.materialsCost),
    otherCosts: numberOrDefault(actuals.otherCosts, defaultActuals.otherCosts),
    notes: stringOrDefault(actuals.notes, defaultActuals.notes),
  };
}

export function createJobDraft({
  id = `job-${Date.now()}`,
  createdAt = new Date().toISOString(),
  settings = defaultSettings,
} = {}) {
  return {
    id,
    status: JOB_STATUS.FORECAST,
    createdAt,
    updatedAt: createdAt,
    forecast: createForecastFromSettings(settings),
    actuals: null,
    notes: '',
  };
}

export function normalizeJob(value, settings = defaultSettings) {
  const job = objectOrEmpty(value);
  const status = Object.values(JOB_STATUS).includes(job.status)
    ? job.status
    : JOB_STATUS.FORECAST;
  const createdAt = stringOrDefault(job.createdAt, '');

  return {
    id: stringOrDefault(job.id, ''),
    status,
    createdAt,
    updatedAt: stringOrDefault(job.updatedAt, createdAt),
    forecast: normalizeForecast(job.forecast, settings),
    actuals: status === JOB_STATUS.CLOSED ? normalizeActuals(job.actuals) : null,
    notes: stringOrDefault(job.notes, ''),
  };
}

export function normalizeJobs(value, settings = defaultSettings) {
  return Array.isArray(value) ? value.map((job) => normalizeJob(job, settings)) : [];
}
