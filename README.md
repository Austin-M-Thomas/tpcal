# Trade Profit Calculator

A mobile-first local web app for estimating trade job profitability and comparing forecasts against actual job results.

The app runs entirely in the browser. There is no login, backend, or cloud sync; saved settings and jobs are stored in `localStorage` for the current browser.

## Run locally

```sh
npm install
npm run dev
```

## Test

```sh
npm test
```

## Build

```sh
npm run build
```

## Usage examples

### Explore with sample jobs

Use Local data > Load sample jobs to add five example forecasts and closed jobs. Existing jobs stay in place, and loading the examples again does not duplicate them.

### Configure defaults

1. Open the app and scroll to Settings.
2. Enter the business name, labor cost per hour, billable labor rate, overhead percent, target margin percent, and materials markup percent.
3. Save settings. New forecasts use these values as defaults.

Example setup:

- Labor cost per hour: `$38`
- Billable labor rate: `$85`
- Overhead: `12%`
- Target margin: `35%`
- Materials markup: `20%`

### Create a job forecast

1. In New job forecast, enter the job name, customer, and category.
2. Enter estimated labor hours, material cost, other costs, and any job-specific rate or margin overrides.
3. Review the recommended price, target-margin price, rate-card price, quote gap, forecast cost, profit, margin, and hourly recovery.
4. Optionally enter a quoted price to compare the real quote against the recommended price.
5. Save the forecast.

Example forecast:

- Job: `Water heater install`
- Customer: `Parker Residence`
- Estimated labor: `4.5` hours
- Materials cost: `$720`
- Other costs: `$45`
- Quoted price: `$1,650`

The target-margin price accounts for direct cost, revenue-based overhead, and target net margin. The rate-card price uses billable labor, marked-up materials, and other costs. The recommended price is the higher of those two numbers. The app shows plain-language warnings when a quote is below the recommended price or the margin is below target.

### Close a job with actuals

1. Choose View on a saved job.
2. Enter actual labor hours, actual revenue, actual materials cost, actual other costs, and closeout notes.
3. Save the closeout.
4. Review actual profit, actual margin, hourly recovery, forecast-vs-actual variance, and any warnings for labor or material overruns.

Closed jobs can be reopened, edited, or deleted from the job detail panel. Reopening clears saved actuals after confirmation, and deleting a job requires confirmation.

### Back up or restore data

Use the Local data panel to load sample jobs, export a JSON backup, or import a previously exported JSON file. Importing replaces the current browser data after normalization and asks for confirmation before the replacement is saved.

First-time empty states point users toward the next step: load sample jobs, create a forecast, select a saved job, or clear search/filter controls when no jobs match.

## Manual QA checklist

Recorded status on 2026-04-26: automated tests and production build passed during the polish loop. Mobile and desktop layout checks were static CSS/render-structure reviews because the sandbox blocked starting the Vite dev server with `listen EPERM`. A later live-QA attempt also could not start `npm run dev` or `npm run preview` in this sandbox for the same reason, so live browser workflow checks are still listed separately below.

- [ ] `npm install` completes on a clean checkout.
- [x] `npm test` passes.
- [x] `npm run build` passes.
- [ ] App opens in a live browser with sensible default settings and no saved jobs.
- [x] First-time empty states explain how to load samples, create the first forecast, select a job, and recover from no search/filter matches.
- [ ] Settings can be saved, refreshed, and loaded from the same browser.
- [x] Forecast form calculates recommended price, target-margin price, rate-card price, quote gap, cost, profit, margin, and hourly recovery.
- [x] A below-target forecast or low quote shows a plain-language warning.
- [x] Sample jobs can be loaded from Local data without duplicating existing samples or deleting current jobs.
- [x] Saved jobs appear in the dashboard attention sections and all-jobs workspace, and can be searched by job, customer, or category, filtered by job health, and sorted by newest, revenue, profit, margin, or job name.
- [ ] Job detail shows forecast summary and allows forecast edits in a live browser.
- [x] A forecast job can be closed with actuals and shows revenue, profit, hours variance, and warnings for margin, labor, or material problems.
- [ ] A closed job can be reopened after confirmation, then closed again in a live browser.
- [ ] A job can be deleted only after confirming the named job in a live browser.
- [ ] Export JSON downloads a backup file in a live browser.
- [x] Import JSON asks for confirmation before replacing local data and rejects invalid JSON without clearing current data.
- [x] Narrow mobile layout reviewed statically: bottom navigation, dense metrics, result rows, and Local data actions remain usable at the mobile breakpoint.
- [x] Desktop layout reviewed statically: dashboard density, all-jobs scanability, panel spacing, and wide-screen navigation remain usable.
