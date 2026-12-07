import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AlertTriangle, Box, CheckCircle2, ShoppingCart, TrendingUp, Wallet, FilePlus2, UserPlus, PackageSearch, ClipboardPlus, BarChart3, UserRoundPlus } from 'lucide-react';
import { api } from '@/services/api';
import { money, timeAgo } from '@/utils/format';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PrinterArt } from '@/components/dashboard/PrinterArt';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import StaffDashboard from '@/pages/StaffDashboard';

const ranges = [
  ['today', 'Today'],
  ['7d', '7 days'],
  ['30d', '30 days'],
  ['90d', '90 days'],
  ['month', 'This month'],
  ['last_month', 'Last month'],
  ['year', 'This year'],
];
const pieColors = ['#356AE6', '#527CF0', '#16A36A', '#E9A23B', '#E05252', '#101B33'];

export default function Dashboard() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [donut, setDonut] = useState('stock');
  const [panel, setPanel] = useState('notes');

  useEffect(() => {
    setLoading(true);
    const params = customFrom && customTo ? { from: customFrom, to: customTo } : { range };
    api.dashboard(params).then((response) => setData(response.data.data)).finally(() => setLoading(false));
  }, [range, customFrom, customTo]);

  if (loading || !data) {
    return <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="card h-36 animate-pulse bg-[var(--skeleton)]" />)}</div>;
  }

  if (data.scope === 'staff') return <StaffDashboard user={user} data={data} />;

  const stats = data.stats;
  const dark = theme === 'dark';
  const stockPie = [
    { name: 'In Stock', value: data.stockStatus.counts.inStock },
    { name: 'Low Stock', value: data.stockStatus.counts.lowStock },
    { name: 'Out of Stock', value: data.stockStatus.counts.outOfStock },
  ];
  const statusPie = data.orderStatus.map((row) => ({ name: row.status, value: Number(row.count) }));
  const breakdown = data.breakdown.map((row) => ({ name: row.name, value: Number(row.value) }));
  const activePie = donut === 'orders' ? statusPie : dark ? breakdown : stockPie;

  const actions = [
    { label: 'New Invoice', icon: FilePlus2, to: '/invoices?new=1', className: 'bg-violet-500/15 text-violet-500' },
    { label: 'Add Customer', icon: UserPlus, to: '/customers?new=1', className: 'bg-emerald-500/15 text-emerald-500' },
    { label: 'Check Stock', icon: PackageSearch, to: '/inventory', className: 'bg-amber-500/15 text-amber-500' },
    { label: 'New Order', icon: ClipboardPlus, to: '/orders?new=1', className: 'bg-sky-500/15 text-sky-500' },
    { label: 'View Reports', icon: BarChart3, to: '/reports', className: 'bg-fuchsia-500/15 text-fuchsia-500' },
    { label: 'Add User', icon: UserRoundPlus, to: '/users?new=1', className: 'bg-rose-500/15 text-rose-500' },
  ];

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-[var(--muted)]">Dashboard</p>
          <h1>Welcome back, {user?.name}</h1>
          <p className="mt-1 text-[13px] text-[var(--muted)]">Here is the press for the selected period.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-[12px]">
          <span className="rounded-md border border-[var(--line)] bg-[var(--card)] px-2.5 py-1">Pending {stats.pendingOrders}</span>
          <span className="rounded-md border border-[var(--line)] bg-[var(--card)] px-2.5 py-1">Completed {stats.completedOrders}</span>
          <span className="rounded-md border border-[var(--line)] bg-[var(--card)] px-2.5 py-1">Customers {stats.activeCustomers}</span>
          <span className="rounded-md border border-[var(--line)] bg-[var(--card)] px-2.5 py-1">Profit {money(stats.netProfit)}</span>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's Sales" value={money(stats.todaySales)} change={stats.todaySalesChange} icon={ShoppingCart} tone="blue" series={data.sparklines.sales} />
        <StatCard label="Monthly Revenue" value={money(stats.monthlyRevenue)} change={stats.monthlyRevenueChange} icon={TrendingUp} tone="green" series={data.sparklines.sales} />
        <StatCard label="Total Profit" value={money(stats.totalProfit)} change={stats.totalProfitChange} icon={Wallet} tone="purple" series={data.sparklines.profit} />
        <StatCard label={dark ? 'Total Stock Value' : 'Total Orders'} value={dark ? money(stats.stockValue) : String(stats.totalOrders)} change={stats.totalOrdersChange} icon={Box} tone="orange" series={data.sparklines.orders} />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="card p-5 xl:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Sales Overview</h2>
              <p className="text-[12px] text-[var(--muted)]">{money(stats.monthlyRevenue)} in the selected range</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {ranges.map(([value, label]) => (
                <button key={value} type="button" onClick={() => { setCustomFrom(''); setCustomTo(''); setRange(value); }} className={`rounded-full px-3 py-1 text-xs font-bold ${range === value && !(customFrom && customTo) ? 'bg-[#356AE6] text-white' : 'text-[var(--muted)]'}`}>{label}</button>
              ))}
              <input className="field w-36 py-1" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} aria-label="From" />
              <input className="field w-36 py-1" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} aria-label="To" />
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {dark ? (
                <BarChart data={data.salesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#93a0c2', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#93a0c2', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="sales" fill="#356AE6" radius={[8, 8, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={data.salesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  <Area type="linear" dataKey="sales" name="Sales" stroke="#356AE6" fill="rgba(53,106,230,0.15)" strokeWidth={2} />
                  <Area type="linear" dataKey="profit" name="Profit" stroke="#16A36A" fill="rgba(22,163,106,0.12)" strokeWidth={2} />
                  <Area type="linear" dataKey="expenses" name="Expenses" stroke="#f59e0b" fill="rgba(245,158,11,0.1)" strokeWidth={2} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </article>

        <article className="card p-5 xl:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-extrabold">{dark && donut !== 'orders' ? 'Business Breakdown' : donut === 'orders' ? 'Order Status' : 'Stock Status'}</h2>
            <button type="button" className="text-xs font-bold text-violet-500" onClick={() => setDonut(donut === 'stock' ? 'orders' : 'stock')}>{donut === 'stock' ? 'Orders' : 'Stock'}</button>
          </div>
          <div className="relative h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={activePie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={80} paddingAngle={3}>
                  {activePie.map((entry, index) => <Cell key={entry.name} fill={donut === 'stock' && !dark ? ['#22c55e', '#f59e0b', '#f43f5e'][index] : pieColors[index % pieColors.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            {donut === 'stock' && !dark && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <p className="text-2xl font-extrabold">{data.stockStatus.inStock}%</p>
                  <p className="text-xs text-[var(--muted)]">In Stock</p>
                </div>
              </div>
            )}
          </div>
          <ul className="space-y-2 text-sm">
            {activePie.map((item, index) => (
              <li key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 capitalize"><span className="h-2.5 w-2.5 rounded-full" style={{ background: pieColors[index % pieColors.length] }} />{item.name}</span>
                <span className="font-bold">{donut === 'stock' && !dark ? `${Math.round((item.value / Math.max(1, stockPie.reduce((sum, row) => sum + row.value, 0))) * 100)}%` : dark && donut !== 'orders' ? money(item.value) : item.value}</span>
              </li>
            ))}
          </ul>
          {data.attentionCount > 0 && (
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-rose-500/10 px-3 py-2 text-sm text-rose-500">
              <span className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} /> {data.attentionCount} items need attention</span>
              <Link to="/inventory" className="font-bold">View</Link>
            </div>
          )}
        </article>

        <article className="card p-5 xl:col-span-3">
          {dark ? (
            <>
              <h2 className="mb-3 font-extrabold">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                {actions.slice(0, 4).map((action) => (
                  <button key={action.label} type="button" onClick={() => navigate(action.to)} className={`rounded-2xl p-4 text-left ${action.className}`}>
                    <action.icon size={18} />
                    <span className="mt-3 block text-sm font-bold">{action.label}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-extrabold">{panel === 'notes' ? 'Recent Notifications' : 'Recent Transactions'}</h2>
                <button type="button" className="text-xs font-bold text-violet-500" onClick={() => setPanel(panel === 'notes' ? 'money' : 'notes')}>{panel === 'notes' ? 'Transactions' : 'Alerts'}</button>
              </div>
              <div className="space-y-3">
                {(panel === 'notes' ? data.notifications : data.transactions).slice(0, 4).map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${item.type === 'warning' || item.type === 'alert' ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                      {item.type === 'warning' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{item.title || item.customer_name}</p>
                      <p className="text-xs text-[var(--muted)]">{item.message || `${item.payment_no} · ${money(item.amount)}`}</p>
                      <p className="text-[11px] text-[var(--muted)]">{timeAgo(item.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="card p-5 xl:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-extrabold">Recent Orders</h2>
            <Link to="/orders" className="text-sm font-bold text-violet-500">View All →</Link>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>#</th><th>Customer</th><th>Service</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {data.recentOrders.map((order, index) => (
                  <tr key={order.id} className="cursor-pointer" onClick={() => navigate(`/orders/${order.id}`)}>
                    <td>{order.order_no}</td>
                    <td className="font-semibold">{order.customer_name}</td>
                    <td>{order.service}</td>
                    <td>{money(order.total)}</td>
                    <td><StatusBadge value={order.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="card p-5 xl:col-span-3">
          {dark ? (
            <>
              <div className="mb-3 flex items-center justify-between"><h2 className="font-extrabold">Stock Alerts</h2><Link to="/inventory" className="text-xs font-bold text-violet-500">View All</Link></div>
              <div className="space-y-3">
                {data.stockAlerts.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{item.name}</p>
                      <p className="text-xs text-[var(--muted)]">{item.quantity} {item.unit} · min {item.min_quantity}</p>
                    </div>
                    <StatusBadge value={item.stock_status} />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="mb-3 font-extrabold">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-3">
                {actions.map((action) => (
                  <button key={action.label} type="button" onClick={() => navigate(action.to)} className={`rounded-2xl p-3 text-left ${action.className}`}>
                    <action.icon size={18} />
                    <span className="mt-2 block text-xs font-bold">{action.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </article>
        <article className="relative overflow-hidden rounded-[22px] bg-[#101B33] p-5 text-white xl:col-span-3">
          <p className="text-lg font-extrabold leading-tight">Grow Your Business with One Dot Graphics</p>
          <p className="mt-2 text-sm text-white/80">Smart management. Better results.</p>
          <PrinterArt className="mt-2 h-24 w-full" />
          <button type="button" className="btn mt-3 bg-white text-[#101B33]" onClick={() => navigate('/reports')}>View Reports →</button>
        </article>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Low stock</p><p className="text-2xl font-extrabold">{stats.lowStock}</p></article>
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Active jobs</p><p className="text-2xl font-extrabold">{stats.activeJobs}</p></article>
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Overdue jobs</p><p className="text-2xl font-extrabold">{stats.overdueJobs}</p></article>
        <article className="card p-4"><p className="text-xs uppercase text-[var(--muted)]">Expenses in range</p><p className="text-2xl font-extrabold">{money(stats.totalExpenses)}</p></article>
      </section>
      {data.formula && <p className="text-sm text-[var(--muted)]">{data.formula}</p>}
      <section className="grid gap-4 xl:grid-cols-2">
        <article className="card p-5">
          <h2 className="mb-3 font-extrabold">Payments by method</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.paymentMethods || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="method" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="amount" fill="#356AE6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="card p-5">
          <h2 className="mb-3 font-extrabold">New customers</h2>
          <ul className="space-y-2 text-sm">
            {(data.recentCustomers || []).map((customer) => (
              <li key={customer.id} className="flex justify-between gap-3">
                <Link to={`/customers/${customer.id}`} className="font-semibold">{customer.name}</Link>
                <span className="text-[var(--muted)]">{customer.city}</span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
