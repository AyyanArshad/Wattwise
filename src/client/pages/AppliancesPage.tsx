import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bolt, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { filterAndSortAppliances } from '../../shared/applianceList';
import { applianceSchema, type ApplianceInput } from '../../shared/validation';
import { calculateAppliance, formatCurrency, formatKwh } from '../../shared/energy';
import { apiGet, apiMutation, ApiError } from '../services/api';
import type { Appliance, Settings } from '../types';
import { useToast } from '../context/ToastContext';

export function AppliancesPage() {
  const [records, setRecords] = useState<Appliance[]>([]);
  const [currencyLabel, setCurrencyLabel] = useState('PKR');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'highest' | 'lowest'>('highest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Appliance | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const [result, settings] = await Promise.all([apiGet<Appliance[]>('/appliances'), apiGet<Settings>('/settings')]);
      setRecords(result);
      setCurrencyLabel(settings.currencyLabel);
      setError('');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to connect to the server.';
      setError(message);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const visibleRecords = useMemo(
    () => filterAndSortAppliances(records, search, sortOrder),
    [records, search, sortOrder],
  );

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiMutation<{ deleted: boolean }>('delete', `/appliances/${deleteTarget.id}`);
      setRecords((current) => current.filter((record) => record.id !== deleteTarget.id));
      showToast('Appliance deleted successfully.');
      setDeleteTarget(null);
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'Please try again.', 'error');
    } finally { setDeleting(false); }
  }

  return <>
    <div className="page-heading"><div><h2>Your appliances</h2><p>Track estimated energy from the power rating and daily hours you enter.</p></div><div className="heading-actions"><Link className="button button-primary" to="/appliances/new"><Plus size={16} />Add Appliance</Link></div></div>
    {error && <div className="sync-banner sync-error" role="status">{records.length ? 'Could not refresh. Showing last saved data.' : error}</div>}
    <section className="card table-card" aria-label="Appliances list">
      <div className="table-toolbar"><label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search appliances by name" placeholder="Search appliances…" /></label><label className="field-hint" htmlFor="sort-order">Sort by</label><select id="sort-order" className="select-control" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as 'highest' | 'lowest')}><option value="highest">Highest kWh first</option><option value="lowest">Lowest kWh first</option></select></div>
      {loading ? <div className="chart-empty"><span className="spinner" />&nbsp; Loading appliance records…</div>
        : records.length === 0 ? <div className="empty-state"><div className="empty-icon"><Bolt size={23} /></div><h2>No appliances yet.</h2><p>Start tracking your electricity consumption by adding your first appliance.</p><Link to="/appliances/new" className="button button-primary"><Plus size={15} />Add Appliance</Link></div>
          : visibleRecords.length === 0 ? <div className="empty-state"><h2>No appliances found</h2><p>No saved appliance matches “{search.trim()}”. Clear your search to see the full list.</p><button className="button button-secondary" onClick={() => setSearch('')}>Clear search</button></div>
            : <div className="table-scroll"><table><thead><tr><th>Appliance</th><th>Power</th><th>Hours/day</th><th>Days</th><th>Estimated kWh</th><th>Estimated cost</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
              {visibleRecords.map((record) => <tr key={record.id}><td><div className="appliance-cell"><span className="appliance-icon"><Bolt size={15} /></span>{record.name}</div></td><td>{Number(record.powerWatts).toLocaleString()} W</td><td>{Number(record.hoursPerDay).toLocaleString()} h</td><td>{record.daysInPeriod}</td><td><strong>{formatKwh(record.periodKwh)} kWh</strong></td><td>{formatCurrency(record.estimatedCost, currencyLabel)}</td><td><div className="row-actions"><button className="row-action" aria-label={`Edit ${record.name}`} title="Edit appliance" onClick={() => navigate(`/appliances/${record.id}/edit`)}><Pencil size={15} /></button><button className="row-action delete" aria-label={`Delete ${record.name}`} title="Delete appliance" onClick={() => setDeleteTarget(record)}><Trash2 size={15} /></button></div></td></tr>)}
            </tbody></table></div>}
    </section>
    <div className="disclaimer" style={{ marginTop: 14 }}><span>Every value is an estimate calculated from the assumptions you entered. Appliance rows may cover different numbers of days.</span></div>

    {deleteTarget && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null); }}><section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title"><div className="dialog-icon"><Trash2 size={19} /></div><h2 id="delete-title">Delete {deleteTarget.name}?</h2><p>Delete {deleteTarget.name}? It will be removed from your list and totals. This cannot be undone.</p><div className="dialog-actions"><button className="button button-secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button><button className="button button-danger" disabled={deleting} onClick={() => void confirmDelete()}>{deleting ? 'Deleting…' : 'Yes, Delete'}</button></div></section></div>}
  </>;
}

type ApplianceFormValues = z.input<typeof applianceSchema>;

