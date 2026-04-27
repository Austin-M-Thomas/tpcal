import { describe, expect, it } from 'vitest';
import {
  calculateActualVariance,
  calculateJobProfit,
  getJobProblemWarnings,
  estimateForecastProfit,
  summarizeJobs,
} from './calculations.js';

describe('calculateJobProfit', () => {
  it('calculates materials, labor, recommended price, and profit metrics', () => {
    const result = calculateJobProfit({
      laborHours: 10,
      laborCostPerHour: 40,
      billableLaborRate: 85,
      materialsCost: 500,
      materialsMarkupPercent: 25,
      otherCosts: 100,
      overheadPercent: 10,
      targetMarginPercent: 30,
      revenue: 1500,
    });

    expect(result.materialsCharge).toBe(625);
    expect(result.laborCharge).toBe(850);
    expect(result.laborCost).toBe(400);
    expect(result.totalDirectCost).toBe(1000);
    expect(result.targetMarginPrice).toBeCloseTo(1666.67, 2);
    expect(result.rateCardPrice).toBe(1575);
    expect(result.recommendedPrice).toBeCloseTo(1666.67, 2);
    expect(result.quoteGap).toBeCloseTo(-166.67, 2);
    expect(result.overheadCost).toBe(150);
    expect(result.totalCost).toBe(1150);
    expect(result.profit).toBe(350);
    expect(result.marginPercent).toBeCloseTo(23.33, 2);
    expect(result.hourlyRecovery).toBe(35);
  });

  it('returns zero margin and hourly recovery when revenue or hours are missing', () => {
    const result = calculateJobProfit({
      laborHours: 0,
      laborCostPerHour: 40,
      billableLaborRate: 85,
      materialsCost: 100,
      materialsMarkupPercent: 10,
      otherCosts: 0,
      overheadPercent: 10,
      targetMarginPercent: 25,
      revenue: 0,
    });

    expect(result.marginPercent).toBe(0);
    expect(result.hourlyRecovery).toBe(0);
  });

  it('guards against impossible target margins and invalid numeric inputs', () => {
    const result = calculateJobProfit({
      laborHours: 'bad',
      laborCostPerHour: 40,
      billableLaborRate: 85,
      materialsCost: '100',
      materialsMarkupPercent: null,
      otherCosts: undefined,
      overheadPercent: 10,
      targetMarginPercent: 100,
      revenue: '250',
    });

    expect(result.materialsCharge).toBe(100);
    expect(result.laborCost).toBe(0);
    expect(result.totalDirectCost).toBe(100);
    expect(result.targetMarginPrice).toBe(0);
    expect(result.rateCardPrice).toBe(100);
    expect(result.recommendedPrice).toBe(100);
    expect(result.quoteGap).toBe(150);
    expect(result.overheadCost).toBe(25);
    expect(result.totalCost).toBe(125);
    expect(result.profit).toBe(125);
    expect(result.marginPercent).toBe(50);
    expect(result.hourlyRecovery).toBe(0);
  });
});

describe('estimateForecastProfit', () => {
  it('uses quoted price when present and recommended price otherwise', () => {
    const forecast = {
      laborHours: 10,
      laborCostPerHour: 40,
      billableLaborRate: 85,
      materialsCost: 500,
      materialsMarkupPercent: 25,
      otherCosts: 100,
      overheadPercent: 10,
      targetMarginPercent: 30,
      quotedPrice: 1500,
    };

    expect(estimateForecastProfit(forecast).estimatedRevenue).toBe(1500);
    expect(estimateForecastProfit({ ...forecast, quotedPrice: 0 }).estimatedRevenue).toBeCloseTo(
      1666.67,
      2,
    );
  });

  it('uses rate-card price when it is higher than target-margin price', () => {
    const forecast = {
      laborHours: 2,
      laborCostPerHour: 50,
      billableLaborRate: 140,
      materialsCost: 100,
      materialsMarkupPercent: 20,
      otherCosts: 50,
      overheadPercent: 10,
      targetMarginPercent: 25,
    };

    const result = estimateForecastProfit({ ...forecast, quotedPrice: 0 });

    expect(result.targetMarginPrice).toBeCloseTo(384.62, 2);
    expect(result.rateCardPrice).toBe(450);
    expect(result.recommendedPrice).toBe(450);
    expect(result.estimatedRevenue).toBe(450);
  });

  it('treats blank or non-positive quotes as missing', () => {
    const forecast = {
      laborHours: 2,
      laborCostPerHour: 50,
      billableLaborRate: 85,
      materialsCost: 100,
      materialsMarkupPercent: 20,
      otherCosts: 50,
      overheadPercent: 10,
      targetMarginPercent: 25,
    };

    expect(estimateForecastProfit({ ...forecast, quotedPrice: '' }).estimatedRevenue).toBeCloseTo(
      384.62,
      2,
    );
    expect(estimateForecastProfit({ ...forecast, quotedPrice: -10 }).estimatedRevenue).toBeCloseTo(
      384.62,
      2,
    );
  });
});

