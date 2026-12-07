import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, timeAgo } from '@/utils/format';

export default function StaffDashboard({ user, data }) {
  const cards = [
    ['Assigned jobs', data.stats.assigned],
    ['Completed', data.stats.completed],
    ['Still open', data.stats.pending],
    ['Due today', data.stats.dueToday],
    ['Overdue', data.stats.overdue],
  ];

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <p className="text-sm font-semibold text-[#356AE6]">Staff workspace</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{user?.name}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Jobs assigned to you, deadlines, and notifications. Company revenue, profit, expenses, and salaries stay with the accounts team.
        </p>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value]) => (
          <article key={label} className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
            <p className="mt-1 text-[20px] font-semibold">{value}</p>
          </article>
        ))}
      </section>
      <section className="grid gap-4 xl:grid-cols-12">
        <article className="card p-5 xl:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-extrabold">My jobs</h2>
            <Link to="/production/jobs" className="text-sm font-bold text-[#356AE6]">Open production</Link>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Job</th><th>Customer</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {data.jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <p className="font-semibold">{job.title}</p>
                      <p className="text-xs text-[var(--muted)]">{job.job_no}{job.order_no ? ` · ${job.order_no}` : ''}</p>
                    </td>
                    <td>{job.customer_name || '—'}</td>
                    <td>{formatDate(job.due_date)}</td>
                    <td><StatusBadge value={job.status} /></td>
                  </tr>
                ))}
                {!data.jobs.length && <tr><td colSpan={4}>No jobs are assigned to your employee profile yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </article>
        <article className="card p-5 xl:col-span-4">
          <h2 className="mb-3 font-extrabold">Notifications</h2>
          <div className="space-y-3">
            {data.notifications.map((note) => (
              <div key={note.id}>
                <p className="text-sm font-bold">{note.title}</p>
                <p className="text-xs text-[var(--muted)]">{note.message}</p>
                <p className="text-[11px] text-[var(--muted)]">{timeAgo(note.created_at)}</p>
              </div>
            ))}
            {!data.notifications.length && <p className="text-sm text-[var(--muted)]">Nothing new.</p>}
          </div>
        </article>
      </section>
    </div>
  );
}
