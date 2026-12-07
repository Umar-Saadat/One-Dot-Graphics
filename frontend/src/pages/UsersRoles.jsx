import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/services/api';
import { errorMessage } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { useToast } from '@/context/ToastContext';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').or(z.literal('')).optional(),
  roleId: z.coerce.number().int().positive('Choose a role'),
  phone: z.string().optional(),
  status: z.enum(['active', 'inactive']),
});

export default function UsersRoles() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selected, setSelected] = useState([]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', roleId: '', phone: '', status: 'active' } });
  const { rows, meta, loading, reload } = usePagedList(() => api.users({ page, limit: 10 }), [page]);

  function loadAccess() {
    api.roles().then((response) => {
      setRoles(response.data.data);
      const staff = response.data.data.find((role) => role.name === 'staff');
      setSelected((staff?.permissions || []).map((item) => item.id));
    });
    api.permissions().then((response) => setPermissions(response.data.data));
  }
  useEffect(() => { loadAccess(); if (params.get('new') === '1') setOpen(true); }, [params]);

  async function onSubmit(values) {
    try {
      await api.saveUser({ ...values, password: values.password || undefined, phone: values.phone || null }, editing?.id);
      toast('User saved.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  async function savePermissions() {
    const staff = roles.find((role) => role.name === 'staff');
    try {
      await api.saveRolePermissions(staff.id, selected);
      toast('Staff permissions updated. Staff should sign in again.');
      loadAccess();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  const grouped = permissions.reduce((acc, permission) => {
    acc[permission.module] = acc[permission.module] || [];
    acc[permission.module].push(permission);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Access</p><h1 className="text-3xl font-extrabold">Users & Roles</h1></div><button className="btn btn-primary" type="button" onClick={() => { setEditing(null); form.reset({ name: '', email: '', password: '', roleId: roles[0]?.id || '', phone: '', status: 'active' }); setOpen(true); }}>Add User</button></div>
      <article className="card p-4">
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No users" message="Create a staff login to share the press workload." /> : (
          <table className="data"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td className="font-semibold">{row.name}</td><td>{row.email}</td><td>{row.role_label}</td><td><StatusBadge value={row.status} /></td><td><button type="button" className="text-sm text-violet-400" onClick={() => { setEditing(row); form.reset({ name: row.name, email: row.email, password: '', roleId: row.role_id, phone: row.phone || '', status: row.status }); setOpen(true); }}>Edit</button></td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <article className="card p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold">Staff permissions</h2><button className="btn btn-primary" type="button" onClick={savePermissions}>Save permissions</button></div>
        <div className="grid gap-4 md:grid-cols-3">
          {Object.entries(grouped).map(([module, items]) => (
            <div key={module} className="rounded-2xl border border-[var(--line)] p-3">
              <p className="mb-2 text-sm font-extrabold capitalize">{module}</p>
              {items.map((permission) => (
                <label key={permission.id} className="flex items-center gap-2 py-1 text-sm">
                  <input type="checkbox" checked={selected.includes(permission.id)} onChange={(event) => setSelected(event.target.checked ? [...selected, permission.id] : selected.filter((id) => id !== permission.id))} />
                  {permission.action}
                </label>
              ))}
            </div>
          ))}
        </div>
      </article>
      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit user' : 'Add user'}>
        <form className="grid gap-3" onSubmit={form.handleSubmit(onSubmit)}>
          <Field label="Name" error={form.formState.errors.name?.message}><input className="field" {...form.register('name')} /></Field>
          <Field label="Email" error={form.formState.errors.email?.message}><input className="field" {...form.register('email')} /></Field>
          <Field label={editing ? 'New password (optional)' : 'Password'} error={form.formState.errors.password?.message}><input className="field" type="password" {...form.register('password')} /></Field>
          <Field label="Role" error={form.formState.errors.roleId?.message}><select className="select" {...form.register('roleId')}>{roles.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}</select></Field>
          <Field label="Phone"><input className="field" {...form.register('phone')} /></Field>
          <Field label="Status"><select className="select" {...form.register('status')}><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
          <button className="btn btn-primary">Save user</button>
        </form>
      </Modal>
    </div>
  );
}