describe('summarizeJobs', () => {
  it('summarizes forecast and actual job performance', () => {
    const summary = summarizeJobs([
      {
        forecast: {
          laborHours: 10,
          laborCostPerHour: 40,
          billableLaborRate: 85,
          materialsCost: 500,
          materialsMarkupPercent: 25,
          otherCosts: 100,
          overheadPercent: 10,
          targetMarginPercent: 30,
          quotedPrice: 1500,
        },
      },
      {
        forecast: {
          laborHours: 4,
          laborCostPerHour: 50,
          billableLaborRate: 100,
          materialsCost: 100,
          materialsMarkupPercent: 10,
          otherCosts: 50,
          overheadPercent: 10,
          targetMarginPercent: 25,
          quotedPrice: 600,
        },
        actuals: {
          laborHours: 5,
          revenue: 650,
          materialsCost: 120,
          otherCosts: 60,
        },
      },
    ]);

    expect(summary.totalJobs).toBe(2);
    expect(summary.forecastedRevenue).toBe(2100);
    expect(summary.actualRevenue).toBe(650);
    expect(summary.forecastedProfit).toBe(540);
    expect(summary.actualProfit).toBe(155);
    expect(summary.jobsBelowTarget).toBe(2);
    expect(summary.averageMarginPercent).toBeCloseTo(23.59, 2);
  });

  it('returns an empty summary for missing or non-array job lists', () => {
    expect(summarizeJobs()).toEqual({
      totalJobs: 0,
      forecastedRevenue: 0,
      actualRevenue: 0,
      forecastedProfit: 0,
      actualProfit: 0,
      averageMarginPercent: 0,
      jobsBelowTarget: 0,
    });
    expect(summarizeJobs({ id: 'job-1' }).totalJobs).toBe(0);
  });
});

describe('calculateActualVariance', () => {
  it('compares actual revenue, profit, and hours against forecast values', () => {
    expect(
      calculateActualVariance(
        { revenue: 1200, profit: 300, laborHours: 8 },
        { revenue: 1100, profit: 200, laborHours: 9.5 },
      ),
    ).toEqual({
      revenueVariance: -100,
      profitVariance: -100,
      hoursVariance: 1.5,
    });
  });
});

describe('getJobProblemWarnings', () => {
  const forecast = {
    laborHours: 4,
    laborCostPerHour: 50,
    billableLaborRate: 100,
    materialsCost: 100,
    materialsMarkupPercent: 20,
    otherCosts: 50,
    overheadPercent: 10,
    targetMarginPercent: 25,
    quotedPrice: 500,
  };

  it('flags quotes and forecast margins below target', () => {
    const warnings = getJobProblemWarnings(forecast);

    expect(warnings.map((warning) => warning.id)).toEqual([
      'quote-too-low',
      'margin-below-target',
    ]);
    expect(warnings[0].amount).toBe(70);
    expect(warnings[1].label).toBe('Forecast');
    expect(warnings[1].points).toBe(5);
  });

  it('flags actual margin, labor, and material overruns', () => {
    const warnings = getJobProblemWarnings(
      { ...forecast, quotedPrice: 700 },
      {
        laborHours: 6,
        revenue: 600,
        materialsCost: 180,
        otherCosts: 50,
      },
    );

    expect(warnings.map((warning) => warning.id)).toEqual([
      'margin-below-target',
      'labor-overrun',
      'materials-overrun',
    ]);
    expect(warnings[0].label).toBe('Actual');
    expect(warnings[1].hours).toBe(2);
    expect(warnings[2].amount).toBe(80);
  });

  it('returns no warnings when the job is on target', () => {
    expect(getJobProblemWarnings({ ...forecast, quotedPrice: 700 })).toEqual([]);
  });
});
