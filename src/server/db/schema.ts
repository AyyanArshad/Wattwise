import {
  decimal,
  index,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { PASSWORD_HASH_COLUMN_LENGTH } from '../security/password';

export const users = mysqlTable('users', {
  id: varchar('id', { length: 36 }).primaryKey(),
  fullName: varchar('full_name', { length: 100 }).notNull(),
  username: varchar('username', { length: 32 }).notNull(),
  usernameNormalized: varchar('username_normalized', { length: 32 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 24 }).notNull(),
  passwordHash: varchar('password_hash', { length: PASSWORD_HASH_COLUMN_LENGTH }).notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date' }).defaultNow().onUpdateNow().notNull(),
}, (table) => [
  uniqueIndex('users_username_normalized_uq').on(table.usernameNormalized),
]);

export const sessions = mysqlTable('sessions', {
  id: varchar('id', { length: 36 }).primaryKey(),
  userId: varchar('user_id', { length: 36 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  expiresAt: timestamp('expires_at', { mode: 'date' }).notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('sessions_token_hash_uq').on(table.tokenHash),
  index('sessions_user_id_idx').on(table.userId),
  index('sessions_expiry_idx').on(table.expiresAt),
]);

export const appliances = mysqlTable('appliances', {
  id: varchar('id', { length: 36 }).primaryKey(),
  userId: varchar('user_id', { length: 36 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 80 }).notNull(),
  nameNormalized: varchar('name_normalized', { length: 160 }).notNull(),
  powerWatts: decimal('power_watts', { precision: 12, scale: 3 }).notNull(),
  hoursPerDay: decimal('hours_per_day', { precision: 5, scale: 2 }).notNull(),
  daysInPeriod: decimal('days_in_period', { precision: 8, scale: 0 }).notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date' }).defaultNow().onUpdateNow().notNull(),
}, (table) => [
  uniqueIndex('appliances_user_name_normalized_uq').on(table.userId, table.nameNormalized),
  index('appliances_user_id_idx').on(table.userId),
]);

export const userSettings = mysqlTable('user_settings', {
  id: varchar('id', { length: 36 }).primaryKey(),
  userId: varchar('user_id', { length: 36 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  ratePerKwh: decimal('rate_per_kwh', { precision: 12, scale: 4 }),
  currencyLabel: varchar('currency_label', { length: 5 }).default('PKR').notNull(),
  dailyThresholdKwh: decimal('daily_threshold_kwh', { precision: 12, scale: 4 }),
  updatedAt: timestamp('updated_at', { mode: 'date' }).defaultNow().onUpdateNow().notNull(),
}, (table) => [
  uniqueIndex('user_settings_user_id_uq').on(table.userId),
]);
