import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '@/services/api';
import { formatDate, errorMessage } from '@/utils/format';
import { jobStatuses, machines, paperTypes, paperSizes, colorModes } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const blank = { orderId: '', title: '', description: '', paperType: 'Art Paper', paperSize: 'A3', colors: 'Full Color (CMYK)', quantity: 1, machine: machines[0], employeeId: '', status: 'new', startDate: '', dueDate: '', specifications: '', materials: [] };

export default function PrintingJobs() {
  const toast = useToast();
  const location = useLocation();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [orders, setOrders] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stock, setStock] = useState([]);
  const [busy, setBusy] = useState(false);
  const { rows, meta, loading, reload } = usePagedList(() => api.jobs({ search, status, page, limit: 10 }), [search, status, page]);

  useEffect(() => {
    if (location.pathname === '/tasks') setStatus('pending');
  }, [location.pathname]);

  useEffect(() => {
    api.orders({ limit: 100 }).then((response) => setOrders(response.data.data));
    api.employees({ limit: 100, order: 'asc', sort: 'name' }).then((response) => setEmployees(response.data.data));
    api.inventory({ limit: 100, order: 'asc', sort: 'name' }).then((response) => setStock(response.data.data));
  }, []);

  function addMaterial() {
    setForm({ ...form, materials: [...form.materials, { inventoryId: stock[0]?.id || '', quantity: 1 }] });
  }

  async function edit(id) {
    const response = await api.job(id);
    const job = response.data.data;
    setEditing(job);
    setForm({
      orderId: job.order_id || '', title: job.title, description: job.description || '', paperType: job.paper_type || '',
      paperSize: job.paper_size || '', colors: job.colors || '', quantity: job.quantity, machine: job.machine || '',
      employeeId: job.employee_id || '', status: job.status, startDate: job.start_date || '', dueDate: job.due_date || '',
      specifications: job.specifications || '',
      materials: job.materials.map((item) => ({ inventoryId: item.inventory_id, quantity: item.quantity })),
    });
    setOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.saveJob({
        ...form,
        orderId: form.orderId || null,
        employeeId: form.employeeId || null,
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
        quantity: Number(form.quantity),
        materials: form.materials.filter((item) => item.inventoryId).map((item) => ({ inventoryId: Number(item.inventoryId), quantity: Number(item.quantity) })),
      }, editing?.id);
      toast(editing ? 'Job updated.' : 'Printing job created.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-400">Production</p>
          <h1 className="text-3xl font-extrabold">Printing Jobs</h1>
          <p className="text-sm text-[var(--muted)]">Assign machines, people, paper, color, and materials</p>
        </div>
        {can('jobs.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}><Plus size={16} /> New Job</button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {['', ...jobStatuses].map((item) => (
          <button key={item || 'all'} type="button" className={`rounded-full px-3 py-1 text-xs font-bold ${status === item ? 'bg-violet-600 text-white' : 'bg-[var(--card)] text-[var(--muted)]'}`} onClick={() => { setPage(1); setStatus(item); }}>{item || 'All'}</button>
        ))}
      </div>
      <article className="card p-4">
        <input className="field mb-4 max-w-sm" placeholder="Search jobs" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No printing jobs" message="Create a job from an order when production starts." /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Job</th><th>Title</th><th>Customer</th><th>Paper</th><th>Machine</th><th>Employee</th><th>Due</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="font-semibold">{row.job_no}</td>
                    <td>{row.title}</td>
                    <td>{row.customer_name || '—'}</td>
                    <td>{row.paper_type} · {row.paper_size}</td>
                    <td>{row.machine || '—'}</td>
                    <td>{row.employee_name || '—'}</td>
                    <td>{formatDate(row.due_date)}</td>
                    <td>
                      {can('jobs.update') ? <select className="select py-1" value={row.status} onChange={async (event) => { try { await api.jobStatus(row.id, event.target.value); toast('Job status updated.'); reload(); } catch (error) { toast(errorMessage(error), 'error'); } }}>{jobStatuses.map((item) => <option key={item}>{item}</option>)}</select> : <StatusBadge value={row.status} />}
                    </td>
                    <td>{can('jobs.update') && <button type="button" className="text-sm font-semibold text-violet-400" onClick={() => edit(row.id)}>Edit</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} wide title={editing ? editing.job_no : 'New printing job'}>
        <form className="grid gap-3 md:grid-cols-3" onSubmit={save}>
          <Field label="Order"><select className="select" value={form.orderId} onChange={(event) => setForm({ ...form, orderId: event.target.value })}><option value="">None</option>{orders.map((order) => <option key={order.id} value={order.id}>{order.order_no} · {order.customer_name}</option>)}</select></Field>
          <Field label="Title"><input className="field" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
          <Field label="Quantity"><input className="field" type="number" min="0.01" step="0.01" required value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>
          <Field label="Paper type"><select className="select" value={form.paperType} onChange={(event) => setForm({ ...form, paperType: event.target.value })}>{paperTypes.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Paper size"><select className="select" value={form.paperSize} onChange={(event) => setForm({ ...form, paperSize: event.target.value })}>{paperSizes.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Colors"><select className="select" value={form.colors} onChange={(event) => setForm({ ...form, colors: event.target.value })}>{colorModes.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Machine"><select className="select" value={form.machine} onChange={(event) => setForm({ ...form, machine: event.target.value })}>{machines.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Employee"><select className="select" value={form.employeeId} onChange={(event) => setForm({ ...form, employeeId: event.target.value })}><option value="">Unassigned</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></Field>
          <Field label="Status"><select className="select" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{jobStatuses.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Start"><input className="field" type="date" value={form.startDate || ''} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></Field>
          <Field label="Due"><input className="field" type="date" value={form.dueDate || ''} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></Field>
          <Field label="Specifications"><input className="field" value={form.specifications} onChange={(event) => setForm({ ...form, specifications: event.target.value })} /></Field>
          <div className="md:col-span-3">
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-bold">Materials to deduct on completion</p><button className="btn btn-soft" type="button" onClick={addMaterial}>Add material</button></div>
            {form.materials.map((material, index) => (
              <div key={index} className="mb-2 grid grid-cols-3 gap-2">
                <select className="select col-span-2" value={material.inventoryId} onChange={(event) => setForm({ ...form, materials: form.materials.map((item, itemIndex) => itemIndex === index ? { ...item, inventoryId: event.target.value } : item) })}>
                  {stock.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.quantity} {item.unit})</option>)}
                </select>
                <input className="field" type="number" min="0.01" step="0.01" value={material.quantity} onChange={(event) => setForm({ ...form, materials: form.materials.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item) })} />
              </div>
            ))}
          </div>
          <div className="md:col-span-3 flex justify-end"><button className="btn btn-primary" disabled={busy}>Save job</button></div>
        </form>
      </Modal>
    </div>
  );
}
