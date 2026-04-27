import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateActualVariance,
  calculateJobProfit,
  estimateForecastProfit,
  getJobProblemWarnings,
  summarizeJobs,
} from './lib/calculations.js';
import {
  createForecastFromSettings,
  defaultActuals,
  defaultSettings,
  JOB_STATUS,
  normalizeActuals,
  normalizeForecast,
  normalizeSettings,
} from './lib/models.js';
import {
  createExportJson,
  loadAppState,
  parseImportJson,
  saveAppState,
} from './lib/storage.js';
import {
  getDashboardAttentionJobs,
  getJobWorkspaceMetrics,
  jobMatchesWorkspaceFilter,
  jobSortOptions,
  sortJobsForWorkspace,
} from './lib/jobWorkspace.js';
import { addSampleDataToState } from './lib/sampleData.js';
import { addForecastJob, closeJobWithActuals } from './lib/appWorkflow.js';
import { DataPanel } from './components/DataPanel.jsx';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const percent = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
});

const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

const navItems = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'job-detail', label: 'Detail' },
  { id: 'data', label: 'Data' },
  { id: 'forecast', label: 'Forecast' },
  { id: 'setup', label: 'Setup' },
];

function formatShortDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'No date' : shortDate.format(date);
}

const settingFields = [
  {
    name: 'businessName',
    label: 'Business name',
    type: 'text',
    inputMode: 'text',
    suffix: '',
  },
  {
    name: 'laborCostPerHour',
    label: 'Labor cost per hour',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
    helper: 'What labor costs the business, before markup or profit.',
  },
  {
    name: 'billableLaborRate',
    label: 'Billable labor rate',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
    helper: 'The hourly rate customers see in a rate-card price.',
  },
  {
    name: 'overheadPercent',
    label: 'Overhead',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
    helper: 'Percent of revenue reserved for shop, admin, insurance, and other overhead.',
  },
  {
    name: 'targetMarginPercent',
    label: 'Target margin',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
    helper: 'Net margin goal after direct cost and overhead.',
  },
  {
    name: 'materialsMarkupPercent',
    label: 'Materials markup',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
    helper: 'Markup used for the rate-card materials price.',
  },
];

const numericSettingNames = settingFields
  .filter((field) => field.type === 'number')
  .map((field) => field.name);

const settingGroups = [
  {
    title: 'Business',
    fields: ['businessName'],
  },
  {
    title: 'Labor',
    fields: ['laborCostPerHour', 'billableLaborRate'],
  },
  {
    title: 'Margins',
    fields: ['overheadPercent', 'targetMarginPercent', 'materialsMarkupPercent'],
  },
];

const forecastFields = [
  {
    name: 'jobName',
    label: 'Job',
    type: 'text',
    inputMode: 'text',
    full: true,
    helper: 'Use a short name you can recognize later, like Water heater install.',
  },
  {
    name: 'customerName',
    label: 'Customer',
    type: 'text',
    inputMode: 'text',
  },
  {
    name: 'category',
    label: 'Category',
    type: 'text',
    inputMode: 'text',
  },
  {
    name: 'laborHours',
    label: 'Estimated labor hours',
    type: 'number',
    inputMode: 'decimal',
    helper: 'Include travel or setup time if you normally need to recover it.',
  },
  {
    name: 'laborCostPerHour',
    label: 'Labor cost per hour',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'billableLaborRate',
    label: 'Billable labor rate',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'materialsCost',
    label: 'Materials cost',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'materialsMarkupPercent',
    label: 'Materials markup',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
  },
  {
    name: 'otherCosts',
    label: 'Other costs',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'overheadPercent',
    label: 'Overhead',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
  },
  {
    name: 'targetMarginPercent',
    label: 'Target margin',
    type: 'number',
    inputMode: 'decimal',
    suffix: '%',
  },
  {
    name: 'quotedPrice',
    label: 'Quoted price',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
    full: true,
    helper: 'Leave at 0 to price from the recommendation, or enter the real quote to see the gap.',
  },
];

const numericForecastNames = forecastFields
  .filter((field) => field.type === 'number')
  .map((field) => field.name);

const forecastGroups = [
  {
    title: 'Job',
    fields: ['jobName', 'customerName', 'category'],
  },
  {
    title: 'Labor',
    fields: ['laborHours', 'laborCostPerHour', 'billableLaborRate'],
  },
  {
    title: 'Costs',
    fields: ['materialsCost', 'materialsMarkupPercent', 'otherCosts'],
  },
  {
    title: 'Price',
    fields: ['overheadPercent', 'targetMarginPercent', 'quotedPrice'],
  },
];

const actualFields = [
  {
    name: 'laborHours',
    label: 'Actual labor hours',
    type: 'number',
    inputMode: 'decimal',
  },
  {
    name: 'revenue',
    label: 'Actual revenue',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
    helper: 'Final amount collected or expected to collect for the job.',
  },
  {
    name: 'materialsCost',
    label: 'Actual materials cost',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'otherCosts',
    label: 'Actual other costs',
    type: 'number',
    inputMode: 'decimal',
    prefix: '$',
  },
  {
    name: 'notes',
    label: 'Closeout notes',
    type: 'textarea',
    full: true,
    helper: 'Optional: record what caused any margin miss.',
  },
];

const numericActualNames = actualFields
  .filter((field) => field.type === 'number')
  .map((field) => field.name);

const actualGroups = [
  {
    title: 'Actuals',
    fields: ['laborHours', 'revenue'],
  },
  {
    title: 'Costs',
    fields: ['materialsCost', 'otherCosts'],
  },
  {
    title: 'Notes',
    fields: ['notes'],
  },
];

function getFieldsByName(fields, fieldNames) {
  return fieldNames.map((fieldName) => fields.find((field) => field.name === fieldName));
}

function getFieldLabel(fields, fieldName) {
  return fields.find((field) => field.name === fieldName)?.label ?? fieldName;
}

function parseSettingsForm(formSettings) {
  return normalizeSettings(
    Object.fromEntries(
      Object.entries(formSettings).map(([key, value]) => [
        key,
        numericSettingNames.includes(key) ? Number(value) : value.trim(),
      ]),
    ),
  );
}

