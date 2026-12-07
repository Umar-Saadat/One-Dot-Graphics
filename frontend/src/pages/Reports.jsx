import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '@/services/api';
import { money, monthStart, todayInput, errorMessage } from '@/utils/format';
import { useToast } from '@/context/ToastContext';
import { TableSkeleton } from '@/components/common/EmptyState';
import { useAuth } from '@/context/AuthContext';

export default function Reports() {
  const toast = useToast();
  const { seesFinance, can } = useAuth();
  const types = [
    ...(seesFinance ? [['sales', 'Sales'], ['expenses', 'Expenses'], ['profit-loss', 'Profit & Loss']] : []),
    ['orders', 'Orders'],
    ['customers', 'Customers'],
    ['inventory', 'Inventory'],
    ['production', 'Production'],
  ];
  const [type, setType] = useState(seesFinance ? 'sales' : 'orders');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayInput());
  const [group, setGroup] = useState('day');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api.report(type, { from, to, group }).then((response) => setReport(response.data.data)).catch((error) => toast(errorMessage(error), 'error')).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, [type]);

  async function exportFile(format) {
    const response = await api.download(`/reports/${type}`, { from, to, group, format });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${type}-report.${format === 'xlsx' ? 'xlsx' : format}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const rows = report?.rows || [];
  const columns = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div><p className="text-sm font-semibold text-violet-400">Analytics</p><h1 className="text-3xl font-extrabold">Reports</h1></div>
      <div className="flex flex-wrap gap-2">{types.map(([value, label]) => <button key={value} type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${type === value ? 'bg-violet-600 text-white' : 'bg-[var(--card)]'}`} onClick={() => setType(value)}>{label}</button>)}</div>
      <article className="card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">From<input className="field mt-1" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="text-sm">To<input className="field mt-1" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        {(type === 'sales' || type === 'profit-loss') && <label className="text-sm">Group<select className="select mt-1" value={group} onChange={(event) => setGroup(event.target.value)}><option value="day">Daily</option><option value="month">Monthly</option><option value="year">Yearly</option></select></label>}
        <button className="btn btn-primary" type="button" onClick={load}>Generate</button>
        {can('reports.export') && (
          <>
            <button className="btn btn-ghost" type="button" onClick={() => exportFile('csv')}>CSV</button>
            <button className="btn btn-ghost" type="button" onClick={() => exportFile('xlsx')}>Excel</button>
            <button className="btn btn-ghost" type="button" onClick={() => exportFile('pdf')}>PDF</button>
            <button className="btn btn-ghost" type="button" onClick={() => window.print()}>Print</button>
          </>
        )}
      </article>
      {report?.formula && <p className="text-sm text-[var(--muted)]">{report.formula}</p>}
      {report?.summary && (
        <div className="grid gap-3 md:grid-cols-4">
          {Object.entries(report.summary).map(([key, value]) => (
            <article key={key} className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">{key}</p><p className="text-2xl font-extrabold">{typeof value === 'number' && key !== 'orders' && key !== 'customers' && key !== 'items' && key !== 'low' && key !== 'entries' ? money(value) : value}</p></article>
          ))}
        </div>
      )}
      {(type === 'sales' || type === 'profit-loss') && rows.length > 0 && (
        <article className="card h-72 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: '#93a0c2', fontSize: 11 }} />
              <YAxis tick={{ fill: '#93a0c2', fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="revenue" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </article>
      )}
      <article className="card p-4">
        {loading ? <TableSkeleton /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>{rows.map((row, index) => <tr key={index}>{columns.map((column) => <td key={column}>{String(row[column] ?? '')}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
