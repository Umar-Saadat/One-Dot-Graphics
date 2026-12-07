import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const [order, setOrder] = useState(null);

  function load() { api.order(id).then((response) => setOrder(response.data.data)); }
  useEffect(() => { load(); }, [id]);

  async function makeInvoice() {
    try {
      const response = await api.invoiceFromOrder(id);
      toast('Invoice created.');
      navigate(`/invoices/${response.data.data.id}`);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  if (!order) return <div className="card h-40 animate-pulse" />;
  return (
    <div className="space-y-4">
      <Link to="/orders" className="text-sm font-bold text-violet-400">← Orders</Link>
      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-[var(--muted)]">{order.order_no}</p>
            <h1 className="text-3xl font-extrabold">{order.customer_name}</h1>
            <p className="text-[var(--muted)]">{order.customer_company || order.customer_phone}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge value={order.status} />
            <StatusBadge value={order.priority} />
            {can('invoices.create') && !order.invoice && <button className="btn btn-primary" type="button" onClick={makeInvoice}>Create invoice</button>}
            {order.invoice && <Link className="btn btn-soft" to={`/invoices/${order.invoice.id}`}>{order.invoice.invoice_no}</Link>}
          </div>
        </div>
        <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
          <p><span className="block text-[var(--muted)]">Deadline</span>{formatDate(order.deadline)}</p>
          <p><span className="block text-[var(--muted)]">Total</span>{money(order.total, 2)}</p>
          <p><span className="block text-[var(--muted)]">Tax / discount</span>{money(order.tax, 2)} / {money(order.discount, 2)}</p>
        </div>
        {order.design_instructions && <p className="mt-4 rounded-2xl bg-[var(--input)] p-3 text-sm">{order.design_instructions}</p>}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="card p-4">
          <h2 className="mb-3 font-extrabold">Print lines</h2>
          <table className="data"><thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>{order.items.map((item) => <tr key={item.id}><td>{item.description}</td><td>{item.quantity}</td><td>{money(item.unit_price, 2)}</td><td>{money(item.total, 2)}</td></tr>)}</tbody>
          </table>
        </article>
        <article className="card p-4">
          <h2 className="mb-3 font-extrabold">Printing jobs</h2>
          {order.jobs.length === 0 ? <p className="text-sm text-[var(--muted)]">No production job yet.</p> : (
            <table className="data"><thead><tr><th>Job</th><th>Title</th><th>Machine</th><th>Status</th></tr></thead>
              <tbody>{order.jobs.map((job) => <tr key={job.id}><td>{job.job_no}</td><td>{job.title}</td><td>{job.machine || '—'}</td><td><StatusBadge value={job.status} /></td></tr>)}</tbody>
            </table>
          )}
        </article>
      </section>
    </div>
  );
}
