import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import { api } from '@/services/api';
import { money, errorMessage } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  company: z.string().optional(),
  email: z.string().trim().email('Enter a valid email').or(z.literal('')).optional(),
  phone: z.string().trim().min(7, 'Phone is required'),
  address: z.string().optional(),
  city: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(['active', 'inactive']),
});

const blank = { name: '', company: '', email: '', phone: '', address: '', city: '', notes: '', status: 'active' };

export default function Customers() {
  const toast = useToast();
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const { rows, meta, loading, error, reload } = usePagedList(
    () => api.customers({ search, status, page, limit: 10 }),
    [search, status, page]
  );
  const form = useForm({ resolver: zodResolver(schema), defaultValues: blank });

  useEffect(() => { if (params.get('new') === '1') { setEditing(null); form.reset(blank); setOpen(true); } }, [params]);

  function edit(row) {
    setEditing(row);
    form.reset({ name: row.name, company: row.company || '', email: row.email || '', phone: row.phone || '', address: row.address || '', city: row.city || '', notes: row.notes || '', status: row.status });
    setOpen(true);
  }

  async function onSubmit(values) {
    try {
      await api.saveCustomer(values, editing?.id);
      toast(editing ? 'Customer updated.' : 'Customer added.');
      setOpen(false);
      setParams({});
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.deleteCustomer(removeId);
      toast('Customer deleted.');
      setRemoveId(null);
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-400">Customers</p>
          <h1 className="text-3xl font-extrabold">Customer Management</h1>
          <p className="text-sm text-[var(--muted)]">Profiles, contact details, history, and outstanding balances</p>
        </div>
        {can('customers.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); form.reset(blank); setOpen(true); }}><Plus size={16} /> Add Customer</button>}
      </div>
      <article className="card p-4">
        <div className="mb-4 flex flex-wrap gap-2">
          <input className="field max-w-sm" placeholder="Search name, phone, or code" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          <select className="select max-w-[160px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
            <option value="">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {error && <p className="mb-3 text-sm text-rose-500">{error}</p>}
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No customers" message="Add your first print customer to start taking orders." /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Code</th><th>Name</th><th>Company</th><th>Phone</th><th>City</th><th>Outstanding</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.customer_code}</td>
                    <td><Link className="font-semibold text-violet-400" to={`/customers/${row.id}`}>{row.name}</Link></td>
                    <td>{row.company || '—'}</td>
                    <td>{row.phone}</td>
                    <td>{row.city || '—'}</td>
                    <td className={Number(row.outstanding) > 0 ? 'font-bold text-rose-400' : ''}>{money(row.outstanding)}</td>
                    <td><StatusBadge value={row.status} /></td>
                    <td className="space-x-2 text-sm">
                      <button type="button" className="font-semibold text-violet-400" onClick={() => navigate(`/customers/${row.id}`)}>View</button>
                      {can('customers.update') && <button type="button" className="font-semibold" onClick={() => edit(row)}>Edit</button>}
                      {can('customers.delete') && <button type="button" className="font-semibold text-rose-400" onClick={() => setRemoveId(row.id)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit customer' : 'Add customer'}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
          <Field label="Name" error={form.formState.errors.name?.message}><input className="field" {...form.register('name')} /></Field>
          <Field label="Company"><input className="field" {...form.register('company')} /></Field>
          <Field label="Phone" error={form.formState.errors.phone?.message}><input className="field" {...form.register('phone')} /></Field>
          <Field label="Email" error={form.formState.errors.email?.message}><input className="field" {...form.register('email')} /></Field>
          <Field label="City"><input className="field" {...form.register('city')} /></Field>
          <Field label="Status"><select className="select" {...form.register('status')}><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
          <Field label="Address"><input className="field" {...form.register('address')} /></Field>
          <Field label="Notes"><input className="field" {...form.register('notes')} /></Field>
          <div className="sm:col-span-2 flex justify-end"><button className="btn btn-primary" disabled={form.formState.isSubmitting}>Save customer</button></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(removeId)} title="Delete customer" message="Customers with orders or invoices should be marked inactive instead." busy={busy} onConfirm={confirmDelete} onClose={() => setRemoveId(null)} />
    </div>
  );
}
