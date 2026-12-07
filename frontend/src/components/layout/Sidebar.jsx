import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, Briefcase, ClipboardList, Factory, LayoutDashboard,
  LogOut, Package, Receipt, ScrollText, Settings, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { useAuth } from '@/context/AuthContext';

const adminItems = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Customers', to: '/customers', icon: Users, permission: 'customers.view' },
  { label: 'Invoices & Bills', to: '/invoices', icon: Receipt, permission: 'invoices.view' },
  { label: 'Quotations', to: '/quotations', icon: Receipt, permission: 'quotations.view' },
  { label: 'Sales', to: '/sales', icon: TrendingUp, permission: 'orders.view' },
  { label: 'Inventory & Stock', to: '/inventory', icon: Package, permission: 'inventory.view' },
  { label: 'Printing & Production', to: '/production/jobs', icon: Factory, permission: 'jobs.view' },
  { label: 'Expenses', to: '/expenses', icon: Wallet, permission: 'expenses.view' },
  { label: 'Profit & Revenue', to: '/finance', icon: BarChart3, finance: true },
  { label: 'Employees & Staff', to: '/employees', icon: Briefcase, permission: 'employees.view' },
  { label: 'Users & Roles', to: '/users', icon: Users, permission: 'users.view' },
  { label: 'Reports & Analytics', to: '/reports', icon: BarChart3, permission: 'reports.view' },
  { label: 'Notifications', to: '/notifications', icon: Bell, permission: 'notifications.view', badge: true },
  { label: 'Settings', to: '/settings', icon: Settings, permission: 'settings.view' },
  { label: 'Audit Logs', to: '/logs', icon: ScrollText, permission: 'logs.view' },
];

const staffItems = [
  { label: 'My Dashboard', to: '/', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'My Assigned Jobs', to: '/production/jobs', icon: Factory, permission: 'jobs.view' },
  { label: 'Customers', to: '/customers', icon: Users, permission: 'customers.view' },
  { label: 'Orders', to: '/orders', icon: ClipboardList, permission: 'orders.view' },
  { label: 'Invoices', to: '/invoices', icon: Receipt, permission: 'invoices.view' },
  { label: 'Printing & Production', to: '/production/jobs', icon: Factory, permission: 'jobs.view' },
  { label: 'Inventory', to: '/inventory', icon: Package, permission: 'inventory.view' },
  { label: 'My Tasks', to: '/tasks', icon: ClipboardList, permission: 'jobs.view' },
  { label: 'Notifications', to: '/notifications', icon: Bell, permission: 'notifications.view', badge: true },
  { label: 'My Profile', to: '/profile', icon: Settings },
];

export function Sidebar({ open, collapsed, onNavigate, unread = 0 }) {
  const { can, seesFinance, logout, user } = useAuth();
  const navigate = useNavigate();
  const source = seesFinance ? adminItems : staffItems;
  const visible = source.filter((item) => {
    if (item.finance) return seesFinance;
    return !item.permission || can(item.permission);
  });

  return (
    <aside className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col bg-[var(--sidebar)] text-white transition-all duration-200 ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 ${collapsed ? 'w-[76px]' : 'w-[240px]'}`}>
      <div className="flex items-center gap-2.5 px-3 py-4">
        <Logo />
        {!collapsed && (
          <div>
            <p className="text-[15px] font-extrabold leading-tight">One Dot Graphics</p>
            <p className="text-[11px] font-medium text-white/60">{seesFinance ? 'Administration' : 'Staff workspace'}</p>
          </div>
        )}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {visible.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.to === '/'}
            title={collapsed ? item.label : undefined}
            onClick={onNavigate}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <item.icon size={18} />
            {!collapsed && <span className="flex-1">{item.label}</span>}
            {!collapsed && item.badge && unread > 0 ? <span className="rounded-full bg-[#E05252] px-2 py-0.5 text-[11px]">{unread}</span> : null}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        {!collapsed && <p className="px-3 pb-2 text-xs text-white/50">{user?.roleLabel}</p>}
        <button
          type="button"
          className="nav-item"
          onClick={async () => { await logout(); navigate('/login'); }}
        >
          <LogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
