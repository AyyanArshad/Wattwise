import { z } from 'zod';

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
  powerWatts: z.coerce.number().finite().positive('Enter power in watts greater than 0.'),
  hoursPerDay: z.coerce.number().finite().min(0, 'Hours must be from 0 to 24.').max(24, 'Hours must be from 0 to 24.'),
  daysInPeriod: z.coerce.number().int('Enter a whole number of days, 1 or more.').positive('Enter a whole number of days, 1 or more.'),
});

export const settingsSchema = z.object({
  ratePerKwh: z.preprocess((value) => value === '' || value === null ? undefined : value, z.coerce.number().finite('Please enter a valid rate.').nonnegative('Rate must be zero or greater.')),
  currencyLabel: z.string().trim().regex(/^[A-Za-z]{1,5}$/, 'Currency label must contain 1–5 letters.'),
});

export const thresholdSchema = z.object({
  dailyThresholdKwh: z.union([z.literal(''), z.coerce.number().finite().nonnegative('Threshold must be zero or greater.')]),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ApplianceInput = z.infer<typeof applianceSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type ThresholdInput = z.infer<typeof thresholdSchema>;