function parseForecastForm(formForecast, settings) {
  return normalizeForecast(
    Object.fromEntries(
      Object.entries(formForecast).map(([key, value]) => [
        key,
        numericForecastNames.includes(key) ? Number(value) : value.trim(),
      ]),
    ),
    settings,
  );
}

function parseActualsForm(formActuals) {
  return normalizeActuals(
    Object.fromEntries(
      Object.entries(formActuals).map(([key, value]) => [
        key,
        numericActualNames.includes(key) ? Number(value) : value.trim(),
      ]),
    ),
  );
}

function validateSettings(settings) {
  const errors = {};

  numericSettingNames.forEach((name) => {
    if (!Number.isFinite(Number(settings[name])) || Number(settings[name]) < 0) {
      errors[name] = `${getFieldLabel(settingFields, name)} must be zero or higher.`;
    }
  });

  if (Number(settings.targetMarginPercent) >= 100) {
    errors.targetMarginPercent = 'Target margin must be less than 100%.';
  }

  if (Number(settings.overheadPercent) + Number(settings.targetMarginPercent) >= 100) {
    errors.targetMarginPercent = 'Target margin plus overhead must be less than 100%.';
  }

  return errors;
}

function validateActuals(actuals) {
  const errors = {};

  numericActualNames.forEach((name) => {
    if (!Number.isFinite(Number(actuals[name])) || Number(actuals[name]) < 0) {
      errors[name] = `${getFieldLabel(actualFields, name)} must be zero or higher.`;
    }
  });

  return errors;
}

function createActualsFromJob(job) {
  if (!job) {
    return defaultActuals;
  }

  if (job.actuals) {
    return job.actuals;
  }

  const forecastTotals = estimateForecastProfit(job.forecast);

  return {
    laborHours: job.forecast.laborHours,
    revenue: forecastTotals.estimatedRevenue,
    materialsCost: job.forecast.materialsCost,
    otherCosts: job.forecast.otherCosts,
    notes: job.notes,
  };
}

function validateForecast(forecast) {
  const errors = {};

  if (!forecast.jobName.trim()) {
    errors.jobName = 'Job name is required.';
  }

  numericForecastNames.forEach((name) => {
    if (!Number.isFinite(Number(forecast[name])) || Number(forecast[name]) < 0) {
      errors[name] = `${getFieldLabel(forecastFields, name)} must be zero or higher.`;
    }
  });

  if (Number(forecast.targetMarginPercent) >= 100) {
    errors.targetMarginPercent = 'Target margin must be less than 100%.';
  }

  if (Number(forecast.overheadPercent) + Number(forecast.targetMarginPercent) >= 100) {
    errors.targetMarginPercent = 'Target margin plus overhead must be less than 100%.';
  }

  return errors;
}

