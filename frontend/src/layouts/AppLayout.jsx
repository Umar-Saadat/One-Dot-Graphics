import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

export function AppLayout() {
  const location = useLocation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unread, setUnread] = useState(0);

  function refreshUnread() {
    api.notifications({ limit: 1 }).then((response) => setUnread(response.data.meta?.unread || 0)).catch(() => {});
  }

  useEffect(() => {
    refreshUnread();
  }, []);

  return (
    <div className="app-bg app-shell min-h-screen">
      <Sidebar open={open} collapsed={collapsed} unread={unread} onNavigate={() => setOpen(false)} />
      {open && <button className="fixed inset-0 z-30 bg-black/50 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <div className={`app-frame min-w-0 transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[240px]'}`}>
        <Header onMenu={() => setOpen(true)} onCollapse={() => setCollapsed((value) => !value)} unread={unread} onRead={refreshUnread} />
        <main className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-4 lg:px-5">
          {user?.demoMode && (
            <div className="mb-3 rounded-lg border border-[#E9A23B]/40 bg-[#E9A23B]/10 px-3 py-2 text-[12px] text-[var(--text)]">
              Demo data is loaded. Figures are sample printing-press records for demonstration, not live company books.
            </div>
          )}
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
