export interface Appliance {
  id: string;
  name: string;
  powerWatts: string;
  hoursPerDay: string;
  daysInPeriod: number;
  dailyKwh: string;
  periodKwh: string;
  estimatedCost: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ThresholdSummary {
  status: 'no-threshold' | 'within-limit' | 'limit-reached';
  thresholdKwh: string | null;
  remainingKwh: string | null;
  exceededKwh: string | null;
  percentageUsed: number | null;
}

export interface DashboardSummary {
  totalAppliances: number;
  dailyEstimatedKwh: string;
  referenceDays: number;
  referenceEstimatedKwh: string;
  estimatedCost: string | null;
  ratePerKwh: string | null;
  currencyLabel: string;
  dailyThresholdKwh: string | null;
  threshold: ThresholdSummary;
  appliances: Array<{ id: string; name: string; dailyKwh: string; periodKwh: string; referenceKwh: string; estimatedCost: string | null }>;
  estimateDisclaimer: string;
}

export interface Settings {
  id: string;
  userId: string;
  ratePerKwh: string | null;
  currencyLabel: string;
  dailyThresholdKwh: string | null;
  updatedAt: string;
}

export interface ReportsSummary {
  appliances: Appliance[];
  totalAppliances: number;
  totalRecordPeriodKwh: string;
  totalRecordCost: string | null;
  hasMixedPeriods: boolean;
  referenceDays: number;
  referenceDailyKwh: string;
  referenceKwh: string;
  referenceCost: string | null;
  ratePerKwh: string | null;
  currencyLabel: string;
  dailyThresholdKwh: string | null;
  threshold: ThresholdSummary;
  assumptions: string;
}
