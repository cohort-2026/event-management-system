import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import Spinner from '@/components/legacy/Spinner';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorPayment from '@/pages/vendor/VendorPayment';
import StatCard from '@/components/app/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/useAuth';
import { getNotifications } from '@/services/notificationService';
import { getAllMyApplications, getVendorProfile } from '@/services/vendorService';
import { downloadInvoicePdf } from '@/services/vendorInvoicePdf';
import type { VendorApplication, VendorProfile } from '@/types/vendor';

interface DashboardData {
  profile: VendorProfile;
  applications: VendorApplication[];
  loadedAt: number;
}

export default function VendorDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState<number | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getVendorProfile(), getAllMyApplications()])
      .then(([profileResult, applicationsResult]) => {
        if (!active) return;
        if (profileResult.status === 'rejected') {
          setError('Unable to load your vendor dashboard. Please try again.');
          return;
        }
        setData({
          profile: profileResult.value.data.data,
          applications: applicationsResult.status === 'fulfilled' ? applicationsResult.value : [],
          loadedAt: Date.now(),
        });
        setApplicationsError(applicationsResult.status === 'rejected'
          ? 'Unable to load your applications. Some dashboard details may be unavailable.'
          : '');
      })
      .catch(() => {
        if (active) setError('Unable to load your vendor dashboard. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (data?.profile.status !== 'APPROVED') return;
    let active = true;
    getNotifications()
      .then(response => { if (active) setUnreadNotifications(response.data.unreadCount); })
      .catch(() => { if (active) setUnreadNotifications(null); });
    return () => { active = false; };
  }, [data?.profile.status]);

  const upcomingStands = data?.applications
    .filter(application => application.status === 'APPROVED' && application.event &&
      new Date(application.event.endTime ?? application.event.date).getTime() > data.loadedAt)
    .sort((first, second) =>
      new Date(first.event?.startTime ?? first.event?.date ?? '').getTime() -
      new Date(second.event?.startTime ?? second.event?.date ?? '').getTime()) ?? [];
  const underReview = data?.applications.filter(application => application.status === 'PENDING_REVIEW') ?? [];
  const outstanding = data?.applications.filter(application =>
    application.status === 'APPROVED' && application.invoice?.status === 'ISSUED') ?? [];
  const totals = new Map<string, number>();
  outstanding.forEach(application => {
    const invoice = application.invoice;
    if (invoice) totals.set(invoice.currency, (totals.get(invoice.currency) ?? 0) + Number(invoice.amount));
  });
  const totalDue = [...totals].map(([currency, amount]) => formatCurrency(amount, currency)).join(' / ') || formatCurrency(0);
  const nextDue = outstanding
    .map(application => application.invoice?.dueAt)
    .filter((date): date is string => Boolean(date))
    .sort()[0];
  const approvedApplications = data?.applications.filter(application => application.status === 'APPROVED') ?? [];
  const staffCount = approvedApplications.reduce(
    (count, application) => count + (application.staffMembers?.length ?? 0),
    0,
  );
  const allocatedStaffPasses = approvedApplications.reduce(
    (count, application) => count + application.allocatedStaffPasses,
    0,
  );
  const remainingStaffPasses = Math.max(0, allocatedStaffPasses - staffCount);

  const downloadInvoice = (application: VendorApplication) => {
    setActionError('');
    try {
      downloadInvoicePdf(application);
    } catch {
      setActionError('Unable to download this invoice. Please try again.');
    }
  };

  return (
    <PageWrapper>
      <div className="vendor-dashboard-page min-h-screen bg-neutral-50 font-sans text-neutral-900">
        <div className="flex min-h-screen">
          <VendorSidebar accountSubtitle={data?.profile.businessName || user?.email} />
          <div className="min-w-0 flex-1">
            <DashboardNavbar
              title={<span className="vendor-page-title truncate font-heading text-base font-bold text-neutral-900">Overview</span>}
              actions={<NotificationBell appearance="header" />}
            />

            <main className="mx-auto max-w-7xl space-y-6 px-4 pb-10 pt-7 sm:px-6 lg:px-8">
              {loading ? (
                <div role="status" className="flex min-h-48 items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white p-8 text-sm text-neutral-500"><Spinner />Loading your dashboard...</div>
              ) : error || !data ? (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                  <p>{error || 'Unable to load your vendor dashboard.'}</p>
                  <button type="button" onClick={() => {
                    setLoading(true);
                    setError('');
                    setAttempt(current => current + 1);
                  }} className="mt-3 rounded-lg border border-rose-200 bg-white px-4 py-2.5 font-semibold transition-colors hover:bg-rose-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">Try again</button>
                </div>
              ) : (
                <>
                  <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Vendor overview</p>
                      <h1 className="vendor-welcome-title mt-1 font-heading text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">Welcome back, {user?.firstname || 'there'}!</h1>
                      <p className="mt-2 text-sm text-neutral-600">Manage your business and discover new event opportunities.</p>
                    </div>
                    <StatusBadge status={data.profile.status} context="user" label={data.profile.status === 'APPROVED' ? 'Approved vendor' : data.profile.status === 'PENDING_REVIEW' ? 'Under review' : data.profile.status === 'REJECTED' ? 'Profile needs attention' : 'Profile incomplete'} />
                  </section>

                  {applicationsError && (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      <p>{applicationsError}</p>
                      <button type="button" onClick={() => {
                        setLoading(true);
                        setApplicationsError('');
                        setError('');
                        setAttempt(current => current + 1);
                      }} className="rounded-lg border border-amber-300 bg-white px-3 py-2 font-semibold transition-colors hover:bg-amber-100">Retry loading dashboard</button>
                    </div>
                  )}

                  <section aria-labelledby="vendor-stats-heading">
                    <h2 id="vendor-stats-heading" className="vendor-dashboard-section-title mb-4 font-heading text-xl font-bold text-neutral-950">Your activity</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon="stands" label="Upcoming stands" value={applicationsError ? '—' : String(upcomingStands.length)} />
                    <StatTile icon="review" label="Under review" value={applicationsError ? '—' : String(underReview.length)} />
                    <StatTile icon="payments" label="Outstanding payments" value={applicationsError ? '—' : totalDue} note={!applicationsError && nextDue ? `Due ${formatDate(nextDue)}` : undefined} />
                    <StatTile
                      icon="passes"
                      label="Staff passes"
                      value={applicationsError ? '—' : `${staffCount} / ${allocatedStaffPasses}`}
                      note={applicationsError ? undefined : `${remainingStaffPasses} remaining`}
                    />
                    </div>
                  </section>

                  {actionError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{actionError}</p>}
                  <section aria-labelledby="vendor-stands-heading" className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5">
                      <h2 id="vendor-stands-heading" className="vendor-dashboard-section-title font-heading text-xl font-bold text-neutral-950">Your upcoming stands</h2>
                      <p className="mt-1 text-sm text-neutral-600">Approved events and stand details.</p>
                    </div>
                    {upcomingStands.length ? (
                      <div className="grid gap-4 lg:grid-cols-2">
                        {upcomingStands.map(application => (
                          <StandCard
                            key={application.id}
                            application={application}
                            onDownload={() => downloadInvoice(application)}
                            onPayNow={() => {
                              if (application.invoice) setPaymentInvoiceId(application.invoice.id);
                            }}
                          />
                        ))}
                      </div>
                    ) : applicationsError ? (
                      <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Upcoming stand details are unavailable until your applications load.</p>
                    ) : (
                      <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
                        <CalendarIcon />
                        <p className="mt-3 text-sm font-bold text-neutral-800">No upcoming stands</p>
                        <p className="mt-1 text-sm text-neutral-500">Explore events to get started.</p>
                      </div>
                    )}
                  </section>

                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                      <h2 className="vendor-dashboard-section-title font-heading text-lg font-bold text-neutral-950">Recent applications</h2>
                      <p className="mt-1 text-sm text-neutral-500">Track your applications.</p>
                      {data.applications.length ? data.applications.slice(0, 3).map(application => (
                        <Link key={application.id} to="/vendor/applications" className="flex items-center gap-3 rounded-lg border-b border-neutral-100 py-3 last:border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-900">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-neutral-900">{application.event?.title ?? 'Event'}</span>
                            <span className="block text-xs text-neutral-500">{application.requestedStandSize} · {formatCurrency(Number(application.quotedAmount))} quote excl. tax</span>
                          </span>
                          <StatusBadge status={application.status} context="application" className="shrink-0" />
                        </Link>
                      )) : applicationsError
                        ? <p className="mt-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Recent applications are unavailable until your applications load.</p>
                        : <p className="mt-3 rounded-lg bg-neutral-50 p-4 text-sm text-neutral-500">No recent activity.</p>}
                    </section>

                    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                      <h2 className="vendor-dashboard-section-title font-heading text-lg font-bold text-neutral-950">Notifications</h2>
                      <p className="mt-1 text-sm text-neutral-500">Stay up to date.</p>
                      <p className="mt-4 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">{data.profile.status !== 'APPROVED' ? 'Notifications will be available after approval.' : unreadNotifications === null ? 'Your latest updates and reminders.' : unreadNotifications === 0 ? 'No new notifications.' : `${unreadNotifications} unread notification${unreadNotifications === 1 ? '' : 's'}.`}</p>
                      {data.profile.status === 'APPROVED' && <Link to="/vendor/notifications" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:text-brand-800 hover:underline">Open notifications</Link>}
                    </section>
                  </div>

                  <Link to="/vendor/events?stands=available" className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40 sm:p-6">
                    <span>
                      <span className="vendor-dashboard-section-title block font-heading text-lg font-bold text-neutral-950">Discover events</span>
                      <span className="mt-2 flex items-center gap-2 text-sm font-semibold text-brand-700"><SearchIcon /> Find your next opportunity</span>
                      <span className="mt-1 block text-sm text-neutral-500">Browse events with available stands.</span>
                    </span>
                    <span aria-hidden="true" className="text-lg text-brand-700">→</span>
                  </Link>
                </>
              )}
            </main>
            <VendorPayment
              invoiceId={paymentInvoiceId}
              onClose={() => {
                setPaymentInvoiceId(null);
                setLoading(true);
                setAttempt(current => current + 1);
              }}
            />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function StatTile({ icon, label, value, note }: { icon: 'stands' | 'review' | 'payments' | 'passes'; label: string; value: string; note?: string }) {
  return <StatCard label={label} value={value} sub={note} icon={<StatIcon name={icon} />} />;
}

function StatIcon({ name }: { name: 'stands' | 'review' | 'payments' | 'passes' }) {
  const paths = {
    stands: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path strokeLinecap="round" d="M7.5 3v4M16.5 3v4M4 9.5h16M8 13h.01M12 13h.01M16 13h.01" /></>,
    review: <><circle cx="12" cy="12" r="8.5" /><path strokeLinecap="round" d="M12 7v5l3.5 2" /></>,
    payments: <><circle cx="12" cy="12" r="8.5" /><path strokeLinecap="round" d="M15.5 9.5c-.6-.8-1.6-1.2-3-1.2-1.5 0-2.5.7-2.5 1.8 0 2.8 5.5 1 5.5 4 0 1.2-1.1 2-2.8 2-1.4 0-2.5-.5-3.2-1.4M12 6.5v11" /></>,
    passes: <><circle cx="9" cy="8" r="3" /><path strokeLinecap="round" strokeLinejoin="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 11a3 3 0 1 0-1.1-5.8M16 14a5 5 0 0 1 4.5 5" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">{paths[name]}</svg>;
}

function StandCard({ application, onDownload, onPayNow }: { application: VendorApplication; onDownload: () => void; onPayNow: () => void }) {
  const paid = application.invoice?.status === 'PAID';
  const stages = ['Applied', 'Allocated', paid ? 'Paid' : application.invoice?.status === 'VOID' ? 'Invoice void' : 'Pay invoice', 'Staff passes'];
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="relative flex min-h-16 items-center justify-between gap-3 overflow-hidden bg-neutral-950 px-4 py-4 text-white">
        <span className="absolute -right-4 -top-10 h-24 w-24 rounded-full bg-brand-500/25" aria-hidden="true" />
        <h3 className="relative min-w-0 break-words font-heading text-lg font-bold text-white">{application.event?.title ?? 'Event'}</h3>
        {application.assignedStand && <span className="relative shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-sm font-bold text-neutral-900">{application.assignedStand}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <p className="text-sm text-neutral-600">{application.event ? `${formatDate(application.event.startTime ?? application.event.date)} - ${application.event.venue}` : 'Event details unavailable'}</p>
        <div className="grid grid-cols-4 gap-1">
          {stages.map((stage, index) => {
            const completed = index < 2 || (paid && index >= 2);
            return (
              <div key={stage} className="flex min-w-0 flex-col items-center gap-1 text-center">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold ${completed ? 'border-neutral-900 bg-neutral-900 text-white' : index === 2 ? 'border-brand-500 text-brand-700' : 'border-neutral-300 text-neutral-400'}`}>
                  {completed ? '✓' : index + 1}
                </span>
                <span className={`text-xs ${!completed && index === 2 ? 'font-semibold text-brand-700' : 'text-neutral-500'}`}>{stage}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm">
          <span className="min-w-0 break-words font-semibold">
            {application.invoice
              ? `${application.invoice.invoiceNumber} · ${formatCurrency(Number(application.invoice.amount), application.invoice.currency)}`
              : 'Invoice not available'}
          </span>
          {application.invoice && <StatusBadge status={application.invoice.status} context="invoice" />}
          {paid ? (
            <Link to={`/vendor/applications/${application.id}/staff`} className="vendor-button rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium transition-colors hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">Manage staff</Link>
          ) : application.invoice && (
            <div className="flex flex-wrap justify-end gap-2">
              {application.invoice.status !== 'VOID' && (
                <button type="button" onClick={onPayNow} className="rounded-lg bg-neutral-950 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                  Pay Now
                </button>
              )}
              <button type="button" onClick={onDownload} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium transition-colors hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
                Download PDF
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

function formatCurrency(value: number, currency = 'ZAR') {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(value);
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="6" />
      <path strokeLinecap="round" d="m16 16 4 4" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6 text-neutral-500" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path strokeLinecap="round" d="M7.5 3v4M16.5 3v4M4 9.5h16M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" />
    </svg>
  );
}
