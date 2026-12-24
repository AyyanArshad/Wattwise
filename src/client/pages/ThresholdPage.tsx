import { useCallback, useEffect, useState } from 'react';
import { CircleGauge, Info, Save, Trash2 } from 'lucide-react';
import { apiGet, apiMutation } from '../services/api';
import type { DashboardSummary, Settings } from '../types';
import { formatKwh } from '../../shared/energy';
import { MAX_THRESHOLD_KWH } from '../../shared/validation';
import { useToast } from '../context/ToastContext';

export function ThresholdPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  const load = useCallback(async () => {
    try {
      const [nextSettings, nextSummary] = await Promise.all([apiGet<Settings>('/settings'), apiGet<DashboardSummary>('/dashboard/summary')]);
      setSettings(nextSettings);
      setSummary(nextSummary);
      setValue(nextSettings.dailyThresholdKwh ?? '');
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to connect to the server.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const parsed = value.trim() === '' ? null : Number(value);
  const invalid = value.trim() !== '' && (!Number.isFinite(parsed) || parsed! < 0 || parsed! > MAX_THRESHOLD_KWH);
  const weekly = parsed === null || invalid ? null : parsed * 7;
  const monthly = parsed === null || invalid ? null : parsed * 30;

  async function save() {
    if (invalid) { setError(`Enter a daily threshold from 0 to ${MAX_THRESHOLD_KWH}.`); return; }
    setSaving(true);
    setError('');
    try {
      const result = parsed === null
        ? await apiMutation<Settings>('delete', '/threshold')
        : await apiMutation<Settings>('put', '/threshold', { dailyThresholdKwh: parsed });
      setSettings(result);
      setValue(result.dailyThresholdKwh ?? '');
      setSummary(await apiGet<DashboardSummary>('/dashboard/summary'));
      showToast(parsed === null ? 'Threshold cleared.' : 'Threshold saved successfully.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Please try again.'); }
    finally { setSaving(false); }
  }

  async function clear() {
    setSaving(true);
    setError('');
    try {
      const result = await apiMutation<Settings>('delete', '/threshold');
      setSettings(result);
      setValue('');
      setSummary(await apiGet<DashboardSummary>('/dashboard/summary'));
      showToast('Threshold cleared.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Please try again.'); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="screen-loader"><span className="spinner" />Loading threshold settings…</div>;
  const threshold = summary?.threshold;
  const statusText = threshold?.status === 'within-limit' ? 'Within Limit' : threshold?.status === 'limit-reached' ? 'Limit Reached' : 'No Threshold Set';
  const pct = threshold?.percentageUsed;
  return <>
    <div className="page-heading"><div><h2>Consumption threshold</h2><p>Set a daily estimated energy allowance for a consistent household comparison.</p></div></div>
    {error && <div className="form-error" role="alert" style={{ marginBottom: 15 }}>{error}</div>}
    <div className="form-layout">
      <section className="card form-card"><h3>Daily threshold</h3><p className="form-intro">The threshold is a planning reference only. It does not control appliances or use meter data.</p>
        <div className="field"><label htmlFor="daily-threshold">Daily energy threshold (kWh)</label><input id="daily-threshold" type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 8.5" value={value} aria-invalid={invalid} onChange={(event) => setValue(event.target.value)} /><span className="field-hint">Enter zero or a positive decimal. Leave blank to disable the threshold.</span>{invalid && <span className="field-error">Threshold must be from 0 to {MAX_THRESHOLD_KWH}.</span>}</div>
        <div className="threshold-summary-grid"><div className="card threshold-summary-card"><span>Weekly threshold</span><strong>{weekly == null ? '—' : `${formatKwh(weekly)} kWh`}</strong></div><div className="card threshold-summary-card"><span>Monthly estimate (30 days)</span><strong>{monthly == null ? '—' : `${formatKwh(monthly)} kWh`}</strong></div></div>
        <div className="form-actions"><button className="button button-secondary" disabled={saving || !settings?.dailyThresholdKwh} onClick={() => void clear()}><Trash2 size={14} />Clear Threshold</button><button className="button button-primary" disabled={saving || invalid} onClick={() => void save()}><Save size={14} />{saving ? 'Saving…' : 'Save Threshold'}</button></div>
      </section>
      <aside className="card preview-card"><h3>Household usage comparison</h3><p>Estimated daily use projected over a common 30-day reference.</p>
        <div className="preview-value"><span>Estimated household use</span><strong>{summary ? `${formatKwh(summary.referenceEstimatedKwh)} kWh` : '—'}</strong></div>
        <div className="preview-value"><span>Applicable threshold</span><strong>{summary?.threshold.thresholdKwh == null ? 'Not set' : `${formatKwh(summary.threshold.thresholdKwh)} kWh`}</strong></div>
        <div style={{ marginTop: 14 }}><span className={`status-label ${threshold?.status === 'within-limit' ? 'status-ok' : threshold?.status === 'limit-reached' ? 'status-warning' : 'status-neutral'}`}><CircleGauge size={14} />{statusText}</span></div>
        {threshold?.status !== 'no-threshold' && <div className="threshold-progress"><div className="progress-track" aria-label={pct == null ? 'Threshold is zero; usage percentage unavailable' : `${pct}% of threshold used`}><div className={`progress-fill ${threshold?.status === 'limit-reached' ? 'warning' : ''}`} style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} /></div><div className="chart-note" style={{ marginTop: 8 }}>{pct == null ? 'A zero threshold has no percentage to calculate.' : `${Math.round(pct)}% of threshold used`}</div></div>}
        <div className="disclaimer" style={{ marginTop: 16 }}><Info size={14} />An appliance’s daily baseline is assumed constant. Appliance records with different estimate periods are normalized before threshold comparison.</div>
      </aside>
    </div>
  </>;
}
