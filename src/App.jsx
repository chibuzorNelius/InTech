import { BrowserRouter, Link, Route, Routes, Outlet } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import EventsDiscoveryPage from './pages/EventsDiscoveryPage.jsx';
import EventDetailsPage from './pages/EventDetailsPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import PublicProfilePage from './pages/PublicProfilePage.jsx';
import OverviewPage from './pages/dashboard/OverviewPage.jsx';
import BudgetPage from './pages/dashboard/BudgetPage.jsx';
import BookingsPage from './pages/dashboard/BookingsPage.jsx';
import SubmitEventPage from './pages/dashboard/SubmitEventPage.jsx';
import ActivityPage from './pages/dashboard/ActivityPage.jsx';
import ProfileSettingsPage from './pages/dashboard/ProfileSettingsPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';

function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="font-display text-3xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-600">
        The page you requested could not be found. Browse live technology events or return home.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link to="/" className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-600 transition-colors">
          Back Home
        </Link>
        <Link to="/events" className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
          Discover Events
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/events" element={<EventsDiscoveryPage />} />
              <Route path="/events/:id" element={<EventDetailsPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/u/:username" element={<PublicProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="budget" element={<BudgetPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="submit" element={<SubmitEventPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="profile" element={<ProfileSettingsPage tab="profile" />} />
              <Route path="settings" element={<ProfileSettingsPage tab="settings" />} />
            </Route>

            <Route path="/admin" element={<AdminDashboardPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
