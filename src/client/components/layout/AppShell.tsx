import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Bolt, ChartNoAxesCombined, ChevronDown, CircleGauge, House, LogOut, Menu, Settings, X, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const navigation = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/appliances', label: 'Appliances', icon: Bolt },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
  { to: '/threshold', label: 'Threshold', icon: CircleGauge },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const pageTitles: Record<string, string> = {
  '/': 'Home',
  '/appliances': 'Appliances',
  '/appliances/new': 'Add appliance',
  '/reports': 'Reports',
  '/threshold': 'Threshold',
  '/settings': 'Settings',
};

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true"><Zap size={20} fill="currentColor" strokeWidth={2.4} /></span>
      {!compact && <span className="brand-wordmark">Watt<span>-</span>Wise</span>}
    </div>
  );
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const title = pageTitles[location.pathname] ?? (location.pathname.includes('/edit') ? 'Edit appliance' : 'Watt-Wise');

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutOpen(false);
      navigate('/login', { replace: true });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to log out. Please try again.', 'error');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
        <div className="sidebar-brand-row"><Brand /><button className="icon-button mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={20} /></button></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`} onClick={() => setMobileOpen(false)}>
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><Activity size={17} /></div>
          <div><strong>Estimate mode</strong><span>Based on your inputs</span></div>
        </div>
        <div className="sidebar-footer"><span className="sidebar-dot" /> Personal household</div>
      </aside>

      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}

      <main className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="topbar-heading"><span className="eyebrow">WATT-WISE / HOUSEHOLD</span><h1>{title}</h1></div>
          <div className="topbar-right">
            <div className="estimate-mode-pill"><span className="status-dot" /> Estimate mode</div>
            <div className="profile-wrap">
              <button type="button" className="profile-trigger" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>
                <span className="avatar">{user?.fullName?.trim().charAt(0).toUpperCase() || 'W'}</span>
                <span className="profile-name">{user?.fullName || 'Household user'}</span><ChevronDown size={15} />
              </button>
              {profileOpen && <div className="profile-menu"><div className="profile-menu-user"><strong>{user?.fullName}</strong><span>@{user?.username}</span></div><button type="button" onClick={() => { setProfileOpen(false); setLogoutOpen(true); }}><LogOut size={16} />Log out</button></div>}
            </div>
          </div>
        </header>
        <div className="mobile-brand"><Brand compact /><span>Watt-Wise</span></div>
        <div className="page-content"><Outlet /></div>
        <footer className="app-footer"><span>Watt-Wise</span><span>Educational estimate · Not an official bill</span></footer>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}><Icon size={19} /><span>{label}</span></NavLink>)}
      </nav>

      {logoutOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !loggingOut) setLogoutOpen(false); }}>
        <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="logout-title">
          <div className="dialog-icon"><LogOut size={20} /></div><h2 id="logout-title">Log out of Watt-Wise?</h2><p>Are you sure you want to log out? Your appliance records stay saved.</p>
          <div className="dialog-actions"><button className="button button-secondary" disabled={loggingOut} onClick={() => setLogoutOpen(false)}>Cancel</button><button className="button button-primary" disabled={loggingOut} onClick={() => void confirmLogout()}>{loggingOut ? 'Logging out…' : 'Yes, Log Out'}</button></div>
        </section>
      </div>}
    </div>
  );
}
