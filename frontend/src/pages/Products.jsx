import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { money, errorMessage } from '@/utils/format';
import { Modal, Field } from '@/components/common/Modal';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';

const blank = { name: '', sku: '', categoryId: '', unit: 'Pcs', salePrice: 0, description: '', isActive: true };

export default function Products() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);

  function load() {
    setLoading(true);
    Promise.all([api.products(), api.categories('product')]).then(([products, cats]) => {
      setRows(products.data.data);
      setCategories(cats.data.data);
    }).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  async function save(event) {
    event.preventDefault();
    try {
      await api.saveProduct({ ...form, categoryId: form.categoryId || null, salePrice: Number(form.salePrice), isActive: Boolean(form.isActive) }, editing?.id);
      toast('Product saved.');
      setOpen(false);
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div><p className="text-sm font-semibold text-violet-400">Production</p><h1 className="text-3xl font-extrabold">Product Catalog</h1></div>
        <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}>Add Product</button>
      </div>
      <article className="card p-4">
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No products" message="Add the print products customers can order." /> : (
          <table className="data"><thead><tr><th>SKU</th><th>Name</th><th>Category</th><th>Unit</th><th>Price</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td>{row.sku}</td><td className="font-semibold">{row.name}</td><td>{row.category_name || '—'}</td><td>{row.unit}</td><td>{money(row.sale_price, 2)}</td><td><StatusBadge value={row.is_active ? 'active' : 'inactive'} /></td><td><button type="button" className="text-sm font-semibold text-violet-400" onClick={() => { setEditing(row); setForm({ name: row.name, sku: row.sku, categoryId: row.category_id || '', unit: row.unit, salePrice: row.sale_price, description: row.description || '', isActive: row.is_active }); setOpen(true); }}>Edit</button></td></tr>)}</tbody>
          </table>
        )}
      </article>
      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit product' : 'Add product'}>
        <form className="grid gap-3" onSubmit={save}>
          <Field label="Name"><input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label="SKU"><input className="field" required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></Field>
          <Field label="Category"><select className="select" value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}><option value="">Select</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>
          <Field label="Unit"><input className="field" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></Field>
          <Field label="Sale price"><input className="field" type="number" min="0" step="0.01" value={form.salePrice} onChange={(event) => setForm({ ...form, salePrice: event.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Active</label>
          <button className="btn btn-primary">Save product</button>
        </form>
      </Modal>
    </div>
  );
}
