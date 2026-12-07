import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { quoteStatuses } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LineItems } from '@/components/forms/LineItems';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const blank = { customerId: '', status: 'draft', validUntil: '', discount: 0, taxRate: 0, notes: '', items: [{ productId: '', description: '', quantity: 1, unitPrice: 0 }] };

export default function Quotations() {
  const toast = useToast();
  const { can } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const { rows, meta, loading, reload } = usePagedList(() => api.quotations({ search, status, page, limit: 10 }), [search, status, page]);
  useEffect(() => {
    api.customers({ limit: 100 }).then((response) => setCustomers(response.data.data));
    api.products({ active: true }).then((response) => setProducts(response.data.data));
  }, []);

  async function save(event) {
    event.preventDefault();
    try {
      await api.saveQuotation({
        ...form,
        customerId: Number(form.customerId),
        validUntil: form.validUntil || null,
        items: form.items.map((item) => ({ ...item, productId: item.productId || null, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })),
      }, editing?.id);
      toast('Quotation saved.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  async function convert(id) {
    try {
      const response = await api.convertQuotation(id);
      toast('Quotation converted to an order.');
      navigate(`/orders/${response.data.data.id}`);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Sales</p><h1 className="text-3xl font-extrabold">Quotations</h1></div>{can('quotations.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}>New Quotation</button>}</div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2"><input className="field max-w-sm" placeholder="Search quotations" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><select className="select max-w-[160px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All</option>{quoteStatuses.map((item) => <option key={item}>{item}</option>)}</select></div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No quotations" message="Send a quote before the customer confirms the job." /> : (
          <table className="data"><thead><tr><th>Quote</th><th>Customer</th><th>Valid</th><th>Total</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td className="font-semibold">{row.quote_no}</td><td>{row.customer_name}</td><td>{formatDate(row.valid_until)}</td><td>{money(row.total)}</td><td><StatusBadge value={row.status} /></td><td className="space-x-2 text-sm">{row.status !== 'converted' && can('orders.create') && <button type="button" className="font-bold text-violet-400" onClick={() => convert(row.id)}>Convert</button>}{row.status !== 'converted' && can('quotations.delete') && <button type="button" className="text-rose-400" onClick={async () => { try { await api.deleteQuotation(row.id); reload(); } catch (error) { toast(errorMessage(error), 'error'); } }}>Delete</button>}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} wide title="Quotation">
        <form className="space-y-3" onSubmit={save}>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Customer"><select className="select" required value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value })}><option value="">Select</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
            <Field label="Status"><select className="select" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{quoteStatuses.filter((item) => item !== 'converted').map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Valid until"><input className="field" type="date" value={form.validUntil || ''} onChange={(event) => setForm({ ...form, validUntil: event.target.value })} /></Field>
          </div>
          <LineItems items={form.items} products={products} onChange={(items) => setForm({ ...form, items })} />
          <Field label="Notes"><textarea className="field" rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
          <button className="btn btn-primary">Save quotation</button>
        </form>
      </Modal>
    </div>
  );
}
