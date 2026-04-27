const numberOrZero = (value) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
};

export function calculateJobProfit(input) {
  const laborHours = numberOrZero(input.laborHours);
  const laborCostPerHour = numberOrZero(input.laborCostPerHour);
  const billableLaborRate = numberOrZero(input.billableLaborRate);
  const materialsCost = numberOrZero(input.materialsCost);
  const materialsMarkupPercent = numberOrZero(input.materialsMarkupPercent);
  const otherCosts = numberOrZero(input.otherCosts);
  const overheadPercent = numberOrZero(input.overheadPercent);
  const targetMarginPercent = numberOrZero(input.targetMarginPercent);
  const revenue = numberOrZero(input.revenue);

  const materialsCharge = materialsCost * (1 + materialsMarkupPercent / 100);
  const laborCost = laborHours * laborCostPerHour;
  const laborCharge = laborHours * billableLaborRate;
  const totalDirectCost = laborCost + materialsCost + otherCosts;
  const targetMarginRate = targetMarginPercent / 100;
  const overheadRate = overheadPercent / 100;
  const targetMarginDenominator = 1 - overheadRate - targetMarginRate;
  const targetMarginPrice =
    targetMarginDenominator <= 0 ? 0 : totalDirectCost / targetMarginDenominator;
  const rateCardPrice = laborCharge + materialsCharge + otherCosts;
  const recommendedPrice = Math.max(targetMarginPrice, rateCardPrice);
  const overheadCost = revenue * (overheadPercent / 100);
  const totalCost = laborCost + materialsCost + otherCosts + overheadCost;
  const profit = revenue - totalCost;
  const marginPercent = revenue > 0 ? (profit / revenue) * 100 : 0;
  const hourlyRecovery = laborHours > 0 ? profit / laborHours : 0;
  const quoteGap = revenue > 0 ? revenue - recommendedPrice : 0;

  return {
    materialsCharge,
    laborCharge,
    laborCost,
    totalDirectCost,
    targetMarginPrice,
    rateCardPrice,
    recommendedPrice,
    quoteGap,
    overheadCost,
    totalCost,
    profit,
    marginPercent,
    hourlyRecovery,
  };
}

export function estimateForecastProfit(forecast) {
  const base = calculateJobProfit({
    ...forecast,
    revenue: 0,
  });
  const estimatedRevenue =
    numberOrZero(forecast.quotedPrice) > 0
      ? numberOrZero(forecast.quotedPrice)
      : base.recommendedPrice;
  const totals = calculateJobProfit({
    ...forecast,
    revenue: estimatedRevenue,
  });

  return {
    ...totals,
    estimatedRevenue,
  };
}

export function summarizeJobs(jobs = []) {
  const summary = {
    totalJobs: 0,
    forecastedRevenue: 0,
    actualRevenue: 0,
    forecastedProfit: 0,
    actualProfit: 0,
    averageMarginPercent: 0,
    jobsBelowTarget: 0,
  };

  if (!Array.isArray(jobs) || jobs.length === 0) {
    return summary;
  }

  let marginTotal = 0;
  let marginCount = 0;

  jobs.forEach((job) => {
    const forecast = job?.forecast ?? {};
    const forecastTotals = estimateForecastProfit(forecast);

    summary.totalJobs += 1;
    summary.forecastedRevenue += forecastTotals.estimatedRevenue;
    summary.forecastedProfit += forecastTotals.profit;

    let currentMarginPercent = forecastTotals.marginPercent;
    let currentRevenue = forecastTotals.estimatedRevenue;

    if (job?.actuals) {
      const actualTotals = calculateJobProfit({
        ...forecast,
        laborHours: job.actuals.laborHours,
        materialsCost: job.actuals.materialsCost,
        otherCosts: job.actuals.otherCosts,
        revenue: job.actuals.revenue,
      });

      summary.actualRevenue += numberOrZero(job.actuals.revenue);
      summary.actualProfit += actualTotals.profit;
      currentMarginPercent = actualTotals.marginPercent;
      currentRevenue = numberOrZero(job.actuals.revenue);
    }

    if (currentRevenue > 0) {
      marginTotal += currentMarginPercent;
      marginCount += 1;
    }

    if (currentMarginPercent < numberOrZero(forecast.targetMarginPercent)) {
      summary.jobsBelowTarget += 1;
    }
  });

  return {
    ...summary,
    averageMarginPercent: marginCount > 0 ? marginTotal / marginCount : 0,
  };
}

export function calculateActualVariance(forecast, actual) {
  return {
    revenueVariance: numberOrZero(actual.revenue) - numberOrZero(forecast.revenue),
    profitVariance: numberOrZero(actual.profit) - numberOrZero(forecast.profit),
    hoursVariance: numberOrZero(actual.laborHours) - numberOrZero(forecast.laborHours),
  };
}

export function getJobProblemWarnings(forecast = {}, actuals = null) {
  const forecastTotals = estimateForecastProfit(forecast);
  const targetMarginPercent = numberOrZero(forecast.targetMarginPercent);
  const warnings = [];

  if (forecastTotals.estimatedRevenue > 0 && forecastTotals.quoteGap < 0) {
    warnings.push({
      id: 'quote-too-low',
      tone: 'warning',
      amount: Math.abs(forecastTotals.quoteGap),
    });
  }

  const currentTotals = actuals
    ? calculateJobProfit({
        ...forecast,
        laborHours: actuals.laborHours,
        materialsCost: actuals.materialsCost,
        otherCosts: actuals.otherCosts,
        revenue: actuals.revenue,
      })
    : forecastTotals;
  const currentRevenue = actuals ? numberOrZero(actuals.revenue) : forecastTotals.estimatedRevenue;

  if (currentRevenue > 0 && currentTotals.marginPercent < targetMarginPercent) {
    warnings.push({
      id: 'margin-below-target',
      tone: currentTotals.profit < 0 ? 'danger' : 'warning',
      label: actuals ? 'Actual' : 'Forecast',
      points: targetMarginPercent - currentTotals.marginPercent,
    });
  }

  if (actuals) {
    const laborHoursOverrun = numberOrZero(actuals.laborHours) - numberOrZero(forecast.laborHours);
    const materialsCostOverrun =
      numberOrZero(actuals.materialsCost) - numberOrZero(forecast.materialsCost);

    if (laborHoursOverrun > 0) {
      warnings.push({
        id: 'labor-overrun',
        tone: 'warning',
        hours: laborHoursOverrun,
      });
    }

    if (materialsCostOverrun > 0) {
      warnings.push({
        id: 'materials-overrun',
        tone: 'warning',
        amount: materialsCostOverrun,
      });
    }
  }

  return warnings;
}
