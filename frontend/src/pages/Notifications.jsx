import { useState } from 'react';
import { api } from '@/services/api';
import { timeAgo } from '@/utils/format';
import { usePagedList } from '@/hooks/usePagedList';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, TableSkeleton } from '@/components/common/EmptyState';
import { useToast } from '@/context/ToastContext';

export default function Notifications() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const { rows, meta, loading, reload } = usePagedList(() => api.notifications({ page, limit: 12, unread: unread ? 'true' : undefined }), [page, unread]);

  async function readAll() {
    await api.readAllNotifications();
    toast('Notifications marked read.');
    reload();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-violet-400">Alerts</p><h1 className="text-3xl font-extrabold">Notifications</h1></div><button className="btn btn-ghost" type="button" onClick={readAll}>Mark all read</button></div>
      <div className="flex gap-2"><button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${!unread ? 'bg-violet-600 text-white' : 'bg-[var(--card)]'}`} onClick={() => { setPage(1); setUnread(false); }}>All</button><button type="button" className={`rounded-full px-4 py-2 text-sm font-bold ${unread ? 'bg-violet-600 text-white' : 'bg-[var(--card)]'}`} onClick={() => { setPage(1); setUnread(true); }}>Unread</button></div>
      <article className="card divide-y divide-[var(--line)]">
        {loading ? <TableSkeleton /> : rows.length === 0 ? <EmptyState title="You're caught up" message="Low stock, new orders, and payments show up here." /> : rows.map((row) => (
          <button key={row.id} type="button" className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left hover:bg-violet-500/5" onClick={async () => { await api.readNotification(row.id); reload(); }}>
            <span>
              <span className="block font-bold">{row.title}</span>
              <span className="text-sm text-[var(--muted)]">{row.message}</span>
            </span>
            <span className="shrink-0 text-xs text-[var(--muted)]">{timeAgo(row.created_at)}{row.is_read ? '' : ' · new'}</span>
          </button>
        ))}
      </article>
      <Pagination meta={meta} page={page} onPage={setPage} />
    </div>
  );
}
