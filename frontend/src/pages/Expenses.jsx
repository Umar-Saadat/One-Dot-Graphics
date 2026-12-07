import { useState } from 'react';
import { api } from '@/services/api';
import { money, formatDate, errorMessage, todayInput } from '@/utils/format';
import { expenseCategories } from '@/utils/constants';
import { usePagedList } from '@/hooks/usePagedList';
import { Modal, Field } from '@/components/common/Modal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const blank = { category: 'Supplies', description: '', amount: '', method: 'cash', expenseDate: todayInput(), vendor: '', notes: '' };

export default function Expenses() {
  const toast = useToast();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const { rows, meta, loading, reload } = usePagedList(() => api.expenses({ search, category, page, limit: 10 }), [search, category, page]);

  async function save(event) {
    event.preventDefault();
    try {
      await api.saveExpense({ ...form, amount: Number(form.amount), expenseDate: form.expenseDate || null }, editing?.id);
      toast('Expense saved.');
      setOpen(false);
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Finance</p><h1 className="text-3xl font-extrabold">Expenses</h1><p className="text-sm text-[var(--muted)]">{meta ? `Showing ${money(meta.amount)} in the current filter` : ''}</p></div>{can('expenses.create') && <button className="btn btn-primary" type="button" onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}>Add Expense</button>}</div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2"><input className="field max-w-sm" placeholder="Search expenses" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><select className="select max-w-[180px]" value={category} onChange={(event) => { setPage(1); setCategory(event.target.value); }}><option value="">All categories</option>{expenseCategories.map((item) => <option key={item}>{item}</option>)}</select></div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No expenses" message="Record rent, salaries, utilities, and press costs." /> : (
          <table className="data"><thead><tr><th>No</th><th>Category</th><th>Description</th><th>Vendor</th><th>Method</th><th>Amount</th><th>Date</th><th></th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td>{row.expense_no}</td><td>{row.category}</td><td>{row.description}</td><td>{row.vendor || '—'}</td><td>{row.method}</td><td>{money(row.amount)}</td><td>{formatDate(row.expense_date)}</td><td className="space-x-2 text-sm">{can('expenses.update') && <button type="button" className="text-violet-400" onClick={() => { setEditing(row); setForm({ category: row.category, description: row.description, amount: row.amount, method: row.method, expenseDate: row.expense_date, vendor: row.vendor || '', notes: row.notes || '' }); setOpen(true); }}>Edit</button>}{can('expenses.delete') && <button type="button" className="text-rose-400" onClick={async () => { await api.deleteExpense(row.id); reload(); }}>Delete</button>}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
      <Modal open={open} onOpenChange={setOpen} title={editing ? 'Edit expense' : 'Add expense'}>
        <form className="grid gap-3" onSubmit={save}>
          <Field label="Category"><select className="select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{expenseCategories.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Description"><input className="field" required value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
          <Field label="Amount"><input className="field" type="number" min="0.01" step="0.01" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></Field>
          <Field label="Method"><select className="select" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option value="cash">Cash</option><option value="bank">Bank</option></select></Field>
          <Field label="Vendor"><input className="field" value={form.vendor} onChange={(event) => setForm({ ...form, vendor: event.target.value })} /></Field>
          <Field label="Date"><input className="field" type="date" value={form.expenseDate || ''} onChange={(event) => setForm({ ...form, expenseDate: event.target.value })} /></Field>
          <button className="btn btn-primary">Save expense</button>
        </form>
      </Modal>
    </div>
  );
}
