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
        <div className="text-sm text-slate-600">Loading workspace...</div>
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
    { label: 'Conferences & Workshops', to: '/events?category=technology-conferences', icon: Calendar },
    { label: 'My Budget', to: '/dashboard/budget', icon: Bookmark },
    { label: 'Applications & Bookings', to: '/dashboard/bookings', icon: Ticket },
    { label: 'Upload an Event', to: '/dashboard/submit', icon: PlusCircle },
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
            className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              active
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
          className="flex items-center gap-3 px-3 py-2 text-sm font-semibold rounded-lg text-slate-900 bg-slate-100 hover:bg-slate-200 mt-3"
        >
          <Shield className="w-4 h-4 shrink-0 text-blue-600" aria-hidden="true" />
          <span>Admin Dashboard</span>
        </Link>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <Link to="/" className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect width="24" height="24" rx="6" fill="#0F172A" />
              <path d="M7 7V17M12 7L17 17M17 7V17" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>InTech</span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{renderLinks()}</div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-slate-900 truncate">
              {profile?.display_name || user?.email}
            </div>
            <div className="text-slate-500 truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between sticky top-0 z-30">
        <Link to="/" className="font-display text-lg font-bold text-slate-900">
          InTech
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle workspace menu"
          className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 p-4 space-y-3">
          {renderLinks(() => setMobileMenuOpen(false))}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-rose-700 border border-rose-200 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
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
