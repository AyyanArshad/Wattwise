import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Activity, CircleCheck, Info, Save } from 'lucide-react';
import { z } from 'zod';
import { settingsSchema, type SettingsInput } from '../../shared/validation';
import { apiGet, apiMutation, ApiError } from '../services/api';
import type { Settings } from '../types';
import { useToast } from '../context/ToastContext';

export function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const { showToast } = useToast();
  const form = useForm<z.input<typeof settingsSchema>, unknown, SettingsInput>({ resolver: zodResolver(settingsSchema), defaultValues: { ratePerKwh: 0, currencyLabel: 'PKR' } });

  const loadSettings = useCallback(async () => {
    try {
      const result = await apiGet<Settings>('/settings');
      form.reset({ ratePerKwh: result.ratePerKwh == null ? undefined : Number(result.ratePerKwh), currencyLabel: result.currencyLabel });
      setLoadError('');
      setLastSync(new Date().toISOString());
    } catch (cause) { setLoadError(cause instanceof Error ? cause.message : 'Unable to connect to the server.'); }
    finally { setLoading(false); }
  }, [form]);
  useEffect(() => { void loadSettings(); }, [loadSettings]);

  async function save(values: SettingsInput) {
    setLoadError('');
    setSaveError('');
    try {
      const result = await apiMutation<Settings>('put', '/settings', values);
      form.reset({ ratePerKwh: result.ratePerKwh == null ? undefined : Number(result.ratePerKwh), currencyLabel: result.currencyLabel });
      setLastSync(new Date().toISOString());
      showToast('Settings saved successfully.');
    } catch (cause) {
      setSaveError(cause instanceof ApiError ? cause.message : 'Unable to connect to the server.');
    }
  }

  if (loading) return <div className="screen-loader"><span className="spinner" />Loading the latest settings from the server…</div>;
  return <>
    <div className="page-heading"><div><h2>Household settings</h2><p>Set the assumptions used for cost estimates. Saved settings load automatically when this page opens or you refresh the website.</p></div></div>
    {loadError && <div className="sync-banner sync-error" role="alert">{loadError}</div>}
    {saveError && <div className="sync-banner sync-error" role="alert">{saveError}</div>}
    <div className="form-layout">
      <form className="card form-card" onSubmit={form.handleSubmit(save)} noValidate><h3>Electricity estimate assumptions</h3><p className="form-intro">These are user-provided display assumptions, not an official utility tariff.</p>
        <div className="form-grid">
          <div className="field"><label htmlFor="rate-per-kwh">Rate per kWh</label><input id="rate-per-kwh" type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 50" aria-invalid={Boolean(form.formState.errors.ratePerKwh)} {...form.register('ratePerKwh', { setValueAs: (value) => value === '' ? '' : Number(value) })} /><span className="field-hint">The rate is used only to estimate appliance costs.</span>{form.formState.errors.ratePerKwh && <span className="field-error">{form.formState.errors.ratePerKwh.message}</span>}</div>
          <div className="field"><label htmlFor="currency-label">Currency label</label><input id="currency-label" maxLength={5} placeholder="PKR" aria-invalid={Boolean(form.formState.errors.currencyLabel)} {...form.register('currencyLabel')} /><span className="field-hint">1–5 letters, e.g. PKR. Display label only; no conversion is performed.</span>{form.formState.errors.currencyLabel && <span className="field-error">{form.formState.errors.currencyLabel.message}</span>}</div>
        </div>
        <div className="form-actions"><button className="button button-primary" type="submit" disabled={form.formState.isSubmitting || Boolean(loadError)}><Save size={14} />{form.formState.isSubmitting ? 'Saving…' : 'Save Settings'}</button></div>
      </form>
      <aside className="card preview-card"><h3>Connection and refresh</h3><p>Watt-Wise reads your saved data from the server when this page loads or you refresh the website.</p>
        <div className={`sync-banner ${loadError || saveError ? 'sync-error' : lastSync ? 'sync-ok' : 'sync-neutral'}`} style={{ marginTop: 14 }} role="status">{loadError || saveError ? <Info size={15} /> : <Activity size={15} />}{loadError || saveError || (lastSync ? 'Latest data loaded from the server.' : 'Not checked yet.')}</div>
        <div className="preview-value"><span>API connection</span><strong style={{ fontSize: 12 }}>{loadError ? 'Could not load' : saveError ? 'Save failed' : lastSync ? 'Connected' : 'Not checked'}</strong></div>
        <div className="preview-value"><span>Last successful sync</span><strong style={{ fontSize: 11 }}>{lastSync ? new Date(lastSync).toLocaleString() : '—'}</strong></div>
        <div className="disclaimer" style={{ marginTop: 13 }}><CircleCheck size={14} />Appliance and settings records are stored on the Watt-Wise server after successful saves.</div>
      </aside>
    </div>
  </>;
}
