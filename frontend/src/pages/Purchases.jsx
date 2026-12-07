import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { money, formatDate, errorMessage } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export default function Purchases() {
  const toast = useToast();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({ inventoryId: '', supplierId: '', quantity: 1, unitPrice: 0, purchaseDate: '', notes: '' });
  const { rows, meta, loading, reload } = usePagedList(() => api.purchases({ search, page, limit: 10 }), [search, page]);
  useEffect(() => {
    api.inventory({ limit: 100, sort: 'name', order: 'asc' }).then((response) => setItems(response.data.data));
    api.suppliers().then((response) => setSuppliers(response.data.data));
  }, []);

  async function save(event) {
    event.preventDefault();
    try {
      await api.createPurchase({ ...form, supplierId: form.supplierId || null, purchaseDate: form.purchaseDate || null, quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) });
      toast('Purchase recorded and stock increased.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-400">Inventory</p>
          <h1 className="text-3xl font-extrabold">Purchase History</h1>
        </div>
        {can('purchases.create') && <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>Record Purchase</button>}
      </div>
      <article className="card p-4">
        <input className="field mb-4 max-w-sm" placeholder="Search purchase, item, or supplier" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No purchases" message="Record a supplier delivery to increase stock." /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Purchase</th><th>Item</th><th>Supplier</th><th>Qty</th><th>Price</th><th>Total</th><th>Date</th></tr></thead>
              <tbody>{rows.map((row) => <tr key={row.id}><td>{row.purchase_no}</td><td>{row.item_name}</td><td>{row.supplier_name || '—'}</td><td>{Number(row.quantity)} {row.unit}</td><td>{money(row.unit_price, 2)}</td><td>{money(row.total)}</td><td>{formatDate(row.purchase_date)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} title="Record purchase">
        <form className="grid gap-3" onSubmit={save}>
          <Field label="Item"><select className="select" required value={form.inventoryId} onChange={(event) => setForm({ ...form, inventoryId: event.target.value })}><option value="">Select</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Supplier"><select className="select" value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}><option value="">Select</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field>
          <Field label="Quantity"><input className="field" type="number" min="0.01" step="0.01" required value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>
          <Field label="Unit price"><input className="field" type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} /></Field>
          <Field label="Date"><input className="field" type="date" value={form.purchaseDate} onChange={(event) => setForm({ ...form, purchaseDate: event.target.value })} /></Field>
          <button className="btn btn-primary">Save purchase</button>
        </form>
      </Modal>
    </div>
  );
}
