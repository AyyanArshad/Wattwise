import { describe, expect, it } from 'vitest';
import {
  calculateAppliance,
  calculateDailyKwh,
  calculateHouseholdDailyKwh,
  calculateReferencePeriodKwh,
  compareToThreshold,
  formatKwh,
} from './energy';

describe('energy calculation engine', () => {
  it('converts 1000 W × 2 hours to 2 kWh daily', () => {
    expect(calculateDailyKwh(1000, 2).toString()).toBe('2');
  });

  it('calculates the illustrative fan estimate and PKR 900 cost', () => {
    expect(calculateAppliance({ powerWatts: 75, hoursPerDay: 8, daysInPeriod: 30, ratePerKwh: 50 })).toEqual({
      dailyKwh: '0.6', periodKwh: '18', estimatedCost: '900',
    });
  });

  it('leaves cost unavailable when the rate is missing', () => {
    expect(calculateAppliance({ powerWatts: 75, hoursPerDay: 8, daysInPeriod: 30 }).estimatedCost).toBeNull();
  });

  it('supports zero, maximum, and decimal daily hours', () => {
    expect(calculateDailyKwh(500, 0).toString()).toBe('0');
    expect(calculateDailyKwh(100, 24).toString()).toBe('2.4');
    expect(calculateDailyKwh(75, 1.5).toString()).toBe('0.1125');
  });

  it('aggregates daily appliance use before projecting a reference period', () => {
    const daily = calculateHouseholdDailyKwh([
      { powerWatts: 75, hoursPerDay: 8 },
      { powerWatts: 1000, hoursPerDay: 2 },
    ]);
    expect(daily.toString()).toBe('2.6');
  });

  it('rounds displayed kWh to one decimal place', () => {
    expect(formatKwh('0.1125')).toBe('0.1');
  });

  it('distinguishes missing, below, equal, above, and zero thresholds', () => {
    expect(compareToThreshold(5, null).status).toBe('no-threshold');
    expect(compareToThreshold(299, 10).status).toBe('within-limit');
    expect(compareToThreshold(300, 10).status).toBe('limit-reached');
    expect(compareToThreshold(301, 10).exceededKwh).toBe('1');
    expect(compareToThreshold(0, 0).percentageUsed).toBeNull();
  });

  it('projects weekly/monthly thresholds from their daily value', () => {
    expect(calculateReferencePeriodKwh(2, 7).toString()).toBe('14');
    expect(calculateReferencePeriodKwh(2, 30).toString()).toBe('60');
    expect(compareToThreshold(21, 3, 7).thresholdKwh).toBe('21');
  });
});
