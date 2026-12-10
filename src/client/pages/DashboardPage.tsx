import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, ArrowRight, Bolt, CircleGauge, Info, Plus, RefreshCw, Settings, ChartNoAxesCombined, HousePlug } from 'lucide-react';
import { apiGet, apiMutation } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DashboardSummary } from '../types';
import { formatCurrency, formatKwh } from '../../shared/energy';

const chartColors = ['#2563eb', '#14b8a6', '#7c9eee', '#4eb8a8', '#8b9aad', '#59a6ca'];

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const refresh = useCallback(async (showMessage = false) => {
    setSyncing(true);
    setSyncError('');
    try {
      const result = await apiMutation<{ status: string; syncedAt: string }>('post', '/sync');
      const latest = await apiGet<DashboardSummary>('/dashboard/summary');
      setSummary(latest);
      setLastSync(result.syncedAt);
      if (showMessage) showToast('Household estimates synchronized with the server.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not synchronize. Showing last saved data.';
      setSyncError(message === 'Unable to connect to the server.' ? 'Could not synchronize. Showing last saved data.' : message);
      if (showMessage) showToast('Could not synchronize. Showing last saved data.', 'error');
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void refresh(); }, [refresh]);

  const statusLabel = summary?.threshold.status === 'within-limit' ? 'Within Limit' : summary?.threshold.status === 'limit-reached' ? 'Limit Reached' : 'No Threshold Set';
  const usedPercent = summary?.threshold.percentageUsed;
  const ringStyle = {
    '--ring-progress': `${Math.min(100, Math.max(0, usedPercent ?? 0))}%`,
    '--ring-color': summary?.threshold.status === 'limit-reached' ? '#e3a23b' : '#14b8a6',
  } as CSSProperties;

  if (loading) return <div className="screen-loader"><span className="spinner" />Loading your household estimate…</div>;
  if (!summary && syncError) return <div className="card empty-state"><div className="empty-icon"><Activity size={23} /></div><h2>Unable to reach Watt-Wise</h2><p>{syncError}</p><button className="button button-primary" onClick={() => void refresh()}><RefreshCw size={15} />Try again</button></div>;
  if (!summary) return <div className="card empty-state"><h2>Household estimate unavailable</h2><button className="button button-primary" onClick={() => void refresh()}>Try again</button></div>;

  return <>
    <div className="page-heading"><div><h2>Welcome back{user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}!</h2><p>Here's an overview of your household energy consumption.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={() => void refresh(true)} disabled={syncing}><RefreshCw size={15} className={syncing ? 'spin-icon' : ''} />{syncing ? 'Syncing…' : 'Sync now'}</button></div></div>
    <div className="assumption-strip"><div className="assumption-item"><strong>Estimate period</strong><span>{summary.referenceDays}-day reference</span></div><span className="assumption-separator">|</span><div className="assumption-item"><strong>Rate</strong><span>{summary.ratePerKwh == null ? 'Not set' : `${summary.currencyLabel} ${summary.ratePerKwh}/kWh`}</span></div><span className="assumption-separator">|</span><div className="assumption-item"><strong>Currency</strong><span>{summary.currencyLabel}</span></div><span className="assumption-separator">|</span><div className="assumption-item"><span>{summary.estimateDisclaimer}</span></div></div>
    {syncError && <div className="sync-banner sync-error" role="status"><AlertTriangle size={15} />{syncError} Saved values remain visible and may be outdated.</div>}
    {!syncError && <div className="sync-banner sync-ok" role="status"><span className="status-dot" />{syncing ? 'Syncing with the server…' : 'Synced'}{lastSync && !syncing && <span> · Last successful sync {new Date(lastSync).toLocaleString()}</span>}</div>}

    <section className="metric-grid" aria-label="Household summary">
      <article className="card metric-card"><div className="metric-card-head"><span className="metric-label">Total Energy Consumption</span><span className="metric-icon"><Bolt size={17} /></span></div><div className="metric-value">{formatKwh(summary.referenceEstimatedKwh)}<span className="metric-unit">kWh</span></div><div className="metric-foot">Estimated over {summary.referenceDays} days</div></article>
      <article className="card metric-card"><div className="metric-card-head"><span className="metric-label">Estimated Electricity Cost</span><span className="metric-icon teal"><ChartNoAxesCombined size={17} /></span></div><div className="metric-value" style={{ fontSize: 'clamp(22px,2.6vw,30px)' }}>{formatCurrency(summary.estimatedCost, summary.currencyLabel)}</div><div className="metric-foot">{summary.ratePerKwh == null ? 'Add a rate in Settings to estimate cost' : `At ${summary.currencyLabel} ${summary.ratePerKwh} per kWh`}</div></article>
      <article className="card metric-card"><div className="metric-card-head"><span className="metric-label">Total Appliances</span><span className="metric-icon gold"><HousePlug size={17} /></span></div><div className="metric-value">{summary.totalAppliances}<span className="metric-unit">saved</span></div><div className="metric-foot">Based on records in your household</div></article>
    </section>

    <section className="dashboard-grid">
      <article className="card chart-card"><div className="card-title"><div><h3>Appliance consumption comparison</h3><p>Estimated kWh, normalized to a 30-day reference</p></div><button className="icon-button" aria-label="View all appliances" onClick={() => navigate('/appliances')}><ArrowRight size={17} /></button></div>
        {summary.appliances.length === 0 ? <div className="chart-empty">Add appliances to see your estimated energy comparison.</div> : <div className="chart-wrap" role="img" aria-label="Horizontal bar chart of estimated 30-day kWh consumption by appliance"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.appliances} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }} barCategoryGap={11} onClick={(event) => { const id = (event?.activePayload?.[0]?.payload as { id?: string } | undefined)?.id; if (id) navigate(`/appliances/${id}/edit`); }}>
          <CartesianGrid horizontal={false} stroke="#edf1f5" />
          <XAxis type="number" tick={{ fill: '#8b99a7', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}`} />
          <YAxis type="category" dataKey="name" width={94} tick={{ fill: '#627589', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: '#f4f8fc' }} formatter={(value) => [`${formatKwh(String(value))} kWh`, '30-day estimate']} />
          <Bar dataKey="referenceKwh" radius={[0, 6, 6, 0]} maxBarSize={19} cursor="pointer">{summary.appliances.map((_item, index) => <Cell key={index} fill={chartColors[index % chartColors.length]} />)}</Bar>
        </BarChart></ResponsiveContainer></div>}
        <div className="chart-note">Estimates assume the daily appliance usage you entered stays constant.</div>
      </article>

      <article className="card threshold-card"><div className="card-title"><div><h3>Daily threshold status</h3><p>Compared consistently over 30 days</p></div><button className="icon-button" aria-label="Configure threshold" onClick={() => navigate('/threshold')}><CircleGauge size={17} /></button></div>
        <div><span className={`status-label ${summary.threshold.status === 'within-limit' ? 'status-ok' : summary.threshold.status === 'limit-reached' ? 'status-warning' : 'status-neutral'}`}><span className="status-dot" style={{ background: summary.threshold.status === 'limit-reached' ? '#e3a23b' : summary.threshold.status === 'no-threshold' ? '#94a3b8' : '#14b8a6' }} />{statusLabel}</span></div>
        <div className="threshold-ring" style={ringStyle}><div className="threshold-ring-content"><strong>{usedPercent == null ? '—' : `${Math.round(usedPercent)}%`}</strong><span>{usedPercent == null ? 'no percentage' : 'of monthly limit'}</span></div></div>
        <div className="threshold-details"><div><span>30-day estimate</span><strong>{formatKwh(summary.referenceEstimatedKwh)} kWh</strong></div><div><span>30-day threshold</span><strong>{summary.threshold.thresholdKwh == null ? 'Not set' : `${formatKwh(summary.threshold.thresholdKwh)} kWh`}</strong></div></div>
        {summary.threshold.status !== 'no-threshold' && <div className="threshold-progress"><div className="progress-track" aria-label={`${usedPercent == null ? 'Threshold is zero; percentage unavailable' : `${usedPercent}% of threshold used`}`}><div className={`progress-fill ${summary.threshold.status === 'limit-reached' ? 'warning' : ''}`} style={{ width: `${Math.min(100, Math.max(0, usedPercent ?? 0))}%` }} /></div><div className="chart-note" style={{ marginTop: 7 }}>{summary.threshold.status === 'within-limit' ? `${formatKwh(summary.threshold.remainingKwh ?? '0')} kWh remaining` : summary.threshold.thresholdKwh === '0' ? 'The configured threshold is zero.' : `${formatKwh(summary.threshold.exceededKwh ?? '0')} kWh above the limit`}</div></div>}
      </article>
    </section>

    {summary.totalAppliances === 0 && <div className="summary-callout"><Info size={17} /><span><strong>No appliances yet.</strong> Start tracking your electricity consumption by adding your first appliance.</span><button className="button button-primary button-small" onClick={() => navigate('/appliances/new')}><Plus size={14} />Add Appliance</button></div>}
    <section className="quick-grid" aria-label="Quick actions">
      <button className="quick-action" onClick={() => navigate('/appliances/new')}><span className="quick-action-icon"><Plus size={17} /></span><span>Add Appliance</span></button>
      <button className="quick-action" onClick={() => navigate('/appliances')}><span className="quick-action-icon"><Bolt size={17} /></span><span>View Appliances</span></button>
      <button className="quick-action" onClick={() => navigate('/reports')}><span className="quick-action-icon"><ChartNoAxesCombined size={17} /></span><span>View Reports</span></button>
      <button className="quick-action" onClick={() => navigate('/threshold')}><span className="quick-action-icon"><Settings size={17} /></span><span>Configure Threshold</span></button>
    </section>
  </>;
}
