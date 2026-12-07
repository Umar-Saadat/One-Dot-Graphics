import { useState } from 'react';
import { api } from '@/services/api';
import { formatDate, timeAgo } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';

export default function ActivityLogs() {
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);
  const { rows, meta, loading } = usePagedList(() => api.logs({ search, module, page, limit: 15 }), [search, module, page]);
  return (
    <div className="space-y-4">
      <div><p className="text-sm font-semibold text-violet-400">System</p><h1 className="text-3xl font-extrabold">System Logs</h1></div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2">
          <input className="field max-w-sm" placeholder="Search activity" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          <select className="select max-w-[180px]" value={module} onChange={(event) => { setPage(1); setModule(event.target.value); }}>
            <option value="">All modules</option>
            {['auth', 'customers', 'orders', 'jobs', 'inventory', 'purchases', 'quotations', 'invoices', 'payments', 'expenses', 'employees', 'users'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No activity" message="Changes made in the ERP are recorded here." /> : (
          <table className="data"><thead><tr><th>When</th><th>User</th><th>Module</th><th>Action</th><th>Details</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}><td>{formatDate(row.created_at)} · {timeAgo(row.created_at)}</td><td>{row.user_name || 'System'}</td><td className="capitalize">{row.module}</td><td>{row.action}</td><td>{row.details}</td></tr>)}</tbody>
          </table>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
    </div>
  );
}
