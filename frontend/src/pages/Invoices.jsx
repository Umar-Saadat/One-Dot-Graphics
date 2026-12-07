import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { invoiceStatuses } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LineItems, totals } from '@/components/forms/LineItems';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const blank = { customerId: '', dueDate: '', discount: 0, taxRate: 0, notes: '', advanceAmount: 0, advanceMethod: 'cash', items: [{ productId: '', description: '', quantity: 1, unitPrice: 0 }] };

export default function Invoices() {
  const toast = useToast();
  const { can } = useAuth();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const { rows, meta, loading, reload } = usePagedList(() => api.invoices({ search, status, page, limit: 10 }), [search, status, page]);
  useEffect(() => {
    api.customers({ limit: 100 }).then((response) => setCustomers(response.data.data));
    api.products({ active: true }).then((response) => setProducts(response.data.data));
    if (params.get('new') === '1') setOpen(true);
  }, [params]);

  async function save(event) {
    event.preventDefault();
    try {
      await api.saveInvoice({
        ...form,
        customerId: Number(form.customerId),
        dueDate: form.dueDate || null,
        advanceAmount: Number(form.advanceAmount || 0),
        items: form.items.map((item) => ({ description: item.description, productId: item.productId || null, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })),
      });
      toast('Invoice created.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  const preview = totals(form.items, form.discount, form.taxRate);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Billing</p><h1 className="text-3xl font-extrabold">Invoices</h1></div>{can('invoices.create') && <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>New Invoice</button>}</div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2"><input className="field max-w-sm" placeholder="Search invoices" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><select className="select max-w-[160px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All</option>{invoiceStatuses.map((item) => <option key={item}>{item}</option>)}</select></div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No invoices" message="Raise an invoice from an order or create one directly." /> : (
          <table className="data"><thead><tr><th>Invoice</th><th>Customer</th><th>Issued</th><th>Total</th><th>Advance</th><th>Remaining</th><th>Status</th><th>Created by</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td><Link className="font-semibold text-[#356AE6]" to={`/invoices/${row.id}`}>{row.invoice_no}</Link></td><td>{row.customer_name}</td><td>{formatDate(row.issue_date)}</td><td>{money(row.total)}</td><td>{money(row.paid)}</td><td>{money(Number(row.total) - Number(row.paid))}{row.advance_overdue ? <span className="ml-2 text-xs font-bold text-[#E05252]">7+ days</span> : null}</td><td><StatusBadge value={row.status} /></td><td>{row.created_by_name || '—'}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} wide title="New invoice">
        <form className="space-y-3" onSubmit={save}>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Customer"><select className="select" required value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value })}><option value="">Select</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
            <Field label="Due date"><input className="field" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></Field>
            <Field label="Tax %"><input className="field" type="number" min="0" value={form.taxRate} onChange={(event) => setForm({ ...form, taxRate: event.target.value })} /></Field>
          </div>
          <LineItems items={form.items} products={products} onChange={(items) => setForm({ ...form, items })} />
          <Field label="Discount"><input className="field" type="number" min="0" value={form.discount} onChange={(event) => setForm({ ...form, discount: event.target.value })} /></Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Advance received now"><input className="field" type="number" min="0" step="0.01" value={form.advanceAmount} onChange={(event) => setForm({ ...form, advanceAmount: event.target.value })} /></Field>
            <Field label="Advance method"><select className="select" value={form.advanceMethod} onChange={(event) => setForm({ ...form, advanceMethod: event.target.value })}><option value="cash">Cash</option><option value="bank">Bank</option></select></Field>
          </div>
          <p className="text-sm text-[var(--muted)]">Invoice total {money(preview.total, 2)}. Remaining after this advance {money(Math.max(0, preview.total - Number(form.advanceAmount || 0)), 2)}.</p>
          <button className="btn btn-primary">Create invoice</button>
        </form>
      </Modal>
    </div>
  );
}
