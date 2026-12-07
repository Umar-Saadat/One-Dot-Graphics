import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export default function InvoiceView() {
  const { id } = useParams();
  const toast = useToast();
  const { can } = useAuth();
  const [invoice, setInvoice] = useState(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');

  function load() { api.invoice(id).then((response) => setInvoice(response.data.data)); }
  useEffect(() => { load(); }, [id]);

  async function pay(event) {
    event.preventDefault();
    try {
      await api.createPayment({ customerId: invoice.customer_id, invoiceId: invoice.id, amount: Number(amount), method, paymentDate: null });
      toast('Payment recorded.');
      setAmount('');
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  if (!invoice) return <div className="card h-40 animate-pulse" />;
  const company = invoice.company || {};
  const due = Number(invoice.total) - Number(invoice.paid);
  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link to="/invoices" className="text-sm font-bold text-violet-400">← Invoices</Link>
        <button className="btn btn-primary" type="button" onClick={() => window.print()}>Print</button>
        <button className="btn btn-ghost" type="button" onClick={async () => {
          const response = await api.download(`/invoices/${id}/pdf`, { format: 'pdf' });
          const url = URL.createObjectURL(response.data);
          const link = document.createElement('a');
          link.href = url;
          link.download = `invoice-${id}.pdf`;
          link.click();
          URL.revokeObjectURL(url);
        }}>Download PDF</button>
      </div>
      <article className="card p-8" id="invoice-sheet">
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{company.company_name || 'One Dot Graphics'}</h1>
            <p className="text-sm text-[var(--muted)]">{company.address}</p>
            <p className="text-sm text-[var(--muted)]">{company.phone} · {company.email}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-[var(--muted)]">Invoice</p>
            <p className="text-2xl font-extrabold">{invoice.invoice_no}</p>
            <StatusBadge value={invoice.status} />
          </div>
        </div>
        <div className="mt-6 grid gap-4 text-sm md:grid-cols-4">
          <p><span className="block text-[var(--muted)]">Bill to</span><span className="font-bold">{invoice.customer_name}</span><br />{invoice.customer_company}<br />{invoice.customer_address} {invoice.customer_city}</p>
          <p><span className="block text-[var(--muted)]">Issued</span>{formatDate(invoice.issue_date)}</p>
          <p><span className="block text-[var(--muted)]">Due</span>{formatDate(invoice.due_date)}</p>
          <p><span className="block text-[var(--muted)]">Prepared by</span><span className="font-bold">{invoice.created_by_name || '—'}</span></p>
        </div>
        <table className="data mt-6"><thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>{invoice.items.map((item) => <tr key={item.id}><td>{item.description}</td><td>{item.quantity}</td><td>{money(item.unit_price, 2)}</td><td>{money(item.total, 2)}</td></tr>)}</tbody>
        </table>
        <div className="ml-auto mt-4 w-full max-w-xs text-sm">
          <p className="flex justify-between"><span>Subtotal</span><span>{money(invoice.subtotal, 2)}</span></p>
          <p className="flex justify-between"><span>Discount</span><span>{money(invoice.discount, 2)}</span></p>
          <p className="flex justify-between"><span>Tax</span><span>{money(invoice.tax, 2)}</span></p>
          <p className="mt-1 flex justify-between text-lg font-extrabold"><span>Total</span><span>{money(invoice.total, 2)}</span></p>
          <p className="flex justify-between"><span>Advance / paid</span><span>{money(invoice.paid, 2)}</span></p>
          <p className="flex justify-between font-bold text-rose-400"><span>Remaining</span><span>{money(due, 2)}</span></p>
        </div>
        {invoice.payments?.length > 0 && (
          <div className="mt-6 text-sm">
            <p className="font-bold">Payments on this invoice</p>
            <ul className="mt-2 space-y-1">
              {invoice.payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap justify-between gap-2">
                  <span>{payment.payment_no} · {payment.notes || payment.method}</span>
                  <span>{money(payment.amount, 2)} · {payment.recorded_by || '—'} · {formatDate(payment.payment_date)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-6 text-sm text-[var(--muted)]">{company.invoice_footer}</p>
      </article>
      {can('payments.create') && invoice.status !== 'paid' && invoice.status !== 'cancelled' && (
        <form className="no-print card grid gap-3 p-4 md:grid-cols-4" onSubmit={pay}>
          <h2 className="md:col-span-4 font-extrabold">Receive the remaining amount</h2>
          <p className="md:col-span-4 text-sm text-[var(--muted)]">Remaining balance {money(due, 2)}. Saving this updates the invoice. The administrator can see who received it.</p>
          <input className="field" type="number" min="0.01" step="0.01" required placeholder="Amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <select className="select" value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Cash</option><option value="bank">Bank</option></select>
          <button className="btn btn-ghost" type="button" onClick={() => setAmount(String(Number(due.toFixed(2))))}>Use full remaining</button>
          <button className="btn btn-primary">Update invoice</button>
        </form>
      )}
    </div>
  );
}
