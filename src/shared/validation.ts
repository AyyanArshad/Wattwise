import { z } from 'zod';

export const MIN_POWER_WATTS = 0.001;
export const MAX_POWER_WATTS = 100_000;
export const MAX_DAYS_IN_PERIOD = 366;
export const MAX_RATE_PER_KWH = 10_000;
export const MAX_THRESHOLD_KWH = 10_000;

// Accepts numbers and numeric text only. Blank, null and true are rejected, not turned into 0 or 1.
function requiredNumber(rules: (schema: z.ZodNumber) => z.ZodNumber) {
  const schema = z.number({ required_error: 'Enter a number.', invalid_type_error: 'Enter a number.' }).finite('Enter a number.');
  return z.preprocess((value) => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim() !== '') return Number(value);
    return undefined;
  }, rules(schema));
}

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(32, 'Username must be 32 characters or fewer.')
  .regex(/^[A-Za-z0-9._-]+$/, 'Use letters, numbers, dots, underscores, or hyphens.');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:03\d{9}|\+?92\s?3\d{9}|0092\s?3\d{9})$/, 'Enter a valid Pakistani mobile number, such as 03XXXXXXXXX.');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(100, 'Full name is too long.'),
  username: usernameSchema,
  phoneNumber: phoneSchema,
  password: z.string().min(10, 'Use at least 10 characters.').max(128, 'Password is too long.'),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
});

export const applianceSchema = z.object({
  name: z.string().trim().min(1, 'Enter an appliance name.').max(80, 'Appliance name must be 80 characters or fewer.'),
  powerWatts: requiredNumber((n) => n
    .min(MIN_POWER_WATTS, `Enter at least ${MIN_POWER_WATTS} watts.`)
    .max(MAX_POWER_WATTS, `Power cannot exceed ${MAX_POWER_WATTS} watts.`)),
  hoursPerDay: requiredNumber((n) => n.min(0, 'Hours must be from 0 to 24.').max(24, 'Hours must be from 0 to 24.')),
  daysInPeriod: requiredNumber((n) => n
    .int('Enter a whole number of days, 1 or more.')
    .positive('Enter a whole number of days, 1 or more.')
    .max(MAX_DAYS_IN_PERIOD, `Days cannot exceed ${MAX_DAYS_IN_PERIOD}.`)),
});

export const settingsSchema = z.object({
  ratePerKwh: requiredNumber((n) => n
    .nonnegative('Rate must be zero or greater.')
    .max(MAX_RATE_PER_KWH, `Rate cannot exceed ${MAX_RATE_PER_KWH}.`)),
  currencyLabel: z.string().trim().regex(/^[A-Za-z]{1,5}$/, 'Currency label must contain 1–5 letters.'),
});

export const thresholdSchema = z.object({
  dailyThresholdKwh: requiredNumber((n) => n
    .nonnegative('Threshold must be zero or greater.')
    .max(MAX_THRESHOLD_KWH, `Threshold cannot exceed ${MAX_THRESHOLD_KWH} kWh.`)),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ApplianceInput = z.infer<typeof applianceSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type ThresholdInput = z.infer<typeof thresholdSchema>;
