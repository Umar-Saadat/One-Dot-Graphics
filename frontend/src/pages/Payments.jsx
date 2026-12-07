import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export default function Payments() {
  const toast = useToast();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [form, setForm] = useState({ customerId: '', invoiceId: '', amount: '', method: 'cash', reference: '', paymentDate: '', notes: '' });
  const { rows, meta, loading, reload } = usePagedList(() => api.payments({ search, method, page, limit: 10 }), [search, method, page]);
  useEffect(() => { api.customers({ limit: 100 }).then((response) => setCustomers(response.data.data)); }, []);
  useEffect(() => {
    if (!form.customerId) { setInvoices([]); return; }
    api.invoices({ customerId: form.customerId, limit: 50 }).then((response) => setInvoices(response.data.data.filter((row) => row.status !== 'paid' && row.status !== 'cancelled')));
  }, [form.customerId]);

  async function save(event) {
    event.preventDefault();
    try {
      await api.createPayment({ ...form, customerId: Number(form.customerId), invoiceId: form.invoiceId || null, amount: Number(form.amount), paymentDate: form.paymentDate || null });
      toast('Payment recorded.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Finance</p><h1 className="text-3xl font-extrabold">Payments</h1></div>{can('payments.create') && <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>Record Payment</button>}</div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2"><input className="field max-w-sm" placeholder="Search payments" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><select className="select max-w-[140px]" value={method} onChange={(event) => { setPage(1); setMethod(event.target.value); }}><option value="">Cash and bank</option><option value="cash">Cash</option><option value="bank">Bank</option></select></div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No payments" message="Record cash or bank receipts against customer invoices." /> : (
          <table className="data"><thead><tr><th>Payment</th><th>Customer</th><th>Invoice</th><th>Method</th><th>Amount</th><th>Date</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td>{row.payment_no}</td><td>{row.customer_name}</td><td>{row.invoice_no || 'On account'}</td><td><StatusBadge value={row.method} /></td><td>{money(row.amount)}</td><td>{formatDate(row.payment_date)}</td><td>{can('payments.delete') && <button type="button" className="text-sm text-rose-400" onClick={async () => { try { await api.deletePayment(row.id); toast('Payment removed.'); reload(); } catch (error) { toast(errorMessage(error), 'error'); } }}>Delete</button>}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} title="Record payment">
        <form className="grid gap-3" onSubmit={save}>
          <Field label="Customer"><select className="select" required value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value, invoiceId: '' })}><option value="">Select</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
          <Field label="Invoice"><select className="select" value={form.invoiceId} onChange={(event) => setForm({ ...form, invoiceId: event.target.value })}><option value="">On account</option>{invoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoice_no} · due {money(Number(invoice.total) - Number(invoice.paid))}</option>)}</select></Field>
          <Field label="Amount"><input className="field" type="number" min="0.01" step="0.01" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></Field>
          <Field label="Method"><select className="select" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option value="cash">Cash</option><option value="bank">Bank</option></select></Field>
          <Field label="Reference"><input className="field" value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} /></Field>
          <Field label="Date"><input className="field" type="date" value={form.paymentDate} onChange={(event) => setForm({ ...form, paymentDate: event.target.value })} /></Field>
          <button className="btn btn-primary">Save payment</button>
        </form>
      </Modal>
    </div>
  );
}
