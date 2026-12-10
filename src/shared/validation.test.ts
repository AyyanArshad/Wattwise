import { describe, expect, it } from 'vitest';
import { applianceSchema, phoneSchema, settingsSchema } from './validation';

describe('shared input validation', () => {
  it('accepts decimal hours, zero hours, and whole-number estimate periods', () => {
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: 75, hoursPerDay: 1.5, daysInPeriod: 30 }).success).toBe(true);
    expect(applianceSchema.safeParse({ name: 'Unused device', powerWatts: 20, hoursPerDay: 0, daysInPeriod: 1 }).success).toBe(true);
  });

  it('rejects negative/zero watts, hours outside 0–24, and non-positive or fractional days', () => {
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: -1, hoursPerDay: 1, daysInPeriod: 30 }).success).toBe(false);
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: 0, hoursPerDay: 1, daysInPeriod: 30 }).success).toBe(false);
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: 75, hoursPerDay: 24.1, daysInPeriod: 30 }).success).toBe(false);
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: 75, hoursPerDay: 1, daysInPeriod: 0 }).success).toBe(false);
    expect(applianceSchema.safeParse({ name: 'Fan', powerWatts: 75, hoursPerDay: 1, daysInPeriod: 1.5 }).success).toBe(false);
  });

  it('accepts Pakistani 03XXXXXXXXX numbers and rejects invalid numbers', () => {
    expect(phoneSchema.safeParse('03001234567').success).toBe(true);
    expect(phoneSchema.safeParse('+923001234567').success).toBe(true);
    expect(phoneSchema.safeParse('12345').success).toBe(false);
  });

  it('requires a valid rate when saving and permits a zero rate', () => {
    expect(settingsSchema.safeParse({ ratePerKwh: '', currencyLabel: 'PKR' }).success).toBe(false);
    expect(settingsSchema.safeParse({ ratePerKwh: 0, currencyLabel: 'PKR' }).success).toBe(true);
    expect(settingsSchema.safeParse({ ratePerKwh: 50, currencyLabel: 'PKR1' }).success).toBe(false);
  });
});
