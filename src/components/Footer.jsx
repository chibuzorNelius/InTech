import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="font-display text-lg font-bold text-white">InTech</div>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            A technology opportunity discovery and participation platform connecting builders, students,
            and founders across Nigeria, Africa, and global ecosystems to verified hackathons, conferences,
            workshops, and fellowships.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="text-sm font-semibold text-white">Explore</div>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link to="/events" className="hover:text-white transition-colors">Discover Events</Link></li>
            <li><Link to="/events?category=hackathons" className="hover:text-white transition-colors">Hackathons</Link></li>
            <li><Link to="/events?category=technology-conferences" className="hover:text-white transition-colors">Conferences</Link></li>
            <li><Link to="/events?category=scholarships-fellowships" className="hover:text-white transition-colors">Fellowships</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <div className="text-sm font-semibold text-white">Participation</div>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link to="/dashboard/budget" className="hover:text-white transition-colors">My Budget</Link></li>
            <li><Link to="/dashboard/submit" className="hover:text-white transition-colors">Submit an Event</Link></li>
            <li><Link to="/dashboard/activity" className="hover:text-white transition-colors">My Activity</Link></li>
            <li><Link to="/auth?mode=login" className="hover:text-white transition-colors">Sign In</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} InTech Platform. Built with verified public source attribution.</span>
          <span>External links open official organizer websites directly.</span>
        </div>
      </div>
    </footer>
  );
}