function Metric({ label, value, tone = 'neutral' }) {
  return (
    <div className={`metric metric-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ResultLine({ label, tone = '', value }) {
  return (
    <div className={tone ? `result-${tone}` : ''}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ErrorSummary({ errors, title = 'Fix these fields before saving.' }) {
  const messages = Object.entries(errors);

  if (messages.length === 0) {
    return null;
  }

  return (
    <div className="error-summary" role="alert">
      <strong>{title}</strong>
      <ul>
        {messages.map(([fieldName, message]) => (
          <li key={fieldName}>{message}</li>
        ))}
      </ul>
    </div>
  );
}

function getProblemWarningCopy(warning) {
  if (warning.id === 'quote-too-low') {
    return {
      title: 'Quote is too low',
      body: `The quote is ${currency.format(warning.amount)} under the recommended price before work starts.`,
    };
  }

  if (warning.id === 'margin-below-target') {
    return {
      title: 'Margin is below target',
      body: `${warning.label} margin is ${percent.format(warning.points)} percentage points under target.`,
    };
  }

  if (warning.id === 'labor-overrun') {
    return {
      title: 'Labor ran over',
      body: `Actual labor is ${percent.format(warning.hours)} hours over the forecast, which pulls profit down.`,
    };
  }

  if (warning.id === 'materials-overrun') {
    return {
      title: 'Materials ran over',
      body: `Actual materials are ${currency.format(warning.amount)} over the forecast, which pulls profit down.`,
    };
  }

  return {
    title: 'Review this job',
    body: 'This job has a pricing or cost issue.',
  };
}

function ProblemWarnings({ warnings }) {
  if (warnings.length === 0) {
    return null;
  }

  return (
    <section className="problem-warnings" aria-label="Pricing and cost warnings">
      {warnings.map((warning) => {
        const copy = getProblemWarningCopy(warning);

        return (
          <article
            className={
              warning.tone === 'danger'
                ? 'problem-warning problem-warning-danger'
                : 'problem-warning'
            }
            key={warning.id}
          >
            <strong>{copy.title}</strong>
            <span>{copy.body}</span>
          </article>
        );
      })}
    </section>
  );
}

function EmptyState({ actionHref, actionLabel, body, onAction, steps = [], title }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <p>{body}</p>
      {steps.length > 0 ? (
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
      {actionHref ? (
        <a className="empty-state-action" href={actionHref}>
          {actionLabel}
        </a>
      ) : null}
      {onAction ? (
        <button className="empty-state-action empty-state-button" onClick={onAction} type="button">
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

function AttentionItem({ job, meta, onSelectJob, tone, value }) {
  const itemClass = tone === 'danger' ? 'attention-item attention-item-danger' : 'attention-item';

  return (
    <article className={itemClass}>
      <div>
        <strong>{job.forecast.jobName || 'Untitled job'}</strong>
        <span>
          {[job.forecast.customerName, job.forecast.category].filter(Boolean).join(' · ') ||
            'No customer or category'}
        </span>
        <span>{meta}</span>
      </div>
      <div className="attention-item-action">
        <b>{value}</b>
        <button className="compact-button" onClick={() => onSelectJob(job.id)} type="button">
          View
        </button>
      </div>
    </article>
  );
}

function AttentionList({ emptyText, items, renderItem, title }) {
  return (
    <div className="attention-list">
      <h3>{title}</h3>
      {items.length > 0 ? (
        <div className="attention-items">{items.map(renderItem)}</div>
      ) : (
        <p>{emptyText}</p>
      )}
    </div>
  );
}

function DashboardAttention({ attentionJobs, onSelectJob }) {
  const hasAttention =
    attentionJobs.losingJobs.length > 0 ||
    attentionJobs.belowTargetJobs.length > 0 ||
    attentionJobs.forecastMisses.length > 0;
  const [isExpanded, setIsExpanded] = useState(() => {
    if (typeof window === 'undefined') {
      return true;
    }

    return window.matchMedia('(min-width: 760px)').matches;
  });
  const attentionCount = new Set(
    [
      ...attentionJobs.losingJobs,
      ...attentionJobs.belowTargetJobs,
      ...attentionJobs.forecastMisses,
    ].map(({ job }) => job.id),
  ).size;
  const attentionLabel = hasAttention ? `${attentionCount} to review` : 'Clear';

  return (
    <section className="panel attention-panel" aria-label="Dashboard attention">
      <div className="panel-heading attention-heading">
        <div>
          <h2>Needs attention</h2>
          <p>Jobs most likely to hurt margin or miss the forecast.</p>
        </div>
        <div className="attention-heading-actions">
          <span>{attentionLabel}</span>
          <button
            aria-controls="attention-content"
            aria-expanded={isExpanded}
            className="secondary-button attention-toggle"
            onClick={() => setIsExpanded((current) => !current)}
            type="button"
          >
            {isExpanded ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      {isExpanded ? (
        <div className="attention-grid" id="attention-content">
          <AttentionList
            emptyText="No saved jobs are losing money."
            items={attentionJobs.losingJobs}
            title="Losing jobs"
            renderItem={({ job, metrics }) => (
              <AttentionItem
                job={job}
                key={job.id}
                meta={`${currency.format(metrics.revenue)} revenue`}
                onSelectJob={onSelectJob}
                tone="danger"
                value={`${currency.format(metrics.profit)} profit`}
              />
            )}
          />
          <AttentionList
            emptyText="No saved jobs are below target margin."
            items={attentionJobs.belowTargetJobs}
            title="Below target"
            renderItem={({ job, metrics }) => (
              <AttentionItem
                job={job}
                key={job.id}
                meta={`${currency.format(metrics.profit)} profit`}
                onSelectJob={onSelectJob}
                tone="warning"
                value={`${percent.format(metrics.marginPercent)}% margin`}
              />
            )}
          />
          <AttentionList
            emptyText="No closed jobs missed forecast profit."
            items={attentionJobs.forecastMisses}
            title="Forecast misses"
            renderItem={({ job, variance }) => (
              <AttentionItem
                job={job}
                key={job.id}
                meta={`${currency.format(variance.revenueVariance)} revenue variance`}
                onSelectJob={onSelectJob}
                tone="warning"
                value={`${currency.format(Math.abs(variance.profitVariance))} short`}
              />
            )}
          />
        </div>
      ) : (
        <p className="attention-collapsed-note">
          {hasAttention
            ? 'Open this when you want to review the jobs most likely to need follow-up.'
            : 'No saved jobs currently need attention.'}
        </p>
      )}
    </section>
  );
}

const jobFilterOptions = [
  { value: 'all', label: 'All' },
  { value: JOB_STATUS.FORECAST, label: 'Forecast' },
  { value: JOB_STATUS.CLOSED, label: 'Closed' },
  { value: 'belowTarget', label: 'Below target' },
  { value: 'losingMoney', label: 'Losing money' },
];

function JobList({ jobs, onSelectJob, selectedJobId }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSort, setActiveSort] = useState('newest');

  if (jobs.length === 0) {
    return (
      <section className="panel jobs-panel" id="jobs" aria-label="All jobs">
        <div className="panel-heading">
          <div>
            <h2>All jobs</h2>
            <p>Saved forecasts and actuals will appear here.</p>
          </div>
        </div>
        <EmptyState
          actionHref="#forecast"
          actionLabel="Create forecast"
          body="Save a forecast first, then close it with actuals after the job is done."
          steps={[
            'Enter a job name, estimated hours, materials, other costs, and quoted price.',
            'Check the recommended price and quote gap before saving.',
            'Use Load sample jobs in Local data if you want examples first.',
          ]}
          title="No saved jobs yet"
        />
      </section>
    );
  }

  const sortedJobs = sortJobsForWorkspace(jobs, activeSort);
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const searchedJobs = normalizedSearchQuery
    ? sortedJobs.filter((job) =>
        [job.forecast.jobName, job.forecast.customerName, job.forecast.category]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(normalizedSearchQuery)),
      )
    : sortedJobs;
  const visibleJobs = searchedJobs.filter((job) => jobMatchesWorkspaceFilter(job, activeFilter));
  const activeFilterLabel =
    jobFilterOptions.find((option) => option.value === activeFilter)?.label ?? 'All';

  return (
    <section className="panel jobs-panel" id="jobs" aria-label="All jobs">
      <div className="panel-heading">
        <div>
          <h2>All jobs</h2>
          <p>Scan margin, profit, and quote health across every saved job.</p>
        </div>
        <span>
          {visibleJobs.length} shown · {jobs.length} total
        </span>
      </div>

      <div className="job-controls">
        <label className="job-search" htmlFor="job-search">
          <span>Search jobs</span>
          <input
            id="job-search"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Job, customer, or category"
            type="search"
            value={searchQuery}
          />
        </label>
        <label className="job-sort" htmlFor="job-sort">
          <span>Sort by</span>
          <select
            id="job-sort"
            onChange={(event) => setActiveSort(event.target.value)}
            value={activeSort}
          >
            {jobSortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="job-filter-group" aria-label="Filter jobs">
        {jobFilterOptions.map((option) => (
          <button
            aria-pressed={activeFilter === option.value}
            className={
              activeFilter === option.value ? 'filter-button filter-button-active' : 'filter-button'
            }
            key={option.value}
            onClick={() => setActiveFilter(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>

      {visibleJobs.length === 0 ? (
        <EmptyState
          body={`No ${activeFilterLabel.toLowerCase()} jobs match the current search and filter. Clear the search or switch back to All to see every saved job.`}
          title="No matching jobs"
        />
      ) : null}

      <div className="job-list">
        {visibleJobs.map((job) => {
          const { isBelowTarget, isLosingMoney, marginPercent, profit, revenue } =
            getJobWorkspaceMetrics(job);
          const badgeText = isLosingMoney ? 'Losing money' : isBelowTarget ? 'Below target' : 'On target';
          const badgeClass = isLosingMoney
            ? 'job-badge job-badge-danger'
            : isBelowTarget
              ? 'job-badge job-badge-warning'
              : 'job-badge job-badge-good';
          const isSelected = selectedJobId === job.id;

          return (
            <article className={isSelected ? 'job-row job-row-selected' : 'job-row'} key={job.id}>
              <div className="job-main">
                <strong>{job.forecast.jobName || 'Untitled job'}</strong>
                <span>
                  {[job.forecast.customerName, job.forecast.category].filter(Boolean).join(' · ') ||
                    'No customer or category'}
                </span>
                <span>
                  {formatShortDate(job.createdAt)} ·{' '}
                  {job.status === JOB_STATUS.CLOSED ? 'Closed' : 'Forecast'}
                </span>
              </div>
              <div className="job-numbers">
                <div className="job-profit">
                  <span>Profit</span>
                  <strong className={isLosingMoney ? 'negative-value' : 'positive-value'}>
                    {currency.format(profit)}
                  </strong>
                </div>
                <div className="job-stats">
                  <span>{currency.format(revenue)} revenue</span>
                  <span>{percent.format(marginPercent)}% margin</span>
                </div>
                <div className="job-row-actions">
                  <b className={badgeClass}>{badgeText}</b>
                  <button
                    className="compact-button"
                    onClick={() => onSelectJob(job.id)}
                    type="button"
                  >
                    {isSelected ? 'Viewing' : 'View'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function JobDetail({
  actualErrors,
  actualForm,
  editErrors,
  editForm,
  hasActualErrors,
  hasEditErrors,
  isEditing,
  job,
  onActualChange,
  onCancelEdit,
  onClearSelection,
  onCloseJob,
  onDeleteJob,
  onEditChange,
  onReopenJob,
  onSaveEdit,
  onStartEdit,
  parsedActuals,
}) {
  if (!job) {
    return (
      <section className="panel detail-panel" id="job-detail" aria-label="Job detail">
        <div className="panel-heading">
          <div>
            <h2>Job detail</h2>
            <p>Select a saved job to review the forecast and actual results.</p>
          </div>
        </div>
        <EmptyState
          body="Choose View on a job in the all-jobs workspace to compare forecast, actuals, and variances. Forecast jobs can be closed here after the work is done."
          title="No job selected"
        />
      </section>
    );
  }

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
  const variance = actualTotals
    ? calculateActualVariance(
        {
          laborHours: job.forecast.laborHours,
          profit: forecastTotals.profit,
          revenue: forecastTotals.estimatedRevenue,
        },
        {
          laborHours: job.actuals.laborHours,
          profit: actualTotals.profit,
          revenue: job.actuals.revenue,
        },
      )
    : null;
  const actualPreview = parsedActuals
    ? calculateJobProfit({
        ...job.forecast,
        laborHours: parsedActuals.laborHours,
        materialsCost: parsedActuals.materialsCost,
        otherCosts: parsedActuals.otherCosts,
        revenue: parsedActuals.revenue,
      })
    : null;
  const forecastBelowTarget =
    forecastTotals.estimatedRevenue > 0 &&
    forecastTotals.marginPercent < job.forecast.targetMarginPercent;
  const actualBelowTarget =
    actualTotals &&
    job.actuals.revenue > 0 &&
    actualTotals.marginPercent < job.forecast.targetMarginPercent;
  const detailWarnings = getJobProblemWarnings(job.forecast, job.actuals);

  return (
    <section className="panel detail-panel" id="job-detail" aria-label="Job detail">
      <div className="panel-heading">
        <div>
          <h2>{job.forecast.jobName || 'Untitled job'}</h2>
          <p>
            {[job.forecast.customerName, job.forecast.category].filter(Boolean).join(' · ') ||
              'No customer or category'}
          </p>
        </div>
        <span>{job.status === JOB_STATUS.CLOSED ? 'Closed' : 'Forecast'}</span>
      </div>

      <div className="detail-meta">
        <span>Created {formatShortDate(job.createdAt)}</span>
        <span>Updated {formatShortDate(job.updatedAt)}</span>
        <span>Target {percent.format(job.forecast.targetMarginPercent)}%</span>
      </div>

      <ProblemWarnings warnings={detailWarnings} />

      {isEditing ? (
        <form className="closeout-form" onSubmit={onSaveEdit}>
          <div className="panel-heading">
            <div>
              <h3>Edit forecast</h3>
              <p>Update saved job details, rates, costs, and quote.</p>
            </div>
          </div>

          <div className="form-sections">
            {forecastGroups.map((group) => (
              <FieldGroup
                errors={editErrors}
                fields={getFieldsByName(forecastFields, group.fields)}
                idPrefix="edit"
                key={group.title}
                onChange={onEditChange}
                title={group.title}
                values={editForm}
              />
            ))}
          </div>
          <ErrorSummary errors={editErrors} title="Fix the forecast before saving edits." />

          <div className="action-row">
            <button className="secondary-button" onClick={onCancelEdit} type="button">
              Cancel edit
            </button>
            <button disabled={hasEditErrors} type="submit">
              Save edit
            </button>
          </div>
        </form>
      ) : null}

      <section className="result-panel" aria-label="Forecast summary">
        <ResultLine label="Forecast revenue" value={currency.format(forecastTotals.estimatedRevenue)} />
        <ResultLine label="Recommended price" value={currency.format(forecastTotals.recommendedPrice)} />
        <ResultLine label="Target-margin price" value={currency.format(forecastTotals.targetMarginPrice)} />
        <ResultLine label="Rate-card price" value={currency.format(forecastTotals.rateCardPrice)} />
        <ResultLine
          label="Quote gap"
          tone={forecastTotals.quoteGap < 0 ? 'warning' : 'good'}
          value={currency.format(forecastTotals.quoteGap)}
        />
        <ResultLine label="Forecast cost" value={currency.format(forecastTotals.totalCost)} />
        <ResultLine
          label="Forecast profit"
          tone={forecastTotals.profit < 0 ? 'danger' : 'good'}
          value={currency.format(forecastTotals.profit)}
        />
        <ResultLine
          label="Forecast margin"
          tone={forecastBelowTarget ? 'warning' : 'good'}
          value={`${percent.format(forecastTotals.marginPercent)}%`}
        />
        <ResultLine label="Forecast hourly recovery" value={currency.format(forecastTotals.hourlyRecovery)} />
      </section>

      {actualTotals ? (
        <>
          <section className="result-panel" aria-label="Actual summary">
            <ResultLine label="Actual revenue" value={currency.format(job.actuals.revenue)} />
            <ResultLine label="Actual cost" value={currency.format(actualTotals.totalCost)} />
            <ResultLine
              label="Actual profit"
              tone={actualTotals.profit < 0 ? 'danger' : 'good'}
              value={currency.format(actualTotals.profit)}
            />
            <ResultLine
              label="Actual margin"
              tone={actualBelowTarget ? 'warning' : 'good'}
              value={`${percent.format(actualTotals.marginPercent)}%`}
            />
            <ResultLine label="Actual hourly recovery" value={currency.format(actualTotals.hourlyRecovery)} />
          </section>

          <section className="result-panel" aria-label="Variance summary">
            <ResultLine label="Revenue variance" value={currency.format(variance.revenueVariance)} />
            <ResultLine label="Profit variance" value={currency.format(variance.profitVariance)} />
            <ResultLine label="Hours variance" value={percent.format(variance.hoursVariance)} />
          </section>
        </>
      ) : (
        <form className="closeout-form" onSubmit={onCloseJob}>
          <div className="panel-heading">
            <div>
              <h3>Close job actuals</h3>
              <p>Enter the final revenue, hours, costs, and notes.</p>
            </div>
          </div>

          <div className="form-sections">
            {actualGroups.map((group) => (
              <FieldGroup
                errors={actualErrors}
                fields={getFieldsByName(actualFields, group.fields)}
                idPrefix="actual"
                key={group.title}
                onChange={onActualChange}
                title={group.title}
                values={actualForm}
              />
            ))}
          </div>
          <ErrorSummary errors={actualErrors} title="Fix the actuals before closing this job." />

          {actualPreview ? (
            <section className="result-panel" aria-label="Actual preview">
              <ResultLine label="Actual cost" value={currency.format(actualPreview.totalCost)} />
              <ResultLine
                label="Actual profit"
                tone={actualPreview.profit < 0 ? 'danger' : 'good'}
                value={currency.format(actualPreview.profit)}
              />
              <ResultLine
                label="Actual margin"
                tone={
                  parsedActuals.revenue > 0 &&
                  actualPreview.marginPercent < job.forecast.targetMarginPercent
                    ? 'warning'
                    : 'good'
                }
                value={`${percent.format(actualPreview.marginPercent)}%`}
              />
            </section>
          ) : null}

          <div className="action-row">
            <button disabled={hasActualErrors} type="submit">
              Close job
            </button>
          </div>
        </form>
      )}

      {job.actuals?.notes || job.notes ? (
        <p className="detail-notes">{job.actuals?.notes || job.notes}</p>
      ) : null}

      <div className="action-row">
        <button className="danger-button" onClick={onDeleteJob} type="button">
          Delete job
        </button>
        {job.status === JOB_STATUS.CLOSED ? (
          <button className="secondary-button" onClick={onReopenJob} type="button">
            Reopen job
          </button>
        ) : null}
        <button className="secondary-button" onClick={onStartEdit} type="button">
          Edit job
        </button>
        <button className="secondary-button" onClick={onClearSelection} type="button">
          Close detail
        </button>
      </div>
    </section>
  );
}

function SettingField({ error, field, onChange, value }) {
  const controlId = `setting-${field.name}`;

  return (
    <label className="field" htmlFor={controlId}>
      <span>{field.label}</span>
      <div className={error ? 'input-frame input-frame-error' : 'input-frame'}>
        {field.prefix ? <b>{field.prefix}</b> : null}
        <input
          id={controlId}
          inputMode={field.inputMode}
          min={field.type === 'number' ? '0' : undefined}
          name={field.name}
          onChange={onChange}
          step={field.type === 'number' ? '0.01' : undefined}
          type={field.type}
          value={value}
        />
        {field.suffix ? <b>{field.suffix}</b> : null}
      </div>
      {error ? <em>{error}</em> : null}
      {!error && field.helper ? <small>{field.helper}</small> : null}
    </label>
  );
}

function FormField({ error, field, idPrefix = 'forecast', onChange, value }) {
  const controlId = `${idPrefix}-${field.name}`;

  return (
    <label className={field.full ? 'field field-full' : 'field'} htmlFor={controlId}>
      <span>{field.label}</span>
      <div className={error ? 'input-frame input-frame-error' : 'input-frame'}>
        {field.prefix ? <b>{field.prefix}</b> : null}
        {field.type === 'textarea' ? (
          <textarea id={controlId} name={field.name} onChange={onChange} rows="3" value={value} />
        ) : (
          <input
            id={controlId}
            inputMode={field.inputMode}
            min={field.type === 'number' ? '0' : undefined}
            name={field.name}
            onChange={onChange}
            step={field.type === 'number' ? '0.01' : undefined}
            type={field.type}
            value={value}
          />
        )}
        {field.suffix ? <b>{field.suffix}</b> : null}
      </div>
      {error ? <em>{error}</em> : null}
      {!error && field.helper ? <small>{field.helper}</small> : null}
    </label>
  );
}

function FieldGroup({ errors, fields, idPrefix, onChange, title, values }) {
  return (
    <fieldset className="field-group">
      <legend>{title}</legend>
      <div className="form-grid">
        {fields.map((field) => (
          <FormField
            error={errors[field.name]}
            field={field}
            idPrefix={idPrefix}
            key={field.name}
            onChange={onChange}
            value={values[field.name]}
          />
        ))}
      </div>
    </fieldset>
  );
}

export default function App() {
  const [appState, setAppState] = useState(() => loadAppState());
  const [formSettings, setFormSettings] = useState(() => normalizeSettings(appState.settings));
  const [forecastForm, setForecastForm] = useState(() =>
    createForecastFromSettings(appState.settings),
  );
  const [actualForm, setActualForm] = useState(defaultActuals);
  const [editForm, setEditForm] = useState(() => createForecastFromSettings(appState.settings));
  const [editingJobId, setEditingJobId] = useState(null);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [saveStatus, setSaveStatus] = useState('Loaded from this browser');
  const [activeSection, setActiveSection] = useState(() => {
    if (typeof window === 'undefined') {
      return navItems[0].id;
    }

    const hashSection = window.location.hash.slice(1);
    return navItems.some((item) => item.id === hashSection) ? hashSection : navItems[0].id;
  });
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const sectionIds = navItems.map((item) => item.id);

    const updateActiveSectionFromHash = () => {
      const hashSection = window.location.hash.slice(1);
      if (sectionIds.includes(hashSection)) {
        setActiveSection(hashSection);
      }
    };

    const updateActiveSectionFromScroll = () => {
      const anchorLine = window.innerHeight * 0.35;
      let currentSection = sectionIds[0];

      sectionIds.forEach((sectionId) => {
        const section = document.getElementById(sectionId);
        if (section && section.getBoundingClientRect().top <= anchorLine) {
          currentSection = sectionId;
        }
      });

      setActiveSection(currentSection);
    };

    updateActiveSectionFromHash();
    updateActiveSectionFromScroll();
    window.addEventListener('hashchange', updateActiveSectionFromHash);
    window.addEventListener('scroll', updateActiveSectionFromScroll, { passive: true });
    window.addEventListener('resize', updateActiveSectionFromScroll);

    return () => {
      window.removeEventListener('hashchange', updateActiveSectionFromHash);
      window.removeEventListener('scroll', updateActiveSectionFromScroll);
      window.removeEventListener('resize', updateActiveSectionFromScroll);
    };
  }, []);

  const errors = validateSettings(formSettings);
  const hasErrors = Object.keys(errors).length > 0;
  const settingsPreview = useMemo(() => parseSettingsForm(formSettings), [formSettings]);
  const forecastErrors = validateForecast(forecastForm);
  const hasForecastErrors = Object.keys(forecastErrors).length > 0;
  const editErrors = validateForecast(editForm);
  const hasEditErrors = Object.keys(editErrors).length > 0;
  const actualErrors = validateActuals(actualForm);
  const hasActualErrors = Object.keys(actualErrors).length > 0;
  const dashboardSummary = useMemo(() => summarizeJobs(appState.jobs), [appState.jobs]);
  const dashboardAttention = useMemo(
    () => getDashboardAttentionJobs(appState.jobs),
    [appState.jobs],
  );
  const selectedJob = useMemo(
    () => appState.jobs.find((job) => job.id === selectedJobId) ?? null,
    [appState.jobs, selectedJobId],
  );
  const parsedForecast = useMemo(
    () => parseForecastForm(forecastForm, settingsPreview),
    [forecastForm, settingsPreview],
  );
  const parsedEditForecast = useMemo(
    () => parseForecastForm(editForm, settingsPreview),
    [editForm, settingsPreview],
  );
  const forecastPreview = useMemo(() => estimateForecastProfit(parsedForecast), [parsedForecast]);
  const hasForecastAmount =
    forecastPreview.estimatedRevenue > 0 || forecastPreview.totalDirectCost > 0;
  const forecastBelowTarget =
    hasForecastAmount && forecastPreview.marginPercent < parsedForecast.targetMarginPercent;
  const forecastLosesMoney = forecastPreview.profit < 0;
  const forecastWarnings = useMemo(
    () => getJobProblemWarnings(parsedForecast),
    [parsedForecast],
  );
  const parsedActuals = useMemo(() => parseActualsForm(actualForm), [actualForm]);

  const handleSettingChange = (event) => {
    const { name, value } = event.target;
    setFormSettings((current) => ({ ...current, [name]: value }));
    setSaveStatus('Unsaved changes');
  };

  const handleSave = (event) => {
    event.preventDefault();

    if (hasErrors) {
      setSaveStatus('Fix highlighted fields');
      return;
    }

    const nextSettings = parseSettingsForm(formSettings);
    const nextState = { ...appState, settings: nextSettings };
    saveAppState(nextState);
    setAppState(nextState);
    setFormSettings(nextSettings);
    setForecastForm((current) => ({
      ...current,
      laborCostPerHour: nextSettings.laborCostPerHour,
      billableLaborRate: nextSettings.billableLaborRate,
      materialsMarkupPercent: nextSettings.materialsMarkupPercent,
      overheadPercent: nextSettings.overheadPercent,
      targetMarginPercent: nextSettings.targetMarginPercent,
    }));
    setSaveStatus('Saved on this device');
  };

  const handleReset = () => {
    setFormSettings(defaultSettings);
    setSaveStatus('Defaults ready to save');
  };

  const handleForecastChange = (event) => {
    const { name, value } = event.target;
    setForecastForm((current) => ({ ...current, [name]: value }));
    setSaveStatus('Unsaved forecast');
  };

  const handleForecastReset = () => {
    setForecastForm(createForecastFromSettings(appState.settings));
    setSaveStatus('Forecast reset');
  };

  const handleSaveForecast = (event) => {
    event.preventDefault();

    if (hasForecastErrors) {
      setSaveStatus('Fix highlighted fields');
      return;
    }

    const nextState = addForecastJob(appState, parsedForecast);

    saveAppState(nextState);
    setAppState(nextState);
    setForecastForm(createForecastFromSettings(nextState.settings));
    setSaveStatus('Forecast saved');
  };

  const handleSelectJob = (jobId) => {
    const job = appState.jobs.find((currentJob) => currentJob.id === jobId) ?? null;
    setSelectedJobId(jobId);
    setEditingJobId(null);
    setEditForm(job?.forecast ?? createForecastFromSettings(appState.settings));
    setActualForm(createActualsFromJob(job));
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;
    setEditForm((current) => ({ ...current, [name]: value }));
    setSaveStatus('Unsaved edit');
  };

  const handleStartEdit = () => {
    if (!selectedJob) {
      setSaveStatus('Select a job first');
      return;
    }

    setEditForm(selectedJob.forecast);
    setEditingJobId(selectedJob.id);
    setSaveStatus('Editing job');
  };

  const handleCancelEdit = () => {
    setEditForm(selectedJob?.forecast ?? createForecastFromSettings(appState.settings));
    setEditingJobId(null);
    setSaveStatus('Edit canceled');
  };

  const handleSaveEdit = (event) => {
    event.preventDefault();

    if (!selectedJob || hasEditErrors) {
      setSaveStatus(hasEditErrors ? 'Fix highlighted fields' : 'Select a job first');
      return;
    }

    const now = new Date().toISOString();
    const nextState = {
      ...appState,
      jobs: appState.jobs.map((job) =>
        job.id === selectedJob.id
          ? {
              ...job,
              forecast: parsedEditForecast,
              updatedAt: now,
            }
          : job,
      ),
    };

    saveAppState(nextState);
    setAppState(nextState);
    setEditForm(parsedEditForecast);
    setEditingJobId(null);
    setSaveStatus('Job edited');
  };

  const handleActualChange = (event) => {
    const { name, value } = event.target;
    setActualForm((current) => ({ ...current, [name]: value }));
    setSaveStatus('Unsaved actuals');
  };

  const handleCloseJob = (event) => {
    event.preventDefault();

    if (!selectedJob || hasActualErrors) {
      setSaveStatus(hasActualErrors ? 'Fix highlighted fields' : 'Select a job first');
      return;
    }

    const nextActuals = parseActualsForm(actualForm);
    const nextState = closeJobWithActuals(appState, selectedJob.id, nextActuals);

    saveAppState(nextState);
    setAppState(nextState);
    setActualForm(nextActuals);
    setSaveStatus('Job closed');
  };

  const handleReopenJob = () => {
    if (!selectedJob) {
      setSaveStatus('Select a job first');
      return;
    }

    const jobName = selectedJob.forecast.jobName || 'this job';
    if (
      selectedJob.status === JOB_STATUS.CLOSED &&
      !globalThis.confirm?.(`Reopen "${jobName}" and clear its saved actual results?`)
    ) {
      return;
    }

    const now = new Date().toISOString();
    const nextState = {
      ...appState,
      jobs: appState.jobs.map((job) =>
        job.id === selectedJob.id
          ? {
              ...job,
              status: JOB_STATUS.FORECAST,
              actuals: null,
              updatedAt: now,
            }
          : job,
      ),
    };

    saveAppState(nextState);
    setAppState(nextState);
    setActualForm(createActualsFromJob({ ...selectedJob, actuals: null }));
    setSaveStatus('Job reopened');
  };

  const handleDeleteJob = () => {
    if (!selectedJob) {
      setSaveStatus('Select a job first');
      return;
    }

    const jobName = selectedJob.forecast.jobName || 'this job';
    if (!globalThis.confirm?.(`Delete "${jobName}" from this browser? This cannot be undone.`)) {
      return;
    }

    const nextState = {
      ...appState,
      jobs: appState.jobs.filter((job) => job.id !== selectedJob.id),
    };

    saveAppState(nextState);
    setAppState(nextState);
    setSelectedJobId(null);
    setEditingJobId(null);
    setActualForm(defaultActuals);
    setSaveStatus('Job deleted');
  };

  const handleExportData = () => {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') {
      setSaveStatus('Export unavailable');
      return;
    }

    const blob = new Blob([createExportJson(appState)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = `trade-profit-calculator-${new Date().toISOString().slice(0, 10)}.json`;
    downloadLink.click();
    URL.revokeObjectURL(url);
    setSaveStatus('Exported JSON');
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    try {
      const nextState = parseImportJson(await file.text());
      const currentCount = appState.jobs.length;
      const importCount = nextState.jobs.length;
      const jobLabel = importCount === 1 ? 'job' : 'jobs';
      if (
        !globalThis.confirm?.(
          `Import ${importCount} ${jobLabel} from "${file.name}" and replace ${currentCount} saved local jobs? Export a backup first if you need the current data.`,
        )
      ) {
        setSaveStatus('Import canceled');
        return;
      }

      saveAppState(nextState);
      setAppState(nextState);
      setFormSettings(nextState.settings);
      setForecastForm(createForecastFromSettings(nextState.settings));
      setActualForm(defaultActuals);
      setEditForm(createForecastFromSettings(nextState.settings));
      setSelectedJobId(null);
      setEditingJobId(null);
      setSaveStatus('Imported JSON');
    } catch {
      setSaveStatus('Import failed: invalid JSON');
    }
  };

  const handleLoadSampleData = () => {
    if (
      appState.jobs.length > 0 &&
      !globalThis.confirm?.('Add sample jobs to this browser? Existing jobs will stay.')
    ) {
      return;
    }

    const nextState = addSampleDataToState(appState);

    if (nextState.jobs.length === appState.jobs.length) {
      setSaveStatus('Sample jobs already loaded');
      return;
    }

    saveAppState(nextState);
    setAppState(nextState);
    setFormSettings(nextState.settings);
    setForecastForm(createForecastFromSettings(nextState.settings));
    setActualForm(defaultActuals);
    setEditForm(createForecastFromSettings(nextState.settings));
    setSelectedJobId(nextState.jobs[0]?.id ?? null);
    setEditingJobId(null);
    setSaveStatus('Sample jobs loaded');
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p>Trade Profit Calculator</p>
          <h1>Dashboard</h1>
        </div>
        <span className="save-status">{saveStatus}</span>
      </header>

      <section className="summary-grid" id="dashboard" aria-label="Dashboard summary">
        <Metric label="Total jobs" value={dashboardSummary.totalJobs} />
        <Metric
          label="Forecast revenue"
          value={currency.format(dashboardSummary.forecastedRevenue)}
        />
        <Metric label="Actual revenue" value={currency.format(dashboardSummary.actualRevenue)} />
        <Metric
          label="Forecast profit"
          value={currency.format(dashboardSummary.forecastedProfit)}
          tone={dashboardSummary.forecastedProfit < 0 ? 'danger' : 'good'}
        />
        <Metric
          label="Actual profit"
          value={currency.format(dashboardSummary.actualProfit)}
          tone={dashboardSummary.actualProfit < 0 ? 'danger' : 'good'}
        />
        <Metric
          label="Average margin"
          value={`${percent.format(dashboardSummary.averageMarginPercent)}%`}
          tone={
            dashboardSummary.totalJobs > 0 &&
            dashboardSummary.averageMarginPercent < settingsPreview.targetMarginPercent
              ? 'warning'
              : 'good'
          }
        />
        <Metric
          label="Below target"
          value={dashboardSummary.jobsBelowTarget}
          tone={dashboardSummary.jobsBelowTarget > 0 ? 'warning' : 'good'}
        />
      </section>

      {appState.jobs.length === 0 ? (
        <section className="panel guidance-panel" aria-label="Dashboard empty state">
          <EmptyState
            actionLabel="Load sample jobs"
            body="Start with sample jobs if you want to explore, or create one forecast from a real job estimate."
            onAction={handleLoadSampleData}
            steps={[
              'Use Local data to load examples without replacing your own jobs.',
              'Use New job forecast when you have estimated hours, costs, and a quote.',
              'Use Setup when your default rates or margin targets need changing.',
            ]}
            title="Start with a forecast"
          />
        </section>
      ) : null}

      {appState.jobs.length > 0 ? (
        <DashboardAttention attentionJobs={dashboardAttention} onSelectJob={handleSelectJob} />
      ) : null}

      <JobList
        jobs={appState.jobs}
        onSelectJob={handleSelectJob}
        selectedJobId={selectedJobId}
      />

      <JobDetail
        actualErrors={actualErrors}
        actualForm={actualForm}
        editErrors={editErrors}
        editForm={editForm}
        hasActualErrors={hasActualErrors}
        hasEditErrors={hasEditErrors}
        isEditing={editingJobId === selectedJob?.id}
        job={selectedJob}
        onActualChange={handleActualChange}
        onCancelEdit={handleCancelEdit}
        onClearSelection={() => {
          setSelectedJobId(null);
          setEditingJobId(null);
        }}
        onCloseJob={handleCloseJob}
        onDeleteJob={handleDeleteJob}
        onEditChange={handleEditChange}
        onReopenJob={handleReopenJob}
        onSaveEdit={handleSaveEdit}
        onStartEdit={handleStartEdit}
        parsedActuals={parsedActuals}
      />

      <DataPanel
        fileInputRef={fileInputRef}
        onExport={handleExportData}
        onImportClick={handleImportClick}
        onImportFile={handleImportFile}
        onLoadSampleData={handleLoadSampleData}
      />

      <form className="panel forecast-panel" id="forecast" onSubmit={handleSaveForecast}>
        <div className="panel-heading">
          <div>
            <h2>New job forecast</h2>
            <p>Estimate price, profit, margin, and hourly recovery before work starts.</p>
          </div>
          <span>{appState.jobs.length} saved</span>
        </div>

        <div className="form-sections">
          {forecastGroups.map((group) => (
            <FieldGroup
              errors={forecastErrors}
              fields={getFieldsByName(forecastFields, group.fields)}
              idPrefix="forecast"
              key={group.title}
              onChange={handleForecastChange}
              title={group.title}
              values={forecastForm}
            />
          ))}
        </div>
        <ErrorSummary errors={forecastErrors} title="Fix the forecast before saving." />

        <section className="result-panel" aria-label="Forecast result">
          <div>
            <span>Recommended price</span>
            <strong>{currency.format(forecastPreview.recommendedPrice)}</strong>
          </div>
          <div>
            <span>Target-margin price</span>
            <strong>{currency.format(forecastPreview.targetMarginPrice)}</strong>
          </div>
          <div>
            <span>Rate-card price</span>
            <strong>{currency.format(forecastPreview.rateCardPrice)}</strong>
          </div>
          <div>
            <span>Estimated revenue</span>
            <strong>{currency.format(forecastPreview.estimatedRevenue)}</strong>
          </div>
          <div className={forecastPreview.quoteGap < 0 ? 'result-warning' : 'result-good'}>
            <span>Quote gap</span>
            <strong>{currency.format(forecastPreview.quoteGap)}</strong>
          </div>
          <div>
            <span>Total cost</span>
            <strong>{currency.format(forecastPreview.totalCost)}</strong>
          </div>
          <div className={forecastLosesMoney ? 'result-danger' : ''}>
            <span>Estimated profit</span>
            <strong>{currency.format(forecastPreview.profit)}</strong>
          </div>
          <div className={forecastBelowTarget ? 'result-warning' : 'result-good'}>
            <span>Estimated margin</span>
            <strong>{percent.format(forecastPreview.marginPercent)}%</strong>
          </div>
          <div>
            <span>Hourly recovery</span>
            <strong>{currency.format(forecastPreview.hourlyRecovery)}</strong>
          </div>
        </section>

        <ProblemWarnings warnings={forecastWarnings} />

        <div className="action-row">
          <button className="secondary-button" onClick={handleForecastReset} type="button">
            Clear forecast
          </button>
          <button disabled={hasForecastErrors} type="submit">
            Save forecast
          </button>
        </div>
      </form>

      <form className="panel settings-panel" id="setup" onSubmit={handleSave}>
        <div className="panel-heading">
          <div>
            <h2>{settingsPreview.businessName || 'Business settings'}</h2>
            <p>Default rates and percentages for new job forecasts.</p>
          </div>
        </div>

        <div className="form-sections">
          {settingGroups.map((group) => (
            <fieldset className="field-group" key={group.title}>
              <legend>{group.title}</legend>
              <div className="form-grid">
                {getFieldsByName(settingFields, group.fields).map((field) => (
                  <SettingField
                    error={errors[field.name]}
                    field={field}
                    key={field.name}
                    onChange={handleSettingChange}
                    value={formSettings[field.name]}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <ErrorSummary errors={errors} title="Fix setup before saving." />

        <div className="action-row">
          <button className="secondary-button" onClick={handleReset} type="button">
            Reset defaults
          </button>
          <button disabled={hasErrors} type="submit">
            Save setup
          </button>
        </div>
      </form>

      <nav className="bottom-nav" aria-label="Primary">
        {navItems.map((item) => (
          <a
            aria-current={activeSection === item.id ? 'page' : undefined}
            href={`#${item.id}`}
            key={item.id}
            onClick={() => setActiveSection(item.id)}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </main>
  );
}