export function ApplianceEditorPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [serverError, setServerError] = useState('');
  const form = useForm<ApplianceFormValues, unknown, ApplianceInput>({
    resolver: zodResolver(applianceSchema),
    defaultValues: { name: '', powerWatts: 0, hoursPerDay: 0, daysInPeriod: 30 },
  });
  const watched = form.watch();

  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const settingResult = await apiGet<Settings>('/settings');
        if (active) setSettings(settingResult);
        if (id) {
          const record = await apiGet<Appliance>(`/appliances/${id}`);
          if (active) form.reset({ name: record.name, powerWatts: Number(record.powerWatts), hoursPerDay: Number(record.hoursPerDay), daysInPeriod: record.daysInPeriod });
        }
      } catch (cause) {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Unable to connect to the server.');
      } finally { if (active) setLoading(false); }
    }
    void prepare();
    return () => { active = false; };
  }, [id, form]);

  const validPreview = applianceSchema.safeParse(watched);
  const preview = validPreview.success ? calculateAppliance({
    powerWatts: validPreview.data.powerWatts,
    hoursPerDay: validPreview.data.hoursPerDay,
    daysInPeriod: validPreview.data.daysInPeriod,
    ratePerKwh: settings?.ratePerKwh,
  }) : null;

  async function submit(values: ApplianceInput) {
    setServerError('');
    try {
      if (editing && id) {
        await apiMutation<Appliance>('put', `/appliances/${id}`, values);
        showToast('Appliance updated successfully.');
      } else {
        await apiMutation<Appliance>('post', '/appliances', values);
        showToast('Appliance saved successfully.');
      }
      navigate('/appliances');
    } catch (cause) {
      const message = cause instanceof ApiError ? cause.message : 'Unable to connect to the server.';
      setServerError(message);
    }
  }

  if (loading) return <div className="screen-loader"><span className="spinner" />Loading appliance details…</div>;
  if (loadError) return <div className="sync-banner sync-error" role="alert">{loadError} <button className="button button-small button-secondary" onClick={() => navigate('/appliances')}>Return to appliances</button></div>;

  return <>
    <div className="page-heading"><div><h2>{editing ? 'Edit appliance' : 'Add an appliance'}</h2><p>Enter appliance specifications and your typical daily usage to estimate energy consumption.</p></div></div>
    <div className="form-layout">
      <form className="card form-card" onSubmit={form.handleSubmit(submit)} noValidate>
        <h3>Appliance details</h3><p className="form-intro">These values are user-provided assumptions; real consumption can vary.</p>
        {serverError && <div className="form-error" role="alert" style={{ marginBottom: 15 }}>{serverError}</div>}
        <div className="form-grid">
          <div className="field field-full"><label htmlFor="appliance-name">Appliance name</label><input id="appliance-name" placeholder="e.g. Ceiling fan" aria-invalid={Boolean(form.formState.errors.name)} {...form.register('name')} />{form.formState.errors.name && <span className="field-error">{form.formState.errors.name.message}</span>}</div>
          <div className="field"><label htmlFor="power-watts">Power rating (watts)</label><input id="power-watts" type="number" min="0.001" step="any" inputMode="decimal" placeholder="e.g. 75" aria-invalid={Boolean(form.formState.errors.powerWatts)} {...form.register('powerWatts')} /><span className="field-hint">Use the appliance label or manual when available.</span>{form.formState.errors.powerWatts && <span className="field-error">{form.formState.errors.powerWatts.message}</span>}</div>
          <div className="field"><label htmlFor="hours-per-day">Hours per day</label><input id="hours-per-day" type="number" min="0" max="24" step="any" inputMode="decimal" placeholder="e.g. 8" aria-invalid={Boolean(form.formState.errors.hoursPerDay)} {...form.register('hoursPerDay')} /><span className="field-hint">Enter a typical estimate from 0 to 24 hours.</span>{form.formState.errors.hoursPerDay && <span className="field-error">{form.formState.errors.hoursPerDay.message}</span>}</div>
          <div className="field"><label htmlFor="days-in-period">Days in estimate period</label><input id="days-in-period" type="number" min="1" step="1" inputMode="numeric" placeholder="30" aria-invalid={Boolean(form.formState.errors.daysInPeriod)} {...form.register('daysInPeriod')} /><span className="field-hint">This appliance's estimate period, in whole days.</span>{form.formState.errors.daysInPeriod && <span className="field-error">{form.formState.errors.daysInPeriod.message}</span>}</div>
        </div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => navigate('/appliances')}>Cancel</button><button type="submit" className="button button-primary" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Save appliance'}</button></div>
      </form>
      <aside className="card preview-card"><h3>Estimate preview</h3><p>Updates when all entered values are valid.</p>
        <div className="preview-value"><span>Daily energy</span><strong>{preview ? `${formatKwh(preview.dailyKwh)} kWh` : '—'}</strong></div>
        <div className="preview-value"><span>Period energy</span><strong>{preview ? `${formatKwh(preview.periodKwh)} kWh` : '—'}</strong></div>
        <div className="preview-value"><span>Estimated cost</span><strong>{preview ? formatCurrency(preview.estimatedCost, settings?.currencyLabel ?? 'PKR') : '—'}</strong></div>
        <div className="preview-rate">Configured rate: {settings?.ratePerKwh == null ? 'Not set — cost is unavailable' : `${settings.currencyLabel} ${settings.ratePerKwh} per kWh`}</div>
        <div className="disclaimer" style={{ marginTop: 14 }}>This preview is an estimate, not a measured reading or official bill.</div>
      </aside>
    </div>
  </>;
}
