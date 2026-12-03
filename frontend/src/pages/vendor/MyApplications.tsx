import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import VendorSidebar, { VendorMenuButton } from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import Modal from '@/components/legacy/Modal';
import { getAllMyApplications, withdrawVendorApplication } from '@/services/vendorService';
import { downloadInvoicePdf } from '@/services/vendorInvoicePdf';
import VendorPayment from '@/pages/vendor/VendorPayment';
import type { VendorApplication } from '@/types/vendor';

type ApplicationTab = 'all' | 'pending' | 'approved' | 'rejected' | 'past';

const pageLoadTime = Date.now();

export default function MyApplications() {
  const [applications, setApplications] = useState<VendorApplication[]>([]);
  const [expandedApplicationId, setExpandedApplicationId] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<ApplicationTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [withdrawalCandidate, setWithdrawalCandidate] = useState<VendorApplication | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null);

  const withdraw = async (application: VendorApplication) => {
    setWithdrawingId(application.id);
    setActionError('');
    setNotice('');
    try {
      const response = await withdrawVendorApplication(application.id);
      setNotice(response.data.message ?? 'Application withdrawn.');
      setWithdrawalCandidate(null);
      setApplications(await getAllMyApplications());
    } catch (actionError) {
      setActionError(axios.isAxiosError<{ message?: string }>(actionError)
        ? actionError.response?.data?.message ?? 'Could not withdraw the application. Please refresh and try again.'
        : 'Could not refresh applications. Please reload this page.');
    } finally {
      setWithdrawingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    getAllMyApplications()
      .then(loadedApplications => {
        if (!active) return;
        setApplications(loadedApplications);
        setExpandedApplicationId(loadedApplications.find(application => application.assignedStand)?.id ?? null);
      })
      .catch(() => { if (active) setError('Unable to load your applications. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, []);

  const applicationGroups = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    const matchingApplications = query
      ? applications.filter(application => [
        application.event?.title,
        application.event?.venue,
        application.requestedStandType,
        application.requestedStandSize,
        application.assignedStand,
        application.status,
        application.invoice?.invoiceNumber,
        application.rejectionReason,
        ...(application.staffMembers?.flatMap(member => [member.name, member.email]) ?? []),
      ].some(value => value?.toLocaleLowerCase().includes(query)))
      : applications;

    return {
      all: matchingApplications,
      pending: matchingApplications.filter(application => application.status === 'PENDING_REVIEW'),
      approved: matchingApplications.filter(application => application.status === 'APPROVED'),
      rejected: matchingApplications.filter(application => application.status === 'REJECTED'),
      past: matchingApplications.filter(application => isEventInPast(application, pageLoadTime)),
    };
  }, [applications, searchQuery]);

  const visibleApplications = applicationGroups[selectedTab];
  const counts = {
    all: applications.length,
    pending: applications.filter(application => application.status === 'PENDING_REVIEW').length,
    approved: applications.filter(application => application.status === 'APPROVED').length,
    rejected: applications.filter(application => application.status === 'REJECTED').length,
  };

  return (
    <PageWrapper>
      <div className="vendor-dashboard-page vendor-applications-page min-h-screen bg-[#fafafa] text-[#171717]">
        <div className="flex min-h-screen">
          <VendorSidebar />

          <div className="min-w-0 flex-1">
            <header className="vendor-topbar sticky top-0 z-20 flex h-11 items-center justify-between border-b border-[#e7e7e7] bg-white px-4">
              <div className="flex min-w-0 items-center gap-2">
                <VendorMenuButton />
                <span className="vendor-applications-page-title truncate text-[12px] font-extrabold text-[#333]">My applications</span>
              </div>
              <div className="flex items-center gap-2">
                <VendorSearchField value={searchQuery} onChange={setSearchQuery} />
                <NotificationBell appearance="header" />
              </div>
            </header>

            <main className="px-4 pb-8 pt-5 sm:px-6 lg:px-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">My Applications</h1>
                  <p className="mt-1 text-sm text-slate-500">Manage and track your event applications.</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Vendor</span>
              </div>
              <div className="mb-5 flex justify-end">
                <Link
                  to="/vendor/events"
                  className="vendor-applications-action vendor-button inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  + Find Events
                </Link>
              </div>

              <section className="mb-5" aria-labelledby="application-stats-heading">
                <h2 id="application-stats-heading" className="mb-2 text-sm font-bold text-slate-800">Application statistics</h2>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {([['Total', counts.all], ['Pending', counts.pending], ['Approved', counts.approved], ['Rejected', counts.rejected]] as const).map(([label, count]) => (
                    <div key={label} className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="mt-1 text-xl font-bold text-slate-900">{loading ? '—' : count}</p>
                    </div>
                  ))}
                </div>
              </section>

              <h2 className="mb-2 text-sm font-bold text-slate-800">Filter applications</h2>
              <div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter applications">
                {([
                  ['all', 'All'],
                  ['pending', 'Pending'],
                  ['approved', 'Approved'],
                  ['rejected', 'Rejected'],
                  ['past', 'Past'],
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={selectedTab === tab}
                    onClick={() => setSelectedTab(tab)}
                    className={`vendor-applications-action vendor-application-tab min-h-9 rounded-full border px-3 py-1.5 text-xs font-bold transition ${selectedTab === tab ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="mb-5 flex max-w-xl items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-400">
                <span aria-hidden="true">⌕</span>
                <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search applications or events..." className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" />
              </label>
              <h2 className="mb-3 text-sm font-bold text-slate-800">Your applications</h2>
              <p className="mb-3 text-xs text-slate-500">Pending applications can be withdrawn. Once approved, use Pay Now to pay the issued invoice.</p>
              {actionError && <p role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{actionError}</p>}
              {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{notice}</p>}

              {loading ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500" role="status">
                  Loading applications…
                </div>
              ) : error ? (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">{error}</p>
              ) : applications.length === 0 ? (
                <EmptyApplications />
              ) : searchQuery.trim() && !Object.values(applicationGroups).some(group => group.length > 0) ? (
                <div className="rounded-lg border border-[#e5e5e5] bg-white p-6 text-center">
                  <p className="text-[12px] font-bold text-[#333]">No matching applications</p>
                  <p className="mt-1 text-[11px] text-[#777]">Try another event, stand, invoice, or staff name.</p>
                </div>
              ) : visibleApplications.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-white p-6 text-center">
                  <p className="text-xs font-bold text-slate-800">No {selectedTab} applications</p>
                  <p className="mt-1 text-[13px] text-slate-500">
                    {selectedTab === 'all'
                      ? 'New stand requests will appear here.'
                      : selectedTab === 'past'
                        ? 'Applications for completed events will appear here.'
                        : selectedTab === 'pending' ? 'Applications awaiting review will appear here.'
                          : selectedTab === 'approved' ? 'Approved applications will appear here.' : 'Rejected applications will appear here.'}
                  </p>
                </div>
              ) : (
                <>
                  {selectedTab === 'rejected' ? (
                    <div className="space-y-2">
                      {visibleApplications.map((application, index) => (
                        <RejectedApplication key={application.id} application={application} index={index} />
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {visibleApplications.map((application, index) => (
                          <MobileApplicationCard
                            key={application.id}
                            application={application}
                            index={index}
                            onWithdraw={() => setWithdrawalCandidate(application)}
                            withdrawing={withdrawingId === application.id}
                            onPayNow={invoiceId => setPaymentInvoiceId(invoiceId)}
                          />
                        ))}
                      </div>
                      <div className="hidden">
                        <ApplicationsTable
                          applications={visibleApplications}
                          expandedApplicationId={expandedApplicationId}
                          onToggle={applicationId => setExpandedApplicationId(current =>
                            current === applicationId ? null : applicationId,
                          )}
                        />
                      </div>
                    </>
                  )}

                  {selectedTab === 'all' && applicationGroups.rejected.length > 0 && (
                    <section className="mt-2" aria-labelledby="rejected-applications-heading">
                      <div className="rounded-lg border border-[#e5e5e5] bg-white p-2">
                        <h2 id="rejected-applications-heading" className="mb-1 text-[11px] font-bold text-[#777]">
                          From the Rejected tab
                        </h2>
                        <div className="space-y-1">
                          {applicationGroups.rejected.slice(0, 1).map((application, index) => (
                            <RejectedApplication key={application.id} application={application} index={index} compact />
                          ))}
                        </div>
                      </div>
                    </section>
                  )}
                </>
              )}
            </main>
            <Modal
              open={Boolean(withdrawalCandidate)}
              onClose={() => { if (!withdrawingId) setWithdrawalCandidate(null); }}
              title="Withdraw stand application"
              size="sm"
            >
              {withdrawalCandidate && (
                <div className="space-y-5">
                  <p className="text-sm leading-6 text-neutral-700">
                    Are you sure you want to withdraw your application for <strong>{withdrawalCandidate.event?.title ?? 'this event'}</strong>?
                  </p>
                  {withdrawalCandidate.invoice?.status === 'PAID' ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
                      This invoice is already paid. Withdrawing does not issue a refund; the organizer will be notified that a manual refund may be required.
                    </p>
                  ) : withdrawalCandidate.invoice?.status === 'ISSUED' ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
                      The issued invoice will be voided and your allocated stand will be released.
                    </p>
                  ) : (
                    <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm leading-5 text-neutral-600">
                      This action cannot be undone. Your application will be withdrawn and the organizer will be notified.
                    </p>
                  )}
                  {actionError && <p role="alert" className="text-sm text-rose-700">{actionError}</p>}
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      disabled={Boolean(withdrawingId)}
                      onClick={() => setWithdrawalCandidate(null)}
                      className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      Keep application
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(withdrawingId)}
                      onClick={() => void withdraw(withdrawalCandidate)}
                      className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                    >
                      {withdrawingId ? 'Withdrawing…' : 'Confirm withdrawal'}
                    </button>
                  </div>
                </div>
              )}
            </Modal>
            <VendorPayment
              invoiceId={paymentInvoiceId}
              onClose={() => setPaymentInvoiceId(null)}
            />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function ApplicationsTable({
  applications,
  expandedApplicationId,
  onToggle,
}: {
  applications: VendorApplication[];
  expandedApplicationId: string | null;
  onToggle: (applicationId: string) => void;
}) {
  return (
    <section className="overflow-x-auto rounded-lg border border-[#e5e5e5] bg-white" aria-label="Applications">
      <div className="min-w-[900px]">
        <div className="grid grid-cols-[minmax(200px,2fr)_minmax(90px,0.7fr)_minmax(100px,0.8fr)_minmax(100px,0.8fr)_minmax(180px,1.3fr)_minmax(110px,0.8fr)] items-center gap-2 border-b border-[#ededed] bg-white px-3 py-2 text-[10px] font-bold text-[#777]">
          <span>Event</span>
          <span>Stand</span>
          <span>Quote (excl. tax)</span>
          <span>Status</span>
          <span>Invoice</span>
          <span aria-hidden="true" />
        </div>

        <div>
          {applications.map((application, index) => (
            <ApplicationRow
              key={application.id}
              application={application}
              index={index}
              expanded={expandedApplicationId === application.id}
              onToggle={() => onToggle(application.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function MobileApplicationCard({
  application,
  index,
  onWithdraw,
  withdrawing,
  onPayNow,
}: {
  application: VendorApplication;
  index: number;
  onWithdraw: () => void;
  withdrawing: boolean;
  onPayNow: (invoiceId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const paid = application.invoice?.status === 'PAID';
  const pending = application.status === 'PENDING_REVIEW';
  const invoiceId = application.invoice?.id;

  return (
    <article className="rounded-lg border border-[#e5e5e5] bg-white p-3">
      <div className="flex min-w-0 items-start gap-2">
        <EventArtwork index={index} className="h-10 w-10 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-[#222]">{application.event?.title ?? 'Event'}</h2>
            <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${getStatusClass(application, paid)}`}>
              {getStatusLabel(application, paid)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {[application.event?.date && formatShortDate(application.event.date), application.requestedStandSize]
              .filter(Boolean)
              .join(' · ') || 'Date and stand size pending'}
          </p>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-2 text-sm">
        <div className="min-w-0">
          <dt className="text-xs text-slate-500">Stand</dt>
          <dd className="truncate font-semibold text-slate-700">{application.assignedStand ? `Stand ${application.assignedStand}` : 'Pending'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-slate-500">Quote (excl. tax)</dt>
          <dd className="truncate font-semibold text-slate-700">{formatCurrency(application.quotedAmount)}</dd>
        </div>
        <div className="col-span-2 min-w-0 border-t border-slate-200 pt-2">
          <dt className="text-xs text-slate-500">Invoice</dt>
          <dd className="truncate font-semibold text-slate-700">
            {application.invoice?.invoiceNumber ?? (pending ? 'After allocation' : 'Not issued')}
          </dd>
          {application.invoice && (
            <dd className={`text-xs ${paid ? 'text-emerald-700' : 'text-amber-700'}`}>
              {paid ? 'Paid' : application.invoice.status === 'VOID' ? 'Void' : `Unpaid · due ${formatShortDate(application.invoice.dueAt)}`}
            </dd>
          )}
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {application.assignedStand && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(current => !current)}
            className="mr-auto rounded border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            {expanded ? 'Hide details' : 'Application details'}
          </button>
        )}
        {application.status === 'APPROVED' && paid ? (
          <Link
            to={`/vendor/applications/${application.id}/staff`}
            className="vendor-button rounded border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Staff passes
          </Link>
        ) : application.status === 'APPROVED' && application.invoice && application.invoice.status !== 'VOID' ? (
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => downloadInvoicePdf(application)}
              className="rounded border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Download invoice
            </button>
            {application.status === 'APPROVED' && invoiceId && (
              <button
                type="button"
                onClick={() => onPayNow(invoiceId)}
                className="rounded bg-[#800020] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#5f0018]"
              >
                Pay Now
              </button>
            )}
          </div>
        ) : application.status === 'PENDING_REVIEW' ? (
          <button
            type="button"
            disabled={withdrawing}
            onClick={onWithdraw}
            className="rounded border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {withdrawing ? 'Withdrawing…' : 'Withdraw'}
          </button>
        ) : application.invoice && application.invoice.status !== 'VOID' ? (
          <button
            type="button"
            onClick={() => downloadInvoicePdf(application)}
            className="rounded border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Download invoice
          </button>
        ) : null}
      </div>

      {application.assignedStand && expanded && (
        <div className="relative ml-3 mt-3 border-l border-[#d8d8d8] py-1 pl-3">
          <TimelineItem
            title={`Stand ${application.assignedStand} allocated`}
            detail={[
              application.decidedBy && `${application.decidedBy.firstname} ${application.decidedBy.lastname}`,
              application.invoice ? 'invoice emailed' : application.decidedAt && formatDateTime(application.decidedAt),
            ].filter(Boolean).join(' · ') || 'Approved'}
            completed
          />
          <TimelineItem
            title="Application sent"
            detail={[
              application.requestedStandSize,
              formatCurrency(application.quotedAmount),
              formatDateTime(application.createdAt),
            ].filter(Boolean).join(' · ')}
            completed
          />
        </div>
      )}
    </article>
  );
}

function ApplicationRow({
  application,
  index,
  expanded,
  onToggle,
}: {
  application: VendorApplication;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const paid = application.invoice?.status === 'PAID';
  const pending = application.status === 'PENDING_REVIEW';

  return (
    <article className="border-b border-slate-100 last:border-b-0">
      <div className="grid min-h-[52px] grid-cols-[minmax(200px,2fr)_minmax(90px,0.7fr)_minmax(100px,0.8fr)_minmax(100px,0.8fr)_minmax(180px,1.3fr)_minmax(110px,0.8fr)] items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 items-center gap-1.5 text-left"
        >
          <EventArtwork index={index} className="h-6 w-6 shrink-0 rounded-[4px]" />
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-bold leading-tight text-[#222]">
              {application.event?.title ?? 'Event'}
            </span>
            <span className="mt-0.5 block truncate text-[10px] leading-tight text-[#888]">
              {[application.event?.date && formatShortDate(application.event.date), application.requestedStandSize]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </span>
        </button>

        <span className="truncate text-[12px] font-semibold text-slate-600">
          {application.assignedStand ? `Stand ${application.assignedStand}` : '—'}
        </span>
        <span className="truncate text-[12px] font-bold text-slate-700">
          {formatCurrency(application.quotedAmount)}
        </span>
        <span className={`w-fit rounded-full px-1.5 py-0.5 text-[10px] font-bold ${getStatusClass(application, paid)}`}>
          {getStatusLabel(application, paid)}
        </span>

        <div className="flex min-w-0 flex-col items-start gap-0.5">
          {application.invoice ? (
            <>
              <span className="max-w-full truncate text-[11px] font-bold text-slate-700">
                {application.invoice.invoiceNumber}
              </span>
              <span className={`max-w-full truncate text-[10px] ${paid ? 'text-emerald-700' : 'text-[#d97706]'}`}>
                {paid
                  ? 'Paid'
                  : application.invoice.status === 'VOID'
                    ? 'Void'
                    : `Unpaid · due ${formatShortDate(application.invoice.dueAt)}`}
              </span>
            </>
          ) : pending ? (
            <>
              <span className="text-[11px] text-slate-500">After allocation</span>
            </>
          ) : (
            <span className="text-[11px] text-slate-400">Not issued</span>
          )}
        </div>
        <div className="flex justify-end">
          {paid ? (
            <Link
              to={`/vendor/applications/${application.id}/staff`}
              className="vendor-button whitespace-nowrap rounded border border-[#d8d8d8] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#444] hover:bg-slate-50"
            >
              Staff passes
            </Link>
          ) : application.invoice && application.invoice.status !== 'VOID' ? (
            <button
              type="button"
              onClick={() => downloadInvoicePdf(application)}
              className="whitespace-nowrap rounded border border-[#d8d8d8] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#444] hover:bg-slate-50"
            >
              Download
            </button>
          ) : null}
        </div>
      </div>

      {application.assignedStand && expanded && (
        <div className="relative ml-[30px] border-l border-[#d8d8d8] py-1 pl-2">
          <TimelineItem
            title={`Stand ${application.assignedStand} allocated`}
            detail={[
              application.decidedBy && `${application.decidedBy.firstname} ${application.decidedBy.lastname}`,
              application.invoice ? 'invoice emailed' : application.decidedAt && formatDateTime(application.decidedAt),
            ].filter(Boolean).join(' · ') || 'Approved'}
            completed
          />
          <TimelineItem
            title="Application sent"
            detail={[
              application.requestedStandSize,
              formatCurrency(application.quotedAmount),
              formatDateTime(application.createdAt),
            ].filter(Boolean).join(' · ')}
            completed
          />
        </div>
      )}
    </article>
  );
}

function RejectedApplication({
  application,
  index,
  compact = false,
}: {
  application: VendorApplication;
  index: number;
  compact?: boolean;
}) {
  return (
    <article className={compact
      ? 'flex items-center gap-1.5'
      : 'flex items-start gap-2 rounded-lg border border-[#e5e5e5] bg-white p-2.5'
    }>
      <EventArtwork index={index + 3} className={compact ? 'h-6 w-6 shrink-0 rounded-[4px]' : 'h-8 w-9 shrink-0 rounded-md'} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-x-1.5 gap-y-0.5">
          <h3 className="truncate text-[12px] font-bold text-slate-800">{application.event?.title ?? 'Event'}</h3>
          {!compact && <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">Rejected</span>}
        </div>
        {compact ? (
          <p className="mt-0.5 truncate text-[10px] leading-tight text-rose-700">
            {application.rejectionReason ?? [
              application.event?.date && formatShortDate(application.event.date),
              application.requestedStandSize,
            ].filter(Boolean).join(' · ')}
          </p>
        ) : (
          <>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {[application.event?.date && formatShortDate(application.event.date), application.requestedStandSize]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {application.rejectionReason && (
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-rose-700">{application.rejectionReason}</p>
            )}
          </>
        )}
      </div>
      {compact ? (
        <span className="shrink-0 rounded-full border border-rose-200 px-1 py-0.5 text-[10px] font-bold leading-none text-rose-600">
          Rejected
        </span>
      ) : application.event && (
        <Link
          to={`/vendor/events/${application.event.id}/apply`}
          className="vendor-button shrink-0 rounded-md border border-slate-200 px-1.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
        >
          Revise
        </Link>
      )}
    </article>
  );
}

function TimelineItem({ title, detail, completed }: { title: string; detail: string; completed?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-1">
      <span className={`mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full ${completed ? 'bg-emerald-500' : 'bg-slate-300'}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[11px] font-bold leading-tight text-slate-700">{title}</p>
        <p className="mt-0.5 truncate text-[10px] leading-tight text-slate-400">{detail}</p>
      </div>
    </div>
  );
}

function EventArtwork({ index, className }: { index: number; className: string }) {
  const themes = [
    'from-rose-500 via-orange-400 to-amber-300',
    'from-slate-900 via-slate-700 to-orange-500',
    'from-violet-500 via-fuchsia-400 to-rose-300',
    'from-sky-600 via-cyan-400 to-teal-300',
    'from-amber-500 via-orange-400 to-red-400',
  ];

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${themes[index % themes.length]} ${className}`} aria-hidden="true">
      <div className="absolute -right-1 top-0 h-4 w-4 rounded-full bg-white/25" />
      <div className="absolute bottom-0 left-0 h-2 w-full bg-black/10" />
    </div>
  );
}

function EmptyApplications() {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fef2eb] text-[#d15d2d]">
        <DocumentIcon />
      </div>
      <h2 className="vendor-applications-empty-title mt-4 text-lg font-bold text-slate-900">No applications yet</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
        Once you apply for an event stand, its review status and invoice details will appear here.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/vendor/events" className="vendor-applications-action vendor-button rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Find events</Link>
        <Link to="/vendor/profile" className="vendor-applications-action vendor-button rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Business profile</Link>
      </div>
    </div>
  );
}

function isEventInPast(application: VendorApplication, now: number) {
  if (!application.event?.date) return false;
  const eventDate = new Date(application.event.date);
  if (!Number.isFinite(eventDate.getTime())) return false;
  const today = new Date(now);
  eventDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return eventDate.getTime() < today.getTime();
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short' }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-ZA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatCurrency(value: number | string, currency = 'ZAR') {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value));
}

function getStatusLabel(application: VendorApplication, paid: boolean) {
  if (application.status === 'WITHDRAWN') return 'Withdrawn';
  if (application.status === 'REJECTED') return 'Rejected';
  if (application.status === 'PENDING_REVIEW') return 'Applied';
  if (paid) return 'Paid';
  if (application.assignedStand) return 'Allocated';
  return 'Approved';
}

function getStatusClass(application: VendorApplication, paid: boolean) {
  if (application.status === 'WITHDRAWN') return 'bg-slate-100 text-slate-600';
  if (application.status === 'REJECTED') return 'bg-rose-50 text-rose-700';
  if (application.status === 'PENDING_REVIEW') return 'bg-amber-50 text-amber-800';
  if (paid) return 'bg-emerald-50 text-emerald-700';
  return 'bg-sky-50 text-sky-700';
}

function DocumentIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}
