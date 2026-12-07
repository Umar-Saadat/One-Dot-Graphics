import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@/services/api';
import { money, formatDate } from '@/utils/format';
import { StatusBadge } from '@/components/common/StatusBadge';

export default function CustomerProfile() {
  const { id } = useParams();
  const [customer, setCustomer] = useState(null);
  useEffect(() => { api.customer(id).then((response) => setCustomer(response.data.data)); }, [id]);
  if (!customer) return <div className="card h-40 animate-pulse" />;
  return (
    <div className="space-y-4">
      <Link to="/customers" className="text-sm font-bold text-violet-400">← Customers</Link>
      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-[var(--muted)]">{customer.customer_code}</p>
            <h1 className="text-3xl font-extrabold">{customer.name}</h1>
            <p className="text-[var(--muted)]">{customer.company || 'Individual customer'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-[var(--muted)]">Outstanding balance</p>
            <p className="text-3xl font-extrabold text-rose-400">{money(customer.outstanding)}</p>
            <StatusBadge value={customer.status} />
          </div>
        </div>
        <div className="mt-5 grid gap-3 text-sm md:grid-cols-4">
          <p><span className="block text-[var(--muted)]">Phone</span>{customer.phone}</p>
          <p><span className="block text-[var(--muted)]">Email</span>{customer.email || '—'}</p>
          <p><span className="block text-[var(--muted)]">City</span>{customer.city || '—'}</p>
          <p><span className="block text-[var(--muted)]">Address</span>{customer.address || '—'}</p>
        </div>
        {customer.notes && <p className="mt-4 rounded-2xl bg-[var(--input)] p-3 text-sm">{customer.notes}</p>}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="card p-4">
          <h2 className="mb-3 font-extrabold">Order history</h2>
          <table className="data"><thead><tr><th>Order</th><th>Service</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{customer.orders.map((order) => <tr key={order.id}><td><Link className="text-violet-400" to={`/orders/${order.id}`}>{order.order_no}</Link></td><td>{order.service}</td><td>{money(order.total)}</td><td><StatusBadge value={order.status} /></td></tr>)}</tbody>
          </table>
        </article>
        <article className="card p-4">
          <h2 className="mb-3 font-extrabold">Invoices</h2>
          <table className="data"><thead><tr><th>Invoice</th><th>Date</th><th>Total</th><th>Paid</th><th>Status</th></tr></thead>
            <tbody>{customer.invoices.map((invoice) => <tr key={invoice.id}><td><Link className="text-violet-400" to={`/invoices/${invoice.id}`}>{invoice.invoice_no}</Link></td><td>{formatDate(invoice.issue_date)}</td><td>{money(invoice.total)}</td><td>{money(invoice.paid)}</td><td><StatusBadge value={invoice.status} /></td></tr>)}</tbody>
          </table>
        </article>
      </section>
    </div>
  );
}
