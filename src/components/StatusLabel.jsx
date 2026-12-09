import { CheckCircle2, Clock, AlertCircle, XCircle, Archive, ShieldCheck } from 'lucide-react';

const STATUS_MAP = {
  approved: { label: 'Published', icon: CheckCircle2, classes: 'text-emerald-700' },
  pending: { label: 'Pending Review', icon: Clock, classes: 'text-amber-700' },
  rejected: { label: 'Rejected', icon: XCircle, classes: 'text-rose-700' },
  archived: { label: 'Archived', icon: Archive, classes: 'text-slate-600' },
  draft: { label: 'Draft', icon: AlertCircle, classes: 'text-slate-600' },
  demo_paid: { label: 'Demo Paid (Simulated)', icon: ShieldCheck, classes: 'text-blue-700' },
  booking_confirmed: { label: 'Booking Confirmed', icon: CheckCircle2, classes: 'text-emerald-700' },
  booking_pending: { label: 'Booking Pending', icon: Clock, classes: 'text-amber-700' },
  applied: { label: 'Applied', icon: CheckCircle2, classes: 'text-blue-700' },
  registered: { label: 'Registered', icon: CheckCircle2, classes: 'text-emerald-700' },
  attended: { label: 'Attended', icon: ShieldCheck, classes: 'text-emerald-800' },
  planning_to_apply: { label: 'Planning to Apply', icon: Clock, classes: 'text-slate-700' },
  interested: { label: 'Interested', icon: Clock, classes: 'text-slate-600' },
  cancelled: { label: 'Cancelled', icon: XCircle, classes: 'text-rose-700' },
  active: { label: 'Active', icon: CheckCircle2, classes: 'text-emerald-700' },
  suspended: { label: 'Suspended', icon: XCircle, classes: 'text-rose-700' },
};

export default function StatusLabel({ status, className = '' }) {
  const entry = STATUS_MAP[status] || {
    label: String(status || 'Unknown').replace(/_/g, ' '),
    icon: AlertCircle,
    classes: 'text-slate-600',
  };
  const Icon = entry.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${entry.classes} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{entry.label}</span>
    </span>
  );
}
