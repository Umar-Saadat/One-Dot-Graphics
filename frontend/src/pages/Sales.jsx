import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/services/api';
import { money, monthStart, todayInput } from '@/utils/format';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/context/AuthContext';

export default function Sales() {
  const { seesFinance } = useAuth();
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayInput());
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api.orders({ limit: 50, page: 1 }).then((response) => setRows(response.data.data || []));
    if (seesFinance) {
      api.report('sales', { from, to, group: 'day' }).then((response) => setSummary(response.data.data.summary)).catch(() => setSummary(null));
    }
  }, [from, to, seesFinance]);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#356AE6]">Revenue</p>
        <h1 className="text-3xl font-extrabold">Sales</h1>
        <p className="text-sm text-[var(--muted)]">Sales are the orders already stored for customers. They are not counted a second time as invoices.</p>
      </div>
      {seesFinance && (
        <article className="card flex flex-wrap items-end gap-3 p-4">
          <label className="text-sm">From<input className="field mt-1" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label className="text-sm">To<input className="field mt-1" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          {summary && <p className="text-sm font-semibold">Period revenue {money(summary.revenue)} · Orders {summary.orders}</p>}
        </article>
      )}
      <article className="card p-4">
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
            <tbody>
              {rows.map((order) => (
                <tr key={order.id}>
                  <td><Link className="font-semibold text-[#356AE6]" to={`/orders/${order.id}`}>{order.order_no}</Link></td>
                  <td>{order.customer_name}</td>
                  <td><StatusBadge value={order.status} /></td>
                  <td>{money(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
