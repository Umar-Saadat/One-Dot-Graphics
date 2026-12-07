import { useState } from 'react';
import { api } from '@/services/api';
import { formatDate, timeAgo } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';

export default function StockMovements() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const { rows, meta, loading } = usePagedList(() => api.movements({ search, type, page, limit: 12 }), [search, type, page]);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-violet-400">Inventory</p>
        <h1 className="text-3xl font-extrabold">Stock Movements</h1>
        <p className="text-sm text-[var(--muted)]">Receipts, production usage, and quantity adjustments</p>
      </div>
      <article className="card p-4">
        <div className="mb-4 flex gap-2">
          <input className="field max-w-sm" placeholder="Search item or reference" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
          <select className="select max-w-[160px]" value={type} onChange={(event) => { setPage(1); setType(event.target.value); }}>
            <option value="">All types</option>
            <option value="in">In</option>
            <option value="out">Out</option>
            <option value="adjustment">Adjustment</option>
          </select>
        </div>
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="No movements" message="Purchases and job usage will appear here." /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>When</th><th>Item</th><th>Type</th><th>Quantity</th><th>Reference</th><th>Notes</th><th>By</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDate(row.created_at)} · {timeAgo(row.created_at)}</td>
                    <td className="font-semibold">{row.name}<span className="block text-xs text-[var(--muted)]">{row.sku}</span></td>
                    <td><StatusBadge value={row.type} /></td>
                    <td>{Number(row.quantity)} {row.unit}</td>
                    <td>{row.reference || '—'}</td>
                    <td>{row.notes || '—'}</td>
                    <td>{row.user_name || 'System'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} page={page} onPage={setPage} />
      </article>
    </div>
  );
}
