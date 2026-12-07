import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Box, CheckCircle2, Download, Droplets, Flag, IndianRupee, Layers, PackagePlus, Plus, ScrollText } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { api } from '@/services/api';
import { money, timeAgo, errorMessage } from '@/utils/format';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal, Field } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';

const emptyItem = { name: '', sku: '', categoryId: '', unit: 'Sheets', quantity: 0, minQuantity: 0, purchasePrice: 0, supplierId: '', notes: '' };

function thumb(category) {
  const name = String(category || '').toLowerCase();
  if (name.includes('ink')) return Droplets;
  if (name.includes('paper')) return ScrollText;
  return Layers;
}

export default function Inventory() {
  const toast = useToast();
  const { theme } = useTheme();
  const { can, seesFinance } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [notes, setNotes] = useState([]);
  const [form, setForm] = useState(emptyItem);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchase, setPurchase] = useState({ inventoryId: '', supplierId: '', quantity: 1, unitPrice: 0, purchaseDate: '', notes: '' });
  const [adjust, setAdjust] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [list, summary, cats, sups, alerts] = await Promise.all([
        api.inventory({ search, categoryId, status, page, limit: 8, sort: 'name', order: 'asc' }),
        api.inventoryStats(),
        api.categories('inventory'),
        api.suppliers(),
        api.notifications({ limit: 4 }),
      ]);
      setRows(list.data.data);
      setMeta(list.data.meta);
      setStats(summary.data.data);
      setCategories(cats.data.data);
      setSuppliers(sups.data.data);
      setNotes(alerts.data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [search, categoryId, status, page]);
  useEffect(() => {
    if (params.get('new') === '1') { setEditing(null); setForm(emptyItem); setOpen(true); }
  }, [params]);

  function edit(row) {
    setEditing(row);
    setForm({
      name: row.name, sku: row.sku, categoryId: row.category_id || '', unit: row.unit,
      quantity: row.quantity, minQuantity: row.min_quantity, purchasePrice: row.purchase_price,
      supplierId: row.supplier_id || '', notes: row.notes || '',
    });
    setOpen(true);
  }

  async function saveItem(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.saveInventory({ ...form, categoryId: form.categoryId || null, supplierId: form.supplierId || null }, editing?.id);
      toast(editing ? 'Stock item updated.' : 'Stock item added.');
      setOpen(false);
      setParams({});
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function savePurchase(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.createPurchase({ ...purchase, supplierId: purchase.supplierId || null, purchaseDate: purchase.purchaseDate || null });
      toast('Purchase recorded.');
      setPurchaseOpen(false);
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveAdjust(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.adjustInventory(adjust.id, { type: adjust.type, quantity: Number(adjust.quantity), notes: adjust.notes });
      toast('Stock quantity updated.');
      setAdjust(null);
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.deleteInventory(removeId);
      toast('Stock item deleted.');
      setRemoveId(null);
      load();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    const response = await api.download('/inventory', { search, categoryId, status });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const summary = stats?.summary;
  const dark = theme === 'dark';
  const tints = dark ? [
    'linear-gradient(180deg, rgba(37,99,235,0.28), rgba(12,18,36,0.9))',
    'linear-gradient(180deg, rgba(124,58,237,0.28), rgba(12,18,36,0.9))',
    'linear-gradient(180deg, rgba(244,63,94,0.24), rgba(12,18,36,0.9))',
    'linear-gradient(180deg, rgba(20,184,166,0.24), rgba(12,18,36,0.9))',
  ] : [undefined, undefined, undefined, undefined];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-400">Inventory</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Inventory Management</h1>
          <p className="text-sm text-[var(--muted)]">Track and manage your stock in real-time</p>
        </div>
        <div className="flex gap-2">
          {can('inventory.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(emptyItem); setOpen(true); }}><Plus size={16} /> Add Stock</button>}
          {can('purchases.create') && <button className="btn btn-blue" type="button" onClick={() => setPurchaseOpen(true)}><PackagePlus size={16} /> Record Purchase</button>}
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Products" value={summary ? summary.total_products : '—'} icon={Box} tone="blue" series={stats?.sparkline} tint={tints[0]} />
        {seesFinance && <StatCard label="Stock Value" value={summary?.stock_value == null ? '—' : money(summary.stock_value)} icon={IndianRupee} tone="purple" series={stats?.sparkline} tint={tints[1]} />}
        <StatCard label="Low Stock Items" value={summary ? summary.low_stock : '—'} icon={AlertTriangle} tone="red" series={stats?.sparkline} tint={tints[2]} />
        <StatCard label="Out of Stock" value={summary ? summary.out_of_stock : '—'} icon={Box} tone="teal" series={stats?.sparkline} tint={tints[3]} />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="card p-4 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 font-extrabold"><Box size={18} className="text-violet-400" /> Stock Inventory</div>
            <input className="field ml-auto max-w-xs" placeholder="Search products..." value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
            <select className="select max-w-[180px]" value={categoryId} onChange={(event) => { setPage(1); setCategoryId(event.target.value); }}>
              <option value="">All Categories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <select className="select max-w-[150px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
              <option value="">All Status</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
            {can('reports.export') && <button className="btn btn-soft" type="button" onClick={exportCsv}><Download size={16} /> Export</button>}
          </div>
          {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No stock items" message="Add paper, ink, or other materials to start tracking inventory." /> : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr><th>#</th><th>Product Name</th><th>SKU</th><th>Category</th><th>Quantity</th><th>Unit</th>{seesFinance && <th>Purchase Price</th>}<th>Supplier</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const Icon = thumb(row.category_name);
                    return (
                      <tr key={row.id}>
                        <td>{(page - 1) * 8 + index + 1}</td>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-400"><Icon size={16} /></span>
                            <span className="font-semibold">{row.name}</span>
                          </div>
                        </td>
                        <td>{row.sku}</td>
                        <td>{row.category_name}</td>
                        <td className="font-bold">{Number(row.quantity)}</td>
                        <td>{row.unit}</td>
                        {seesFinance && <td>{money(row.purchase_price, 2)}</td>}
                        <td>{row.supplier_name || '—'}</td>
                        <td><StatusBadge value={row.stock_status} /></td>
                        <td>
                          <DropdownMenu.Root>
                            <DropdownMenu.Trigger className="rounded-full px-2 py-1 text-lg" aria-label={`Actions for ${row.name}`}>···</DropdownMenu.Trigger>
                            <DropdownMenu.Content className="z-50 min-w-36 rounded-xl border border-[var(--line)] bg-[var(--card)] p-1 shadow-xl">
                              {can('inventory.update') && <DropdownMenu.Item className="cursor-pointer rounded-lg px-3 py-2 text-sm outline-none hover:bg-violet-500/10" onSelect={() => edit(row)}>Edit</DropdownMenu.Item>}
                              {can('inventory.update') && <DropdownMenu.Item className="cursor-pointer rounded-lg px-3 py-2 text-sm outline-none hover:bg-violet-500/10" onSelect={() => setAdjust({ id: row.id, name: row.name, type: 'in', quantity: 1, notes: '' })}>Adjust stock</DropdownMenu.Item>}
                              {can('inventory.delete') && <DropdownMenu.Item className="cursor-pointer rounded-lg px-3 py-2 text-sm text-rose-500 outline-none hover:bg-rose-500/10" onSelect={() => setRemoveId(row.id)}>Delete</DropdownMenu.Item>}
                            </DropdownMenu.Content>
                          </DropdownMenu.Root>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={meta} page={page} onPage={setPage} />
        </article>

        <div className="space-y-4 xl:col-span-4">
          <article className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-extrabold">Stock Movement</h2>
              <span className="text-xs text-[var(--muted)]">Last 30 Days</span>
            </div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats?.movement || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#93a0c2', fontSize: 11 }} interval={6} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip />
                  <Line type="monotone" dataKey="inbound" stroke="#22d3ee" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>
          <article className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-extrabold">Alerts & Notifications</h2>
              <span className="text-xs font-bold text-violet-400">View All</span>
            </div>
            <div className="space-y-3">
              {(stats?.alerts || []).slice(0, 3).map((alert) => (
                <div key={alert.id} className="flex gap-3">
                  <AlertTriangle className="mt-0.5 text-amber-400" size={16} />
                  <div>
                    <p className="text-sm font-bold">{alert.stock_status === 'out' ? 'Out of Stock' : 'Low Stock Alert'}</p>
                    <p className="text-xs text-[var(--muted)]">{alert.name} · {Number(alert.quantity)} {alert.unit}</p>
                  </div>
                </div>
              ))}
              {notes.slice(0, 2).map((note) => (
                <div key={note.id} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 text-sky-400" size={16} />
                  <div>
                    <p className="text-sm font-bold">{note.title}</p>
                    <p className="text-xs text-[var(--muted)]">{note.message}</p>
                    <p className="text-[11px] text-[var(--muted)]">{timeAgo(note.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500 text-white"><Flag size={18} /></span>
          <div>
            <p className="font-extrabold text-emerald-400">Stock Management is Active!</p>
            <p className="text-sm text-[var(--muted)]">Your inventory is up to date and well managed.</p>
          </div>
        </div>
        <a href="/reports" className="text-sm font-bold text-violet-400">View Full Report →</a>
      </section>

      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit stock item' : 'Add stock'}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveItem}>
          <Field label="Name"><input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label="SKU"><input className="field" required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></Field>
          <Field label="Category"><select className="select" value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}><option value="">Select</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>
          <Field label="Unit"><input className="field" required value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></Field>
          {!editing && <Field label="Opening quantity"><input className="field" type="number" min="0" step="0.01" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>}
          <Field label="Minimum quantity"><input className="field" type="number" min="0" step="0.01" value={form.minQuantity} onChange={(event) => setForm({ ...form, minQuantity: event.target.value })} /></Field>
          <Field label="Purchase price"><input className="field" type="number" min="0" step="0.01" value={form.purchasePrice} onChange={(event) => setForm({ ...form, purchasePrice: event.target.value })} /></Field>
          <Field label="Supplier"><select className="select" value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}><option value="">Select</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field>
          <div className="sm:col-span-2 flex justify-end gap-2"><button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button></div>
        </form>
      </Modal>

      <Modal open={purchaseOpen} onOpenChange={setPurchaseOpen} title="Record purchase">
        <form className="grid gap-3" onSubmit={savePurchase}>
          <Field label="Stock item"><select className="select" required value={purchase.inventoryId} onChange={(event) => setPurchase({ ...purchase, inventoryId: event.target.value })}><option value="">Select</option>{rows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
          <Field label="Supplier"><select className="select" value={purchase.supplierId} onChange={(event) => setPurchase({ ...purchase, supplierId: event.target.value })}><option value="">Select</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity"><input className="field" type="number" min="0.01" step="0.01" required value={purchase.quantity} onChange={(event) => setPurchase({ ...purchase, quantity: event.target.value })} /></Field>
            <Field label="Unit price"><input className="field" type="number" min="0" step="0.01" required value={purchase.unitPrice} onChange={(event) => setPurchase({ ...purchase, unitPrice: event.target.value })} /></Field>
          </div>
          <Field label="Date"><input className="field" type="date" value={purchase.purchaseDate} onChange={(event) => setPurchase({ ...purchase, purchaseDate: event.target.value })} /></Field>
          <Field label="Notes"><textarea className="field" rows={2} value={purchase.notes} onChange={(event) => setPurchase({ ...purchase, notes: event.target.value })} /></Field>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save purchase'}</button>
        </form>
      </Modal>

      <Modal open={Boolean(adjust)} onOpenChange={(next) => { if (!next) setAdjust(null); }} title={`Adjust ${adjust?.name || 'stock'}`}>
        {adjust && (
          <form className="grid gap-3" onSubmit={saveAdjust}>
            <Field label="Type">
              <select className="select" value={adjust.type} onChange={(event) => setAdjust({ ...adjust, type: event.target.value })}>
                <option value="in">Stock in</option>
                <option value="out">Stock out / usage</option>
                <option value="adjustment">Set exact quantity</option>
              </select>
            </Field>
            <Field label="Quantity"><input className="field" type="number" min="0.01" step="0.01" required value={adjust.quantity} onChange={(event) => setAdjust({ ...adjust, quantity: event.target.value })} /></Field>
            <Field label="Notes"><input className="field" value={adjust.notes} onChange={(event) => setAdjust({ ...adjust, notes: event.target.value })} /></Field>
            <button className="btn btn-primary" disabled={busy}>Update stock</button>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={Boolean(removeId)} title="Delete stock item" message="This removes the item when it is not tied to purchases or jobs." confirmLabel="Delete" busy={busy} onConfirm={confirmDelete} onClose={() => setRemoveId(null)} />
    </div>
  );
}
