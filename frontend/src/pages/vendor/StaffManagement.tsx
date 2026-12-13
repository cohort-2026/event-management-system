import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import axios from 'axios';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import { addStaffMember, getAllMyApplications, getMyStaffMembers, removeStaffMember } from '@/services/vendorService';
import type { VendorApplication, VendorStaffWithEvent } from '@/types/vendor';
import { isValidEmailAddress } from '@/utils/formValidation';

export default function StaffManagement() {
  const { id: routeApplicationId } = useParams<{ id: string }>();
  const [applications, setApplications] = useState<VendorApplication[]>([]);
  const [staffMembers, setStaffMembers] = useState<VendorStaffWithEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getAllMyApplications(), getMyStaffMembers()])
      .then(([loadedApplications, staffResponse]) => {
        if (!active) return;
        setApplications(loadedApplications);
        setStaffMembers(staffResponse.data.data);
        setHasLoaded(true);
      })
      .catch(() => {
        if (active) setError('Unable to load your staff passes. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const refreshPasses = async () => {
    setRefreshing(true);
    setError('');
    try {
      const [loadedApplications, staffResponse] = await Promise.all([getAllMyApplications(), getMyStaffMembers()]);
      setApplications(loadedApplications);
      setStaffMembers(staffResponse.data.data);
      setHasLoaded(true);
    } catch {
      setError('Unable to refresh your staff passes. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  const refreshStaff = async () => {
    try {
      const response = await getMyStaffMembers();
      setStaffMembers(response.data.data);
      setError('');
    } catch {
      setError('Staff member was changed, but passes could not be refreshed. Please refresh the page.');
    }
  };

  const removeStaff = async (id: string) => {
    setError('');
    try {
      await removeStaffMember(id);
      await refreshStaff();
    } catch {
      setError('Unable to remove this staff member. Please try again.');
    }
  };

  const approvedApplications = useMemo(
    () => applications.filter(application => application.status === 'APPROVED'),
    [applications],
  );
  const selectedApplication = approvedApplications.find(application => application.id === routeApplicationId)
    ?? approvedApplications.find(application => application.invoice?.status === 'PAID')
    ?? approvedApplications[0];
  const registeredStaff = selectedApplication
    ? staffMembers.filter(member => member.application.id === selectedApplication.id)
    : [];
  const selectedStaff = selectedApplication && selectedApplication.invoice?.status === 'PAID'
    ? registeredStaff
    : [];
  const query = searchQuery.trim().toLocaleLowerCase();
  const selectedApplicationMatches = Boolean(selectedApplication && (
    !query || matchesApplicationSearch(selectedApplication, query)
  ));
  const visibleSelectedStaff = selectedStaff.filter(member =>
    !query
    || selectedApplicationMatches
    || [member.name, member.email, member.entryPassId].some(value => value.toLocaleLowerCase().includes(query)),
  );
  const showSelectedApplication = selectedApplicationMatches || visibleSelectedStaff.length > 0;
  const otherApplications = approvedApplications.filter(application =>
    application.id !== selectedApplication?.id
    && (!query
      || matchesApplicationSearch(application, query)
      || staffMembers.some(member =>
        member.application.id === application.id
        && [member.name, member.email, member.entryPassId].some(value => value.toLocaleLowerCase().includes(query)),
      )),
  );
  const hasSearchResults = selectedApplicationMatches || visibleSelectedStaff.length > 0 || otherApplications.length > 0;

  return (
    <PageWrapper>
      <div className="vendor-dashboard-page min-h-screen bg-[#fafafa] text-[#171717]">
        <div className="flex min-h-screen">
          <VendorSidebar />

          <div className="min-w-0 flex-1">
            <DashboardNavbar
              title={<nav className="flex min-w-0 items-center gap-1 text-[11px] text-[#555]" aria-label="Breadcrumb">
                <Link to="/vendor/staff" className="vendor-staff-page-title shrink-0 font-bold text-[#333] hover:text-[#171717]">Staff passes</Link>
                {selectedApplication?.event?.title && (
                  <>
                    <span>/</span>
                    <span className="truncate font-semibold text-[#222]">{selectedApplication.event.title}</span>
                  </>
                )}
              </nav>}
              actions={<><VendorSearchField value={searchQuery} onChange={setSearchQuery} /><NotificationBell appearance="header" /></>}
            />

            <main className="px-4 pb-8 pt-5 sm:px-6 lg:px-8">
              {error && <p role="alert" className="mb-2 rounded-md border border-rose-200 bg-rose-50 p-2 text-[12px] text-rose-700">{error}</p>}
              {loading ? (
                <div role="status" className="rounded-lg border border-[#e5e5e5] bg-white p-8 text-center text-xs text-[#777]">
                  Loading staff passes…
                </div>
              ) : !hasLoaded ? (
                <button type="button" disabled={refreshing} onClick={() => void refreshPasses()} className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">
                  {refreshing ? 'Loading…' : 'Try again'}
                </button>
              ) : approvedApplications.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-orange-700"><PassIcon /></div>
                  <h1 className="vendor-staff-empty-title mt-4 text-lg font-extrabold text-slate-900">No approved stands yet</h1>
                  <p className="mt-2 max-w-xl text-sm text-slate-600">Staff passes will appear here after an organizer approves your stand application.</p>
                  <Link to="/vendor/applications" className="vendor-button mt-5 inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
                    View my applications
                  </Link>
                </div>
              ) : !hasSearchResults ? (
                <div className="rounded-lg border border-[#e5e5e5] bg-white p-6 text-center">
                  <p className="text-[12px] font-bold text-[#333]">No matching staff passes or events</p>
                  <p className="mt-1 text-[11px] text-[#777]">Try another event, staff name, email, or pass code.</p>
                </div>
              ) : selectedApplication ? (
                <>
                  {showSelectedApplication && (
                    <>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h1 className="truncate text-3xl font-extrabold tracking-tight text-[#151515] sm:text-4xl">Staff passes</h1>
                          <p className="mt-0.5 truncate text-[11px] text-[#777]">
                            {selectedApplication.event?.title ?? 'Event'}
                            {selectedApplication.assignedStand ? ` · Stand ${selectedApplication.assignedStand}` : ''}
                            {selectedApplication.event?.date ? ` · ${formatShortDate(selectedApplication.event.date)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={refreshing}
                          onClick={() => void refreshPasses()}
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-[#171717] px-2 text-[11px] font-bold text-white disabled:cursor-not-allowed"
                        >
                          {refreshing ? 'Refreshing…' : 'Refresh payment status'}
                        </button>
                      </div>

                      <InvoiceSummary application={selectedApplication} staffCount={registeredStaff.length} />

                      {selectedApplication.invoice?.status === 'PAID' ? (
                        <div className="mt-2 grid gap-2 lg:grid-cols-3">
                          {visibleSelectedStaff.map(member => (
                            <StaffPassCard key={member.id} member={member} application={selectedApplication} onRemove={() => removeStaff(member.id)} />
                          ))}
                          {!query && (
                            <AddStaffForm
                              key={selectedApplication.id}
                              applicationId={selectedApplication.id}
                              remainingPasses={Math.max(0, selectedApplication.allocatedStaffPasses - registeredStaff.length)}
                              onAdded={refreshStaff}
                            />
                          )}
                        </div>
                      ) : (
                        <div className="mt-2 flex min-h-[110px] items-center justify-center rounded-lg border border-dashed border-[#dedede] bg-white px-4 text-center">
                          <p className="max-w-[260px] text-[12px] leading-relaxed text-[#777]">
                            Staff passes unlock after the vendor completes payment for the invoice.
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {otherApplications.length > 0 && (
                    <div className={`${showSelectedApplication ? 'mt-2' : ''} space-y-1.5`}>
                      {otherApplications.map(application => (
                        <OtherApplication key={application.id} application={application} />
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </main>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function AddStaffForm({
  applicationId,
  remainingPasses,
  onAdded,
}: {
  applicationId: string;
  remainingPasses: number;
  onAdded: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});
  const [message, setMessage] = useState('');

  if (remainingPasses <= 0) {
    return (
      <div className="flex flex-col justify-center rounded-lg border border-amber-200 bg-amber-50 p-3">
        <h2 className="text-[12px] font-bold text-amber-900">Staff-pass limit reached</h2>
        <p className="mt-1 text-[11px] text-amber-800">All passes allocated to this stand are in use. Remove a staff member to free a pass.</p>
      </div>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    setError('');
    setMessage('');
    const errors: typeof fieldErrors = {};
    if (trimmedName.length < 2) {
      errors.name = 'Enter a staff name of at least 2 characters.';
    } else if (trimmedName.length > 120) {
      errors.name = 'Use 120 characters or fewer.';
    }
    if (!isValidEmailAddress(trimmedEmail)) {
      errors.email = 'Enter a valid staff email address (254 characters or fewer).';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await addStaffMember(applicationId, { name: trimmedName, email: trimmedEmail });
      setName('');
      setEmail('');
      setMessage('Staff member added.');
      await onAdded();
    } catch (saveError) {
      setError(axios.isAxiosError<{ message?: string }>(saveError)
        ? saveError.response?.data.message ?? 'Unable to add this staff member. Please try again.'
        : 'Unable to add this staff member. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-2 rounded-lg border border-[#e5e5e5] bg-white p-3">
      <h2 className="text-[12px] font-bold text-[#222]">Add staff member</h2>
      <p className="text-[11px] text-[#555]">{remainingPasses} pass{remainingPasses === 1 ? '' : 'es'} remaining.</p>
      <label className="block text-[12px] font-semibold text-[#444]">
        Name
        <input required maxLength={120} value={name} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'staff-name-error' : undefined} onChange={event => { setName(event.target.value); setFieldErrors(current => ({ ...current, name: undefined })); }} className="mt-1 w-full rounded border border-[#d8d8d8] px-2 py-1 text-[12px]" />
        {fieldErrors.name && <span id="staff-name-error" role="alert" className="mt-1 block text-[11px] text-rose-700">{fieldErrors.name}</span>}
      </label>
      <label className="block text-[12px] font-semibold text-[#444]">
        Email
        <input required type="email" maxLength={254} value={email} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'staff-email-error' : undefined} onChange={event => { setEmail(event.target.value); setFieldErrors(current => ({ ...current, email: undefined })); }} className="mt-1 w-full rounded border border-[#d8d8d8] px-2 py-1 text-[12px]" />
        {fieldErrors.email && <span id="staff-email-error" role="alert" className="mt-1 block text-[11px] text-rose-700">{fieldErrors.email}</span>}
      </label>
      {error && <p role="alert" className="text-[12px] text-rose-700">{error}</p>}
      {message && <p role="status" className="text-[12px] text-emerald-700">{message}</p>}
      <button type="submit" disabled={saving} className="rounded-md bg-[#171717] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50">
        {saving ? 'Adding…' : 'Add staff'}
      </button>
    </form>
  );
}

function InvoiceSummary({ application, staffCount }: { application: VendorApplication; staffCount: number }) {
  const paid = application.invoice?.status === 'PAID';
  const remaining = Math.max(0, application.allocatedStaffPasses - staffCount);

  return (
    <section className={`flex min-h-[24px] flex-wrap items-center justify-between gap-2 rounded-lg border px-2 py-1 ${
      paid ? 'border-[#e5e5e5] bg-white' : 'border-[#f2dfb6] bg-white'
    }`}>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className={`shrink-0 rounded-full border px-1 py-0.5 text-xs font-bold leading-none ${
          paid ? 'border-[#8bd9ba] bg-[#e8fff5] text-[#138a61]' : 'border-[#ffc66d] bg-white text-[#bf6a00]'
        }`}>
          {paid ? 'Paid' : application.invoice ? 'Unpaid' : 'Pending'}
        </span>
        <p className="truncate text-[11px] text-[#555]">
          {application.invoice
            ? `Invoice ${application.invoice.invoiceNumber}${paid ? ' paid' : ` · ${formatCurrency(application.invoice.amount, application.invoice.currency)}`}`
            : 'No invoice is available for this application.'}
        </p>
      </div>
      <p className="shrink-0 text-[11px] font-semibold text-[#333]">
        {staffCount} used · {application.allocatedStaffPasses} allocated · {remaining} remaining
      </p>
    </section>
  );
}

function StaffPassCard({
  member,
  application,
  onRemove,
}: {
  member: VendorStaffWithEvent;
  application: VendorApplication;
  onRemove: () => Promise<void>;
}) {
  const [removing, setRemoving] = useState(false);
  const initials = member.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  const emailHref = `mailto:${member.email}?subject=${encodeURIComponent(`Staff pass: ${application.event?.title ?? 'Event'}`)}&body=${encodeURIComponent(
    `Your entry pass for ${application.event?.title ?? 'the event'} is ${member.entryPassId}${application.assignedStand ? ` (Stand ${application.assignedStand})` : ''}.`,
  )}`;

  return (
    <article className="min-w-0 rounded-lg border border-[#e5e5e5] bg-white p-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="flex h-6 w-[18px] shrink-0 items-center justify-center rounded-full bg-[#f58a00] text-xs font-bold text-white">
          {initials || 'S'}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-[11px] font-bold leading-tight text-[#222]">{member.name}</h2>
          <a href={`mailto:${member.email}`} className="block truncate text-xs leading-tight text-[#777] hover:text-[#d15d2d]">
            {member.email}
          </a>
        </div>
      </div>

      <div className="my-1 flex justify-center">
        <QRCodeSVG value={member.entryPassId} size={76} level="M" title={`Staff entry pass ${member.entryPassId}`} />
      </div>
      <p className="text-center font-mono text-xs leading-tight text-[#333]">{member.entryPassId}</p>
      {member.checkedInAt && (
        <p className="mt-1 text-center text-xs text-[#555]">
          Checked in: {new Date(member.checkedInAt).toLocaleString('en-ZA')}
        </p>
      )}

      <div className="mt-1 grid grid-cols-2 gap-1">
        <a
          href={emailHref}
          className="vendor-button rounded border border-[#d8d8d8] bg-white px-1 py-1 text-center text-xs font-medium text-[#444] hover:bg-slate-50"
        >
          Email pass
        </a>
        <button
          type="button"
          disabled={removing}
          onClick={async () => {
            setRemoving(true);
            await onRemove();
            setRemoving(false);
          }}
          className="rounded border border-[#d8d8d8] bg-white px-1 py-1 text-xs font-medium text-[#444] disabled:opacity-50"
        >
          {removing ? 'Removing…' : 'Remove'}
        </button>
      </div>
    </article>
  );
}

function OtherApplication({ application }: { application: VendorApplication }) {
  const paid = application.invoice?.status === 'PAID';

  return (
    <section className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[#ededed] bg-white px-2 py-1.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="flex h-6 w-[18px] shrink-0 items-center justify-center rounded-full bg-white text-[#888]" aria-hidden="true">
          <LockIcon />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-[11px] font-bold leading-tight text-[#333]">
            {application.event?.title ?? 'Event'}
            {application.assignedStand ? ` · Stand ${application.assignedStand}` : ''}
          </h2>
          <p className="truncate text-xs leading-tight text-[#777]">
            {paid
              ? 'Staff passes are available for this paid application.'
              : `Staff passes unlock after payment for ${application.invoice?.invoiceNumber ?? 'the invoice'} (${formatCurrency(application.invoice?.amount ?? application.quotedAmount)}).`}
          </p>
        </div>
      </div>
      <Link
        to={paid ? `/vendor/applications/${application.id}/staff` : '/vendor/applications'}
        className="vendor-button shrink-0 rounded border border-[#d8d8d8] bg-white px-1.5 py-1 text-xs font-medium text-[#444] hover:bg-slate-50"
      >
        {paid ? 'View passes' : 'View invoice'}
      </Link>
    </section>
  );
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short' }).format(new Date(value));
}

function formatCurrency(value: number | string, currency = 'ZAR') {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value));
}

function matchesApplicationSearch(application: VendorApplication, query: string) {
  return [
    application.event?.title,
    application.event?.venue,
    application.event?.date,
    application.requestedStandType,
    application.requestedStandSize,
    application.assignedStand,
    application.invoice?.invoiceNumber,
    application.status,
  ].some(value => value?.toLocaleLowerCase().includes(query));
}

function LockIcon() {
  return <svg aria-hidden="true" className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 10V7a4 4 0 00-8 0v3m-2 0h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2z" /></svg>;
}

function PassIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.75h7l5 5V20a1.25 1.25 0 0 1-1.25 1.25h-10.5A1.25 1.25 0 0 1 6 20V5a1.25 1.25 0 0 1 1-1.25Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 4v5h5M9 13h6M9 16h6" />
    </svg>
  );
}
