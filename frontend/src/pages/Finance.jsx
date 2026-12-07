import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '@/services/api';
import { money, monthStart, todayInput, errorMessage } from '@/utils/format';
import { useToast } from '@/context/ToastContext';

export default function Finance() {
  const toast = useToast();
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayInput());
  const [report, setReport] = useState(null);

  function load() {
    api.report('profit-loss', { from, to, group: 'month' })
      .then((response) => setReport(response.data.data))
      .catch((error) => toast(errorMessage(error), 'error'));
  }

  useEffect(() => { load(); }, []);

  const summary = report?.summary || {};

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#356AE6]">Accounts</p>
        <h1 className="text-3xl font-extrabold">Profit & revenue</h1>
      </div>
      <article className="card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">From<input className="field mt-1" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="text-sm">To<input className="field mt-1" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <button className="btn btn-primary" type="button" onClick={load}>Update</button>
      </article>
      <section className="grid gap-4 md:grid-cols-3">
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Revenue</p><p className="text-2xl font-extrabold">{money(summary.revenue)}</p></article>
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Expenses</p><p className="text-2xl font-extrabold">{money(summary.expenses)}</p></article>
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Net profit</p><p className="text-2xl font-extrabold">{money(summary.profit)}</p></article>
      </section>
      {report?.formula && <p className="text-sm text-[var(--muted)]">{report.formula}</p>}
      <article className="card h-72 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={report?.rows || []}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
            <XAxis dataKey="period" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="revenue" fill="#356AE6" radius={[6, 6, 0, 0]} />
            <Bar dataKey="expenses" fill="#E9A23B" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </article>
    </div>
  );
}
