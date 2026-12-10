import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Info } from 'lucide-react';
import { apiGet } from '../services/api';
import { formatCurrency, formatKwh, calculateDailyKwh } from '../../shared/energy';
import type { ReportsSummary } from '../types';
import { useToast } from '../context/ToastContext';

const colors = ['#2563eb', '#14b8a6', '#79a6eb', '#64b8a8', '#8c9aaa', '#52a2c5', '#b2a56c'];

export function ReportsPage() {
  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { showToast } = useToast();
  const load = useCallback(async () => {
    try { setReport(await apiGet<ReportsSummary>('/reports/summary')); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to connect to the server.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="screen-loader"><span className="spinner" />Preparing your report…</div>;
  if (!report) return <div className="card empty-state"><h2>Report unavailable</h2><p>{error}</p><button className="button button-primary" onClick={() => { setLoading(true); void load(); }}>Try again</button></div>;

  const reportData = report;
  const chartData = report.appliances.map((appliance) => ({
    id: appliance.id,
    name: appliance.name,
    referenceKwh: Number(calculateDailyKwh(appliance.powerWatts, appliance.hoursPerDay).mul(report.referenceDays)),
  })).sort((a, b) => b.referenceKwh - a.referenceKwh || a.name.localeCompare(b.name));
  const totalRef = Number(report.referenceKwh);

  function saveTextSummary() {
    try {
      const lines = [
        'WATT-WISE — HOUSEHOLD ENERGY ESTIMATE',
        `Generated: ${new Date().toLocaleString()}`,
        '',
        'APPLIANCE ESTIMATES',
        ...reportData.appliances.map((item) => `${item.name}\n  Power: ${item.powerWatts} W\n  Hours/day: ${item.hoursPerDay}\n  Days in period: ${item.daysInPeriod}\n  Estimated energy: ${formatKwh(item.periodKwh)} kWh\n  Estimated cost: ${formatCurrency(item.estimatedCost, reportData.currencyLabel)}`),
        '',
        `Sum of appliance period estimates: ${formatKwh(reportData.totalRecordPeriodKwh)} kWh${reportData.hasMixedPeriods ? ' (records cover different durations; this sum is not one common-time period)' : ''}`,
        `Estimated cost for listed appliance periods: ${formatCurrency(reportData.totalRecordCost, reportData.currencyLabel)}`,
        `${reportData.referenceDays}-day normalized household estimate: ${formatKwh(reportData.referenceKwh)} kWh`,
        `Estimated ${reportData.referenceDays}-day cost: ${formatCurrency(reportData.referenceCost, reportData.currencyLabel)}`,
        `Daily estimated baseline: ${formatKwh(reportData.referenceDailyKwh)} kWh`,
        `Configured rate: ${reportData.ratePerKwh == null ? 'Not set' : `${reportData.currencyLabel} ${reportData.ratePerKwh} per kWh`}`,
        `Currency display label: ${reportData.currencyLabel}`,
        `Daily threshold: ${reportData.dailyThresholdKwh == null ? 'Not set' : `${reportData.dailyThresholdKwh} kWh`}`,
        '',
        'ASSUMPTIONS',
        'Daily energy (kWh) = power (W) × hours per day ÷ 1,000.',
        'Period energy = daily energy × the appliance estimate-period days entered by the user.',
        'The normalized household reference assumes the entered daily use remains constant for 30 days.',
        'Costs are approximate estimates using the user-configured rate and are not official tariff or bill calculations.',
        '',
        'DISCLAIMER',
        'All values are estimates from user-provided assumptions. They are not measured meter readings, a utility bill, or an official tariff calculation.',
      ];
      const file = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'watt-wise-estimate-summary.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Text summary saved.');
    } catch {
      showToast('Could not save the text summary. Please try again.', 'error');
    }
  }

  return <>
    <div className="page-heading"><div><h2>Consumption report</h2><p>A transparent breakdown of your appliance estimates and their assumptions.</p></div><div className="heading-actions"><button className="button button-primary" onClick={saveTextSummary}><Download size={15} />Save Text Summary</button></div></div>
    <div className="summary-callout"><Info size={17} /><span>{report.assumptions}</span></div>
    <div className="assumptions-grid"><div className="card assumption-card"><span>Rate per kWh</span><strong>{report.ratePerKwh == null ? 'Not set' : `${report.currencyLabel} ${report.ratePerKwh}`}</strong></div><div className="card assumption-card"><span>Currency label</span><strong>{report.currencyLabel}</strong></div><div className="card assumption-card"><span>Reference period</span><strong>{report.referenceDays} days · estimated</strong></div></div>
    {report.hasMixedPeriods && <div className="sync-banner sync-neutral"><Info size={15} />Appliance entries cover different numbers of days. The table total sums those entered estimates; use the normalized 30-day value below for a like-for-like household comparison.</div>}
    {error && <div className="sync-banner sync-error">Showing the most recently loaded report; refresh when the server is reachable.</div>}

    <section className="split-grid" aria-label="Consumption charts">
      <article className="card report-chart-card"><div className="card-title"><div><h3>30-day appliance comparison</h3><p>Projected from each appliance's daily estimate</p></div></div>{chartData.length === 0 ? <div className="chart-empty">No appliance estimates to chart.</div> : <div className="report-chart" role="img" aria-label="Appliance estimated 30-day kWh comparison"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 14, left: 2, bottom: 4 }} barCategoryGap={12}><CartesianGrid horizontal={false} stroke="#edf1f5" /><XAxis type="number" tick={{ fill: '#8b99a7', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="name" width={90} tick={{ fill: '#627589', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [`${formatKwh(String(value))} kWh`, '30-day estimate']} /><Bar dataKey="referenceKwh" radius={[0, 6, 6, 0]} maxBarSize={19}>{chartData.map((_item, index) => <Cell key={index} fill={colors[index % colors.length]} />)}</Bar></BarChart></ResponsiveContainer></div>}</article>
      <article className="card report-chart-card"><div className="card-title"><div><h3>Share of 30-day estimate</h3><p>Appliance contribution to normalized use</p></div></div>{chartData.length === 0 || totalRef === 0 ? <div className="chart-empty">A share chart appears when estimated consumption is above zero.</div> : <div className="report-chart" role="img" aria-label="Donut chart of appliance shares of estimated 30-day energy"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="referenceKwh" nameKey="name" innerRadius={61} outerRadius={93} paddingAngle={2} stroke="#fff" strokeWidth={3}>{chartData.map((_item, index) => <Cell key={index} fill={colors[index % colors.length]} />)}</Pie><Tooltip formatter={(value) => [`${formatKwh(String(value))} kWh`, '30-day estimate']} /></PieChart></ResponsiveContainer></div>}</article>
    </section>

    <section className="card table-card" aria-label="Appliance estimate report"><div className="table-toolbar"><div><strong style={{ color: '#2b435b', fontSize: 12 }}>Appliance breakdown</strong><div className="field-hint" style={{ marginTop: 4 }}>Each appliance's period is the value you entered.</div></div></div>
      {report.appliances.length === 0 ? <div className="empty-state"><h2>No report data yet</h2><p>Add appliances to create a household estimate report.</p></div> : <div className="table-scroll"><table><thead><tr><th>Appliance</th><th>Power (W)</th><th>Hours/day</th><th>Days</th><th>Estimated kWh</th><th>Estimated cost</th></tr></thead><tbody>{report.appliances.map((item) => <tr key={item.id}><td><strong style={{ color: '#243e56' }}>{item.name}</strong></td><td>{Number(item.powerWatts).toLocaleString()}</td><td>{Number(item.hoursPerDay).toLocaleString()}</td><td>{item.daysInPeriod}</td><td>{formatKwh(item.periodKwh)} kWh</td><td>{formatCurrency(item.estimatedCost, report.currencyLabel)}</td></tr>)}<tr className="table-total"><td>Total of entered periods</td><td>—</td><td>—</td><td>—</td><td>{formatKwh(report.totalRecordPeriodKwh)} kWh</td><td>{formatCurrency(report.totalRecordCost, report.currencyLabel)}</td></tr></tbody></table></div>}
    </section>

    <section className="card card-pad" style={{ marginTop: 15 }}><div className="card-title"><div><h3>30-day household comparison</h3><p>Common reference period for household threshold status</p></div><span className={`status-label ${report.threshold.status === 'within-limit' ? 'status-ok' : report.threshold.status === 'limit-reached' ? 'status-warning' : 'status-neutral'}`}>{report.threshold.status === 'within-limit' ? 'Within Limit' : report.threshold.status === 'limit-reached' ? 'Limit Reached' : 'No Threshold Set'}</span></div><div className="threshold-summary-grid"><div className="card threshold-summary-card"><span>30-day estimated use</span><strong>{formatKwh(report.referenceKwh)} kWh</strong></div><div className="card threshold-summary-card"><span>30-day threshold</span><strong>{report.threshold.thresholdKwh == null ? 'Not set' : `${formatKwh(report.threshold.thresholdKwh)} kWh`}</strong></div><div className="card threshold-summary-card"><span>{report.threshold.status === 'limit-reached' ? 'Amount exceeded' : 'Remaining allowance'}</span><strong>{report.threshold.status === 'no-threshold' ? '—' : `${formatKwh(report.threshold.status === 'limit-reached' ? report.threshold.exceededKwh ?? '0' : report.threshold.remainingKwh ?? '0')} kWh`}</strong></div></div><div className="disclaimer"><Info size={14} />The daily estimate is assumed constant for the reference period. This is not a historical usage trend or measured consumption.</div></section>
  </>;
}
