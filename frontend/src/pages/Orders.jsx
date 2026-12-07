import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { orderStatuses, priorities } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LineItems, totals } from '@/components/forms/LineItems';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const blank = { customerId: '', priority: 'normal', deadline: '', designInstructions: '', discount: 0, taxRate: 0, notes: '', items: [{ productId: '', description: '', quantity: 1, unitPrice: 0 }] };

export default function Orders() {
  const toast = useToast();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [removeId, setRemoveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const { rows, meta, loading, error, reload } = usePagedList(() => api.orders({ search, status, page, limit: 10 }), [search, status, page]);

  useEffect(() => {
    api.customers({ limit: 100 }).then((response) => setCustomers(response.data.data));
    api.products({ active: true }).then((response) => setProducts(response.data.data));
  }, []);
  useEffect(() => { if (params.get('new') === '1' && can('orders.create')) { setEditing(null); setForm(blank); setOpen(true); } }, [params]);

  async function edit(id) {
    const response = await api.order(id);
    const order = response.data.data;
    setEditing(order);
    setForm({
      customerId: order.customer_id,
      priority: order.priority,
      deadline: order.deadline || '',
      designInstructions: order.design_instructions || '',
      discount: order.discount,
      taxRate: order.tax_rate,
      notes: order.notes || '',
      status: order.status,
      items: order.items.map((item) => ({ productId: item.product_id || '', description: item.description, quantity: item.quantity, unitPrice: item.unit_price })),
    });
    setOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        customerId: Number(form.customerId),
        deadline: form.deadline || null,
        items: form.items.map((item) => ({ ...item, productId: item.productId || null, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })),
      };
      await api.saveOrder(payload, editing?.id);
      toast(editing ? 'Order updated.' : 'Order created.');
      setOpen(false);
      setParams({});
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, next) {
    try {
      await api.orderStatus(id, next);
      toast('Order status updated.');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  const cost = totals(form.items, form.discount, form.taxRate);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-400">Orders</p>
          <h1 className="text-3xl font-extrabold">Order Management</h1>
          <p className="text-sm text-[var(--muted)]">Book print work, set deadlines, and follow each job through delivery</p>
        </div>
        {can('orders.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}><Plus size={16} /> New Order</button>}
      </div>
      <article className="card p-4">
        <div className="mb-4 flex flex-wrap gap-2">
          <input className="field max-w-sm" placeholder="Search order number or customer" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          <select className="select max-w-[180px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
            <option value="">All statuses</option>
            {orderStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {error && <p className="text-sm text-rose-500">{error}</p>}
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No orders" message="Create an order when a customer confirms print work." /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Order</th><th>Customer</th><th>Service</th><th>Deadline</th><th>Priority</th><th>Total</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td><Link className="font-semibold text-violet-400" to={`/orders/${row.id}`}>{row.order_no}</Link></td>
                    <td>{row.customer_name}</td>
                    <td>{row.service}</td>
                    <td>{formatDate(row.deadline)}</td>
                    <td><StatusBadge value={row.priority} /></td>
                    <td>{money(row.total)}</td>
                    <td>
                      {can('orders.update') ? (
                        <select className="select py-1" value={row.status} onChange={(event) => changeStatus(row.id, event.target.value)}>
                          {orderStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                      ) : <StatusBadge value={row.status} />}
                    </td>
                    <td className="space-x-2 text-sm">
                      {can('orders.update') && <button type="button" className="font-semibold text-violet-400" onClick={() => edit(row.id)}>Edit</button>}
                      {can('orders.delete') && <button type="button" className="font-semibold text-rose-400" onClick={() => setRemoveId(row.id)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} wide title={editing ? `Edit ${editing.order_no}` : 'Create order'} description="Choose a customer, add print lines, and the total is calculated for you.">
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Customer"><select className="select" required value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value })}><option value="">Select</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
            <Field label="Priority"><select className="select" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>{priorities.map((item) => <option key={item}>{item}</option>)}</select></Field>
            <Field label="Deadline"><input className="field" type="date" value={form.deadline || ''} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></Field>
            <Field label="Tax %"><input className="field" type="number" min="0" max="100" value={form.taxRate} onChange={(event) => setForm({ ...form, taxRate: event.target.value })} /></Field>
          </div>
          <LineItems items={form.items} products={products} onChange={(items) => setForm({ ...form, items })} />
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Design instructions"><textarea className="field" rows={3} value={form.designInstructions} onChange={(event) => setForm({ ...form, designInstructions: event.target.value })} /></Field>
            <div className="space-y-3">
              <Field label="Discount amount"><input className="field" type="number" min="0" value={form.discount} onChange={(event) => setForm({ ...form, discount: event.target.value })} /></Field>
              <div className="rounded-2xl bg-[var(--input)] p-3 text-sm">
                <p className="flex justify-between"><span>Discount</span><span>{money(cost.discount, 2)}</span></p>
                <p className="flex justify-between"><span>Tax</span><span>{money(cost.tax, 2)}</span></p>
                <p className="mt-1 flex justify-between text-base font-extrabold"><span>Order total</span><span>{money(cost.total, 2)}</span></p>
              </div>
            </div>
          </div>
          <div className="flex justify-end"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save order'}</button></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(removeId)} title="Delete order" message="Only pending or cancelled orders without an invoice can be deleted." busy={busy} onConfirm={async () => { setBusy(true); try { await api.deleteOrder(removeId); toast('Order deleted.'); setRemoveId(null); reload(); } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(false); } }} onClose={() => setRemoveId(null)} />
    </div>
  );
}
