import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/services/api';
import { formatDate, errorMessage } from '@/utils/format';
import { departments } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Enter a valid email').or(z.literal('')).optional(),
  phone: z.string().optional(),
  department: z.string().min(2),
  designation: z.string().min(2, 'Role is required'),
  salary: z.coerce.number().nonnegative(),
  hireDate: z.string().optional(),
  status: z.enum(['active', 'on_leave', 'inactive']),
  address: z.string().optional(),
});

const blank = { name: '', email: '', phone: '', department: 'Printing', designation: '', salary: 0, hireDate: '', status: 'active', address: '' };

export default function Employees() {
  const toast = useToast();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [jobs, setJobs] = useState([]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: blank });
  const { rows, meta, loading, reload } = usePagedList(() => api.employees({ search, status, page, limit: 10, sort: 'name', order: 'asc' }), [search, status, page]);

  async function showJobs(id) {
    const response = await api.employee(id);
    setJobs(response.data.data.jobs);
  }

  async function onSubmit(values) {
    try {
      await api.saveEmployee({ ...values, hireDate: values.hireDate || null }, editing?.id);
      toast('Employee saved.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">People</p><h1 className="text-3xl font-extrabold">Employees</h1></div>{can('employees.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); form.reset(blank); setOpen(true); }}>Add Employee</button>}</div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2"><input className="field max-w-sm" placeholder="Search employees" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><select className="select max-w-[160px]" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All</option><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></select></div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No employees" message="Add the people who design, print, and finish the work." /> : (
          <table className="data"><thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Role</th><th>Phone</th><th>Jobs</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td>{row.employee_code}</td><td className="font-semibold">{row.name}</td><td>{row.department}</td><td>{row.designation}</td><td>{row.phone || '—'}</td><td><button type="button" className="text-violet-400" onClick={() => showJobs(row.id)}>{row.job_count}</button></td><td><StatusBadge value={row.status} /></td><td>{can('employees.update') && <button type="button" className="text-sm text-violet-400" onClick={() => { setEditing(row); form.reset({ name: row.name, email: row.email || '', phone: row.phone || '', department: row.department, designation: row.designation, salary: row.salary, hireDate: row.hire_date || '', status: row.status, address: row.address || '' }); setOpen(true); }}>Edit</button>}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      {jobs.length > 0 && <article className="card p-4"><h2 className="mb-2 font-extrabold">Assigned jobs</h2><table className="data"><thead><tr><th>Job</th><th>Title</th><th>Due</th><th>Status</th></tr></thead><tbody>{jobs.map((job) => <tr key={job.id}><td>{job.job_no}</td><td>{job.title}</td><td>{formatDate(job.due_date)}</td><td><StatusBadge value={job.status} /></td></tr>)}</tbody></table></article>}
      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit employee' : 'Add employee'}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
          <Field label="Name" error={form.formState.errors.name?.message}><input className="field" {...form.register('name')} /></Field>
          <Field label="Designation" error={form.formState.errors.designation?.message}><input className="field" {...form.register('designation')} /></Field>
          <Field label="Department"><select className="select" {...form.register('department')}>{departments.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Status"><select className="select" {...form.register('status')}><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></select></Field>
          <Field label="Phone"><input className="field" {...form.register('phone')} /></Field>
          <Field label="Email" error={form.formState.errors.email?.message}><input className="field" {...form.register('email')} /></Field>
          <Field label="Salary"><input className="field" type="number" {...form.register('salary')} /></Field>
          <Field label="Hire date"><input className="field" type="date" {...form.register('hireDate')} /></Field>
          <div className="sm:col-span-2"><button className="btn btn-primary">Save employee</button></div>
        </form>
      </Modal>
    </div>
  );
}
