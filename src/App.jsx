import { BrowserRouter, Route, Routes, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ConfigNotice from './components/ConfigNotice.jsx';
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
      <ConfigNotice />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/events" element={<EventsDiscoveryPage />} />
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/u/:username" element={<PublicProfilePage />} />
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
  );
}
