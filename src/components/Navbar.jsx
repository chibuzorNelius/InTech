import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bookmark, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, isAdmin, savedEventIds } = useAuth();
  const location = useLocation();

  const navItems = [
    { label: 'Discover', to: '/events' },
    { label: 'Hackathons', to: '/events?category=hackathons' },
    { label: 'Conferences', to: '/events?category=technology-conferences' },
    { label: 'Workshops', to: '/events?category=workshops-training' },
    { label: 'How It Works', to: '/#how-it-works' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="6" fill="#0F172A" />
            <path
              d="M7 7V17M11.5 7L17 17M17 7V17"
              stroke="#3B82F6"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>InTech</span>
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => {
            const isActive = location.pathname + location.search === item.to;
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
                  isActive
                    ? 'text-blue-600 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-blue-600'
                    : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + saved count link + mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-4">
              <Link
                to="/dashboard/budget"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
              >
                <Bookmark className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>Budget</span>
                <span className="font-mono text-xs text-slate-500">({savedEventIds.length})</span>
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="text-sm font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
                >
                  Admin
                </Link>
              )}
              <Link
                to="/dashboard"
                className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0"
              >
                Workspace
              </Link>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-4">
              <Link
                to="/auth?mode=login"
                className="text-sm font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=signup"
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <nav className="flex flex-col space-y-1.5" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg"
                >
                  Open Workspace
                </Link>
                <Link
                  to="/dashboard/budget"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  My Budget ({savedEventIds.length})
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-sm font-medium text-slate-800 border border-slate-200 rounded-lg"
                  >
                    Admin Console
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=signup"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
