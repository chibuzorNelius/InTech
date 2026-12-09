import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5 font-display text-xl font-bold text-white">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect width="24" height="24" rx="6" fill="#2563EB" />
              <path
                d="M7 7V17M11.5 7L17 17M17 7V17"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>InTech</span>
          </div>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            Discover verified hackathons, technology summits, developer workshops, and funded
            fellowships across Nigeria, Africa, and global engineering hubs. Plan your participation
            budget and build a credible record in technology.
          </p>
        </div>

        <div className="md:col-span-2 space-y-3">
          <div className="text-sm font-semibold text-white">Tracks</div>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li><Link to="/events?category=technology-conferences" className="hover:text-white transition-colors">Tech Conferences</Link></li>
            <li><Link to="/events?category=hackathons" className="hover:text-white transition-colors">Hackathons</Link></li>
            <li><Link to="/events?category=workshops-training" className="hover:text-white transition-colors">Workshops &amp; Labs</Link></li>
            <li><Link to="/events?category=scholarships-fellowships" className="hover:text-white transition-colors">Fellowships</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <div className="text-sm font-semibold text-white">Tech Hubs</div>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li><Link to="/events?loc=Lagos" className="hover:text-white transition-colors">Lagos, Nigeria</Link></li>
            <li><Link to="/events?loc=Abuja" className="hover:text-white transition-colors">Abuja, Nigeria</Link></li>
            <li><Link to="/events?loc=Nairobi" className="hover:text-white transition-colors">Nairobi, Kenya</Link></li>
            <li><Link to="/events?format=online" className="hover:text-white transition-colors">Online &amp; Remote</Link></li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <div className="text-sm font-semibold text-white">Participation</div>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li><Link to="/dashboard/budget" className="hover:text-white transition-colors">My Budget Planner</Link></li>
            <li><Link to="/dashboard/submit" className="hover:text-white transition-colors">Submit an Event</Link></li>
            <li><Link to="/dashboard/activity" className="hover:text-white transition-colors">Participation Activity</Link></li>
            <li><Link to="/auth?mode=login" className="hover:text-white transition-colors">Sign In / Account</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} InTech Platform · Verified Tech Opportunity Discovery.</span>
          <span>Official external registrations open organizer destinations directly.</span>
        </div>
      </div>
    </footer>
  );
}
