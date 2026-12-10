import Decimal from 'decimal.js';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export const REFERENCE_DAYS = 30;

export interface ApplianceCalculationInput {
  powerWatts: Decimal.Value;
  hoursPerDay: Decimal.Value;
  daysInPeriod: number;
  ratePerKwh?: Decimal.Value | null;
}

export interface ApplianceCalculation {
  dailyKwh: string;
  periodKwh: string;
  estimatedCost: string | null;
}

export function calculateDailyKwh(powerWatts: Decimal.Value, hoursPerDay: Decimal.Value): Decimal {
  return new Decimal(powerWatts).mul(hoursPerDay).div(1000);
}

export function calculateAppliance(input: ApplianceCalculationInput): ApplianceCalculation {
  const dailyKwh = calculateDailyKwh(input.powerWatts, input.hoursPerDay);
  const periodKwh = dailyKwh.mul(input.daysInPeriod);
  const estimatedCost = input.ratePerKwh === undefined || input.ratePerKwh === null
    ? null
    : periodKwh.mul(input.ratePerKwh).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0);

  return {
    dailyKwh: dailyKwh.toString(),
    periodKwh: periodKwh.toString(),
    estimatedCost,
  };
}

export function calculateHouseholdDailyKwh(appliances: Array<Pick<ApplianceCalculationInput, 'powerWatts' | 'hoursPerDay'>>): Decimal {
  return appliances.reduce(
    (total, appliance) => total.add(calculateDailyKwh(appliance.powerWatts, appliance.hoursPerDay)),
    new Decimal(0),
  );
}

export function calculateReferencePeriodKwh(dailyKwh: Decimal.Value, days = REFERENCE_DAYS): Decimal {
  return new Decimal(dailyKwh).mul(days);
}

export function calculateHouseholdCost(referenceKwh: Decimal.Value, ratePerKwh: Decimal.Value | null | undefined): string | null {
  if (ratePerKwh === null || ratePerKwh === undefined) return null;
  return new Decimal(referenceKwh).mul(ratePerKwh).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0);
}

export type ThresholdStatus = 'no-threshold' | 'within-limit' | 'limit-reached';

export interface ThresholdComparison {
  status: ThresholdStatus;
  thresholdKwh: string | null;
  remainingKwh: string | null;
  exceededKwh: string | null;
  percentageUsed: number | null;
}

export function compareToThreshold(consumptionKwh: Decimal.Value, dailyThresholdKwh: Decimal.Value | null, periodDays = REFERENCE_DAYS): ThresholdComparison {
  if (dailyThresholdKwh === null) {
    return { status: 'no-threshold', thresholdKwh: null, remainingKwh: null, exceededKwh: null, percentageUsed: null };
  }

  const consumption = new Decimal(consumptionKwh);
  const threshold = new Decimal(dailyThresholdKwh).mul(periodDays);
  const reached = consumption.greaterThanOrEqualTo(threshold);
  const difference = consumption.sub(threshold);
  const percentageUsed = threshold.isZero()
    ? null
    : consumption.div(threshold).mul(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toNumber();

  return {
    status: reached ? 'limit-reached' : 'within-limit',
    thresholdKwh: threshold.toString(),
    remainingKwh: reached ? '0' : difference.abs().toString(),
    exceededKwh: reached && difference.greaterThan(0) ? difference.toString() : '0',
    percentageUsed,
  };
}

export function formatKwh(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1);
}

export function formatCurrency(value: Decimal.Value | null | undefined, currency: string): string {
  if (value === null || value === undefined) return '--';
  return `${currency} ${new Decimal(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)}`;
}
