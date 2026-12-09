import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bookmark,
  Calendar,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  Ticket,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardLayout() {
  const { isAuthenticated, isAdmin, loading, profile, user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-600">Loading workspace...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth?mode=login" state={{ from: location.pathname + location.search }} replace />;
  }

  const navLinks = [
    { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, exact: true },
    { label: 'Discover Events', to: '/events', icon: Compass },
    { label: 'Hackathons', to: '/events?category=hackathons', icon: Calendar },
    { label: 'Conferences', to: '/events?category=technology-conferences', icon: Calendar },
    { label: 'My Budget', to: '/dashboard/budget', icon: Bookmark },
    { label: 'Bookings & Apps', to: '/dashboard/bookings', icon: Ticket },
    { label: 'Submit Event', to: '/dashboard/submit', icon: PlusCircle },
    { label: 'My Activity', to: '/dashboard/activity', icon: Activity },
    { label: 'My Profile', to: '/dashboard/profile', icon: User },
    { label: 'Settings', to: '/dashboard/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const renderLinks = (onItemClick) => (
    <nav className="space-y-1" aria-label="Workspace navigation">
      {navLinks.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? location.pathname === item.to
          : location.pathname + location.search === item.to ||
            (item.to.startsWith('/dashboard/') && location.pathname === item.to);
        return (
          <Link
            key={item.label}
            to={item.to}
            onClick={onItemClick}
            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              active
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}

      {isAdmin && (
        <Link
          to="/admin"
          onClick={onItemClick}
          className="flex items-center gap-3 px-3 py-2 text-sm font-semibold rounded-lg text-white bg-slate-900 border border-slate-800 hover:border-blue-500 mt-4"
        >
          <Shield className="w-4 h-4 shrink-0 text-blue-400" aria-hidden="true" />
          <span>Admin Console</span>
        </Link>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Architectural Dark Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-slate-950 text-white border-r border-slate-800 shrink-0">
        <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
          <Link to="/" className="font-display text-lg font-bold text-white flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect width="24" height="24" rx="6" fill="#1E293B" />
              <path d="M7 7V17M11.5 7L17 17M17 7V17" stroke="#3B82F6" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>InTech</span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{renderLinks()}</div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">
              {profile?.display_name || user?.email}
            </div>
            <div className="text-slate-400 truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 border border-slate-800 rounded-lg hover:bg-slate-900 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden bg-slate-950 text-white border-b border-slate-800 px-4 h-14 flex items-center justify-between sticky top-0 z-30">
        <Link to="/" className="font-display text-lg font-bold text-white flex items-center gap-2">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="6" fill="#1E293B" />
            <path d="M7 7V17M11.5 7L17 17M17 7V17" stroke="#3B82F6" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>InTech</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle workspace menu"
          className="p-2 rounded-lg text-slate-300 hover:bg-slate-900"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-slate-950 text-white border-b border-slate-800 p-4 space-y-3">
          {renderLinks(() => setMobileMenuOpen(false))}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-300 border border-rose-900/60 rounded-lg hover:bg-rose-950/40"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
