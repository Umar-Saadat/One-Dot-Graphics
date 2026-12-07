import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Moon, PanelLeft, Search, Sun } from 'lucide-react';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { timeAgo } from '@/utils/format';

const destinations = {
  customer: (id) => `/customers/${id}`,
  order: (id) => `/orders/${id}`,
  inventory: () => '/inventory',
  invoice: (id) => `/invoices/${id}`,
};

export function Header({ onMenu, onCollapse, unread = 0, onRead }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const crumb = location.pathname === '/' ? 'Dashboard' : location.pathname.split('/').filter(Boolean)[0].replace(/-/g, ' ');
  const today = new Date().toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [openSearch, setOpenSearch] = useState(false);
  const [openNotes, setOpenNotes] = useState(false);
  const [openUser, setOpenUser] = useState(false);
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    function onKey(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (query.trim().length < 1) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api.search(query.trim()).then((response) => setResults(response.data.data)).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  async function loadNotes() {
    const response = await api.notifications({ limit: 6 });
    setNotes(response.data.data);
    setOpenNotes(true);
    setOpenUser(false);
  }

  const initials = user?.name?.split(' ').map((part) => part[0]).slice(0, 2).join('') || 'OG';

  return (
    <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-[var(--line)] bg-[var(--header)] px-3 py-2 backdrop-blur-xl lg:px-4">
      <button className="btn btn-ghost px-2 py-2 lg:hidden" type="button" onClick={onMenu} aria-label="Open menu"><Menu size={18} /></button>
      <button className="btn btn-ghost hidden px-2 py-2 lg:inline-flex" type="button" onClick={onCollapse} aria-label="Collapse sidebar"><PanelLeft size={18} /></button>
      <p className="hidden min-w-[120px] text-[13px] font-semibold capitalize text-[var(--text)] xl:block">{crumb}</p>
      <div className="relative mx-auto w-full max-w-xl">
        <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        <input
          id="global-search"
          className="field rounded-full py-2.5 pl-11 pr-24"
          placeholder="Search products, orders, or anything..."
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpenSearch(true); }}
          onFocus={() => setOpenSearch(true)}
        />
        <span className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-lg border border-[var(--line)] px-2 py-0.5 text-xs text-[var(--muted)] sm:inline">Ctrl + K</span>
        {openSearch && results.length > 0 && (
          <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-2xl">
            {results.map((result) => (
              <button
                key={`${result.type}-${result.id}`}
                type="button"
                className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-violet-500/10"
                onClick={() => {
                  navigate(destinations[result.type](result.id));
                  setOpenSearch(false);
                  setQuery('');
                }}
              >
                <span>
                  <span className="block text-sm font-semibold">{result.title}</span>
                  <span className="text-xs text-[var(--muted)]">{result.subtitle}</span>
                </span>
                <span className="text-xs uppercase text-[var(--muted)]">{result.type}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-[12px] text-[var(--muted)] lg:inline">{today}</span>
        <button className="btn btn-ghost px-2 py-2" type="button" onClick={toggle} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="relative">
          <button className="btn btn-ghost relative px-2 py-2" type="button" onClick={loadNotes} aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
          </button>
          {openNotes && (
            <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-2xl">
              {notes.map((note) => (
                <button key={note.id} type="button" className="w-full rounded-xl px-3 py-2 text-left hover:bg-violet-500/10" onClick={() => { api.readNotification(note.id); onRead(); setOpenNotes(false); navigate('/notifications'); }}>
                  <span className="block text-sm font-semibold">{note.title}</span>
                  <span className="block text-xs text-[var(--muted)]">{note.message}</span>
                  <span className="text-[11px] text-violet-400">{timeAgo(note.created_at)}</span>
                </button>
              ))}
              {!notes.length && <p className="px-3 py-4 text-sm text-[var(--muted)]">No notifications yet.</p>}
            </div>
          )}
        </div>
        <div className="relative">
          <button type="button" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-white/5" onClick={() => { setOpenUser((value) => !value); setOpenNotes(false); }}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#10192b] text-[11px] font-semibold text-white">{initials}</span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-bold leading-tight">{user?.name}</span>
              <span className="block text-[11px] text-[var(--muted)]">{user?.roleLabel}</span>
            </span>
          </button>
          {openUser && (
            <div className="absolute right-0 z-20 mt-2 w-48 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-2xl">
              <button type="button" className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-violet-500/10" onClick={() => { setOpenUser(false); navigate('/settings'); }}>Settings</button>
              <button type="button" className="w-full rounded-xl px-3 py-2 text-left text-sm text-rose-500 hover:bg-rose-500/10" onClick={logout}>Log out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
