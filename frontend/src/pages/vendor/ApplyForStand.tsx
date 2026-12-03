import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import PageWrapper from '@/components/layout/PageWrapper';
import VendorSidebar, { VendorMenuButton } from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import Button from '@/components/legacy/Button';
import { getEventById } from '@/services/eventService';
import { applyForStand, getAllMyApplications, getStaffPassAllocations, getVendorProfile } from '@/services/vendorService';
import type { Event } from '@/types/event';
import type { VendorApplication, VendorProfile, VendorStaffPassAllocationRule } from '@/types/vendor';

interface ApplicationStaffMember {
  name: string;
  email: string;
}

const standOptions = [
  { type: 'Standard', size: '3m x 3m', width: 3, depth: 3 },
  { type: 'Double', size: '3m x 6m', width: 3, depth: 6 },
];

export default function ApplyForStand() {
  const { id: eventId } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [applications, setApplications] = useState<VendorApplication[]>([]);
  const [staffPassAllocationRules, setStaffPassAllocationRules] = useState<VendorStaffPassAllocationRule[]>([]);
  const [event, setEvent] = useState<Event | null>(null);
  const [requestedStandType, setRequestedStandType] = useState(standOptions[0].type);
  const [requestedStandSize, setRequestedStandSize] = useState(standOptions[0].size);
  const [standDescription, setStandDescription] = useState('');
  const [powerNeeded, setPowerNeeded] = useState('');
  const [foodHandling, setFoodHandling] = useState('');
  const [supportingInformation, setSupportingInformation] = useState('');
  const [staffMembers, setStaffMembers] = useState<ApplicationStaffMember[]>([]);
  const [tablesAndChairsIncluded, setTablesAndChairsIncluded] = useState(false);
  const [extensionCordIncluded, setExtensionCordIncluded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showNextSteps, setShowNextSteps] = useState(false);

  useEffect(() => {
    let active = true;
    if (!eventId) return;

    Promise.all([getVendorProfile(), getAllMyApplications(), getEventById(eventId), getStaffPassAllocations()])
      .then(([profileResponse, loadedApplications, eventResponse, allocationResponse]) => {
        if (!active) return;
        setProfile(profileResponse.data.data);
        setApplications(loadedApplications);
        setEvent(eventResponse.data.data);
        setStaffPassAllocationRules(allocationResponse.data.data);
        const previousApplication = loadedApplications
          .filter(application => application.eventId === eventId && application.status === 'REJECTED')
          .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];
        setRequestedStandType(previousApplication?.requestedStandType ?? standOptions[0].type);
        setRequestedStandSize(previousApplication?.requestedStandSize ?? standOptions[0].size);
        setStandDescription(previousApplication?.standDescription ?? '');
        setSupportingInformation(previousApplication?.supportingInformation ?? '');
        setStaffMembers(previousApplication?.staffMembers?.map(({ name, email }) => ({ name, email })) ?? []);
        setTablesAndChairsIncluded(Number(previousApplication?.tablesAndChairsAmount ?? 0) > 0);
        setExtensionCordIncluded(Number(previousApplication?.extensionCordAmount ?? 0) > 0);
        const latestRejected = loadedApplications
          .filter(application => application.eventId === eventId && application.status === 'REJECTED')
          .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];
        const hasActiveApplication = loadedApplications.some(application =>
          application.eventId === eventId && application.status !== 'REJECTED',
        );
        if (!hasActiveApplication && latestRejected) {
          setRequestedStandType(latestRejected.requestedStandType);
          setRequestedStandSize(latestRejected.requestedStandSize);
          setStandDescription(latestRejected.standDescription);
          setSupportingInformation(latestRejected.supportingInformation ?? '');
          setStaffMembers(latestRejected.staffMembers?.map(({ name, email }) => ({ name, email })) ?? []);
        }
      })
      .catch(() => {
        if (active) setError('Unable to load this event and your business profile. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [eventId]);

  const activeApplication = useMemo(() => applications.find(application =>
    application.eventId === eventId && application.status !== 'REJECTED',
  ), [applications, eventId]);
  const rejectedApplication = useMemo(() => applications
    .filter(application => application.eventId === eventId && application.status === 'REJECTED')
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0],
  [applications, eventId]);

  const dimensions = /^(\d{1,3}(?:\.\d{1,2})?)\s*m?\s*[x×]\s*(\d{1,3}(?:\.\d{1,2})?)\s*m?$/i.exec(requestedStandSize);
  const standWidth = dimensions ? Number(dimensions[1]) : 0;
  const standDepth = dimensions ? Number(dimensions[2]) : 0;
  const standArea = Math.round(standWidth * standDepth * 100) / 100;
  const ratePerSquareMetre = Number(event?.vendorStandRatePerSqm ?? 0);
  const subtotal = Math.round(standArea * ratePerSquareMetre * 100) / 100
    + (tablesAndChairsIncluded ? 2000 : 0) + (extensionCordIncluded ? 100 : 0);
  const taxRate = event?.vendorInvoiceTaxRate;
  const taxAmount = taxRate === undefined ? null : Math.round(subtotal * taxRate) / 100;
  const quote = taxAmount === null ? null : subtotal + taxAmount;
  const registrationOpensAt = event ? new Date(event.registrationOpensAt ?? event.createdAt) : null;
  const registrationClosesAt = event ? new Date(event.registrationClosesAt ?? event.startTime) : null;
  const now = new Date();
  const registrationOpen = Boolean(event && event.status === 'PUBLISHED' && registrationOpensAt && registrationClosesAt &&
    registrationOpensAt <= now && registrationClosesAt > now && new Date(event.startTime) > now);
  const selectedPreset = standOptions.find(option => option.size === requestedStandSize && option.type === requestedStandType);
  const customSize = !selectedPreset;
  const allocatedStaffPasses = findStaffPassAllocation(staffPassAllocationRules, requestedStandType, standArea);

  const selectStand = (type: string, size: string) => {
    setRequestedStandType(type);
    setRequestedStandSize(size);
    setError('');
  };

  const submitApplication = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!eventId) {
      setError('This event could not be found.');
      return;
    }
    if (!dimensions || standWidth <= 0 || standDepth <= 0 || standWidth > 100 || standDepth > 100) {
      setError('Enter a valid stand size in metres, such as 3m x 3m.');
      return;
    }
    if (allocatedStaffPasses === null) {
      setError('Staff-pass allocation is not available for this stand. Please try again later.');
      return;
    }
    if (staffMembers.length > allocatedStaffPasses) {
      setError(`This stand allows up to ${allocatedStaffPasses} staff passes. Remove extra staff before submitting.`);
      return;
    }
    if (standDescription.trim().length < 10) {
      setError('Describe what you plan to sell or show (at least 10 characters).');
      return;
    }

    const applicationDetails = [
      powerNeeded.trim() && `Power needed: ${powerNeeded.trim()}`,
      foodHandling.trim() && `Food handling: ${foodHandling.trim()}`,
      supportingInformation.trim(),
    ].filter(Boolean).join('\n');
    if (applicationDetails.length > 2000) {
      setError('Supporting information must be no more than 2000 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await applyForStand({
        eventId,
        requestedStandType,
        requestedStandSize,
        standDescription: standDescription.trim(),
        supportingInformation: applicationDetails,
        staffMembers,
        tablesAndChairsIncluded,
        extensionCordIncluded,
      });
      setMessage('Your stand request has been submitted.');
    } catch (requestError) {
      const responseMessage = axios.isAxiosError<{ message?: string }>(requestError)
        ? requestError.response?.data.message
        : undefined;
      setError(responseMessage ?? 'Unable to submit your application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!eventId) {
    return <PageWrapper><p role="alert" className="text-sm font-medium text-rose-700">This event could not be found.</p></PageWrapper>;
  }

  return (
    <PageWrapper>
      <div className="vendor-apply-page min-h-screen bg-[#fafafa] text-[#171717]">
        <div className="flex min-h-screen">
          <VendorSidebar />

          <div className="min-w-0 flex-1">
            <header className="vendor-topbar sticky top-0 z-20 flex h-11 items-center justify-between gap-2 border-b border-[#e7e7e7] bg-white px-4">
              <div className="flex min-w-0 items-center gap-1">
              <VendorMenuButton />
              <nav className="flex min-w-0 items-center gap-1 text-[8px] font-semibold" aria-label="Breadcrumb">
                <Link to="/vendor/events" className="shrink-0 text-[#777] hover:text-[#171717]">Find events</Link>
                <span className="text-[#aaa]">/</span>
                <span className="truncate text-[#777]">{event?.title ?? 'Event'}</span>
                <span className="text-[#aaa]">/</span>
                <span className="shrink-0 text-[#222]">Apply</span>
              </nav>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <VendorSearchField />
                <NotificationBell appearance="header" />
              </div>
            </header>

            <main className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-6 sm:px-6 lg:px-8">
              {loading ? (
                <p role="status" className="py-10 text-center text-[9px] text-neutral-500">Loading event and business profile…</p>
              ) : error && !event ? (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-[9px] font-medium text-rose-700">{error}</p>
              ) : !profile?.businessName ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <h2 className="text-[10px] font-bold text-neutral-900">Complete your business profile first</h2>
                  <p className="mt-1 text-[8px] text-neutral-700">Your saved business details are included with the stand request.</p>
                  <Link to="/vendor/profile" className="mt-2 inline-flex text-[8px] font-semibold text-brand-700 hover:text-brand-900">Open business profile</Link>
                </div>
              ) : event && (
                <>
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-rose-700">Vendor application</p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">Apply for a stand</h1>
                    <p className="mt-1 text-sm text-neutral-600">Tell the organizer about your business and the space you need.</p>
                  </div>
                  <Link to="/vendor/events" className="vendor-button inline-flex min-h-10 items-center rounded-lg border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">Back to events</Link>
                </div>
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.8fr)]">
                  <aside className="space-y-4">
                    <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-[#ff8c63] via-[#f14b2d] to-[#f97316]">
                        {event.bannerImageUrl && <img src={event.bannerImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                        {!event.bannerImageUrl && (
                          <>
                            <span className="absolute -left-5 top-6 h-16 w-16 rounded-full bg-[#ffb45c]" />
                            <span className="absolute left-[27%] top-8 h-20 w-20 rounded-full bg-[#ad2c18]/75" />
                            <span className="absolute right-2 -top-5 h-12 w-12 rounded-full bg-[#ffb46b]/70" />
                          </>
                        )}
                        <div className="absolute left-3 top-3 flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl bg-white text-[#222] shadow-sm">
                          <span className="text-xs font-bold leading-4 text-rose-600">
                            {new Date(event.startTime).toLocaleDateString('en-ZA', { month: 'short' }).toUpperCase()}
                          </span>
                          <span className="text-xl font-extrabold leading-6">
                            {new Date(event.startTime).toLocaleDateString('en-ZA', { day: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      <div className="p-5">
                        <h2 className="text-lg font-extrabold leading-6 text-neutral-900">{event.title}</h2>
                        <p className="mt-1 text-sm text-neutral-500">
                          {new Date(event.startTime).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                          {' · '}{event.venue}
                        </p>
                        <dl className="mt-5 space-y-3 text-sm">
                          <InfoRow label="Expected" value={`${event.capacity.toLocaleString()} attendees`} />
                          <div className="flex items-end justify-between gap-3">
                            <div>
                              <dt className="text-neutral-500">Provided</dt>
                              <dd className="text-neutral-500">Extension cord (10 m)</dd>
                            </div>
                            <dd className="text-right font-semibold text-neutral-800">R100</dd>
                          </div>
                          <InfoRow label="Stands left" value={`${event.availableVendorStands} of ${event.vendorStandsAvailable}`} />
                          <InfoRow label="Rate" value={`${formatRate(ratePerSquareMetre)}/m²`} />
                          <InfoRow label="Event time" value={`${formatTime(event.startTime)} – ${formatTime(event.endTime)}`} />
                          <InfoRow label="Applications open" value={new Date(event.registrationOpensAt ?? event.createdAt).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} />
                          <InfoRow label="Applications close" value={new Date(event.registrationClosesAt ?? event.startTime).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} />
                        </dl>
                      </div>
                    </article>

                  </aside>

                  <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="mb-5 border-b border-neutral-100 pb-4">
                      <h2 className="text-lg font-extrabold text-neutral-900">Application details</h2>
                      <p className="mt-1 text-sm text-neutral-500">
                        Applying as <span className="font-bold text-neutral-800">{profile.businessName}</span>
                        {profile.businessRegistrationNumber && ` · ${profile.businessRegistrationNumber}`}
                      </p>
                    </div>

                    {activeApplication ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <h3 className="text-sm font-semibold text-amber-950">
                          You already have a {activeApplication.status.toLowerCase().replace('_', ' ')} application for this event.
                        </h3>
                        {activeApplication.assignedStand && <p className="mt-1 text-[8px] text-amber-900">Assigned stand: {activeApplication.assignedStand}</p>}
                        <Link to="/vendor/applications" className="mt-1 inline-flex text-[8px] font-semibold text-brand-700 underline">View your applications</Link>
                      </div>
                    ) : !registrationOpen ? (
                      <div className="rounded-md border border-neutral-200 bg-neutral-50 p-2 text-[9px] text-neutral-700">
                        {registrationOpensAt && now < registrationOpensAt
                          ? `Applications open ${registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}.`
                          : `Applications closed ${registrationClosesAt?.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) ?? 'for this event'}.`}
                      </div>
                    ) : event.availableVendorStands === 0 ? (
                      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">
                        All vendor stands for this event have been allocated.
                      </div>
                    ) : (
                      <form onSubmit={submitApplication} className="space-y-6">
                        {rejectedApplication && (
                          <div className="rounded-md border border-rose-200 bg-rose-50 p-2 text-[8px] text-rose-800">
                            <h3 className="font-semibold">Update your rejected application</h3>
                            {rejectedApplication.rejectionReason && <p className="mt-1 whitespace-pre-line">{rejectedApplication.rejectionReason}</p>}
                            <p className="mt-1 text-[7px]">Your previous request is preserved. Submitting creates a new application.</p>
                          </div>
                        )}

                        <fieldset>
                          <legend className="mb-3 text-sm font-bold text-neutral-800">Choose your stand size</legend>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {standOptions.map(option => {
                              const area = option.width * option.depth;
                              return (
                                <label
                                  key={option.size}
                                  className={`flex min-h-24 cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition ${
                                    requestedStandSize === option.size
                                      ? 'border-rose-600 ring-1 ring-rose-600'
                                      : 'border-neutral-200 hover:border-neutral-400'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="standSize"
                                    checked={requestedStandSize === option.size}
                                    onChange={() => selectStand(option.type, option.size)}
                                    className="sr-only"
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate text-[8px] font-bold leading-[10px] text-neutral-900">{option.type} · {option.size}</span>
                                    <span className="mt-1 block text-xs text-neutral-500">
                                      {area} m² · {formatRate(ratePerSquareMetre)}/m² · {findStaffPassAllocation(staffPassAllocationRules, option.type, area) ?? 'Allocation unavailable'} staff passes
                                    </span>
                                  </span>
                                  <span className={`h-3 w-3 shrink-0 rounded-full border ${
                                    requestedStandSize === option.size ? 'border-[3px] border-rose-600' : 'border-neutral-300'
                                  }`} />
                                </label>
                              );
                            })}
                            {customSize && (
                              <label className="flex min-h-14 items-center justify-between gap-1.5 rounded-md border border-rose-600 px-2 py-2 ring-1 ring-rose-600 sm:col-span-2">
                                <span>
                                  <span className="block text-[8px] font-bold text-neutral-900">Previous request · {requestedStandType}</span>
                                  <span className="block text-[7px] text-neutral-500">Revise this size or choose a preset.</span>
                                </span>
                                <span className="h-3 w-3 shrink-0 rounded-full border-[3px] border-rose-600" />
                              </label>
                            )}
                          </div>
                          {customSize && (
                            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                              <label className="text-[8px] font-semibold text-neutral-700">
                                Stand type
                                <input value={requestedStandType} onChange={formEvent => setRequestedStandType(formEvent.target.value)} required minLength={2} maxLength={80} className={inputClassName} />
                              </label>
                              <label className="text-[8px] font-semibold text-neutral-700">
                                Size (width × depth, metres)
                                <input value={requestedStandSize} onChange={formEvent => setRequestedStandSize(formEvent.target.value)} required minLength={2} maxLength={80} className={inputClassName} />
                              </label>
                            </div>
                          )}
                        </fieldset>

                        <fieldset>
                          <legend className="mb-1 text-[8px] font-bold leading-[10px] text-neutral-800">Add-on</legend>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            <button
                              type="button"
                              aria-pressed={tablesAndChairsIncluded}
                              onClick={() => setTablesAndChairsIncluded(current => !current)}
                              className={`vendor-apply-addon-button flex min-h-14 w-full cursor-pointer items-center justify-between gap-1.5 rounded-md border bg-white px-2 py-2 text-left transition ${
                                tablesAndChairsIncluded
                                  ? 'border-rose-600 ring-1 ring-rose-600'
                                  : 'border-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-[8px] font-bold leading-[10px] text-neutral-900">Tables and chairs</span>
                                <span className="mt-0.5 block truncate text-[7px] leading-[9px] text-neutral-500">
                                  20 chairs · 4 tables · R2,000
                                </span>
                              </span>
                              <span className={`h-3 w-3 shrink-0 rounded-full border ${
                                tablesAndChairsIncluded ? 'border-[3px] border-rose-600' : 'border-neutral-300'
                              }`} />
                            </button>
                            <button
                              type="button"
                              aria-pressed={extensionCordIncluded}
                              onClick={() => setExtensionCordIncluded(current => !current)}
                              className={`vendor-apply-addon-button flex min-h-14 w-full cursor-pointer items-center justify-between gap-1.5 rounded-md border bg-white px-2 py-2 text-left transition ${
                                extensionCordIncluded
                                  ? 'border-rose-600 ring-1 ring-rose-600'
                                  : 'border-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-[8px] font-bold leading-[10px] text-neutral-900">Extension cord</span>
                                <span className="mt-0.5 block truncate text-[7px] leading-[9px] text-neutral-500">
                                  10 m · R100
                                </span>
                              </span>
                              <span className={`h-3 w-3 shrink-0 rounded-full border ${
                                extensionCordIncluded ? 'border-[3px] border-rose-600' : 'border-neutral-300'
                              }`} />
                            </button>
                          </div>
                        </fieldset>

                        <label className="block text-[8px] font-bold leading-[10px] text-neutral-800">
                          What will you sell or show?
                          <textarea
                            required
                            minLength={10}
                            maxLength={2000}
                            rows={1}
                            value={standDescription}
                            onChange={formEvent => setStandDescription(formEvent.target.value)}
                            placeholder="Describe the products or services you will offer at this event."
                            className={`${inputClassName} !h-20 resize-y py-2`}
                          />
                        </label>

                        <div className="grid gap-1.5 sm:grid-cols-2">
                          <label className="block text-[8px] font-bold leading-[10px] text-neutral-800">
                            Power needed
                            <select value={powerNeeded} onChange={formEvent => setPowerNeeded(formEvent.target.value)} className={inputClassName}>
                              <option value="">Select an option</option>
                              <option value="Yes">Yes</option>
                              <option value="No">No</option>
                            </select>
                          </label>
                          <label className="block text-[8px] font-bold leading-[10px] text-neutral-800">
                            Handling food?
                            <select value={foodHandling} onChange={formEvent => setFoodHandling(formEvent.target.value)} className={inputClassName}>
                              <option value="">Select an option</option>
                              <option value="Yes">Yes</option>
                              <option value="No">No</option>
                            </select>
                          </label>
                        </div>

                        <details className="rounded-md border border-neutral-200 px-2 py-1">
                          <summary className="cursor-pointer text-[7px] font-semibold text-neutral-600">Staff passes and additional information (optional)</summary>
                          <div className="space-y-2 pt-2">
                            <label className="block text-[8px] font-bold text-neutral-800">
                              Other information
                              <textarea
                                maxLength={2000}
                                rows={2}
                                value={supportingInformation}
                                onChange={formEvent => setSupportingInformation(formEvent.target.value)}
                                placeholder="Anything else the organizer should know."
                                className={`${inputClassName} !h-auto py-1.5`}
                              />
                            </label>
                            <section className="space-y-1.5 border-t border-neutral-100 pt-2">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <h3 className="text-[8px] font-bold text-neutral-900">Staff passes</h3>
                                  <p className="text-[7px] text-neutral-500">
                                    {allocatedStaffPasses === null
                                      ? 'Staff-pass allocation is unavailable.'
                                      : `Add up to ${allocatedStaffPasses} staff members for this stand.`}
                                  </p>
                                </div>
                                <Button type="button" variant="secondary" size="sm" disabled={allocatedStaffPasses === null || staffMembers.length >= allocatedStaffPasses} onClick={() => setStaffMembers(current => [...current, { name: '', email: '' }])}>
                                  + Add staff
                                </Button>
                              </div>
                              {allocatedStaffPasses !== null && staffMembers.length >= allocatedStaffPasses && (
                                <p className="text-[7px] text-amber-700">All {allocatedStaffPasses} staff passes for this stand are in use.</p>
                              )}
                              {staffMembers.map((member, index) => (
                                <div key={index} className="grid gap-1.5 rounded-md border border-neutral-200 p-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                                  <label className="block text-[8px] font-semibold text-neutral-700">
                                    Name
                                    <input required minLength={2} maxLength={120} value={member.name} onChange={formEvent => setStaffMembers(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: formEvent.target.value } : item))} className={inputClassName} />
                                  </label>
                                  <label className="block text-[8px] font-semibold text-neutral-700">
                                    Email
                                    <input required type="email" maxLength={254} value={member.email} onChange={formEvent => setStaffMembers(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, email: formEvent.target.value } : item))} className={inputClassName} />
                                  </label>
                                  <Button type="button" variant="ghost" size="sm" onClick={() => setStaffMembers(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove staff member ${index + 1}`}>
                                    Remove
                                  </Button>
                                </div>
                              ))}
                            </section>
                          </div>
                        </details>

                        <div className="flex min-h-20 items-center justify-between gap-3 rounded-xl bg-neutral-950 px-5 py-4 text-white">
                          <div>
                            <p className="text-sm font-semibold text-white/70">Estimated stand fee</p>
                            <p className="mt-1 text-sm">{standArea.toLocaleString()} m² × {formatRate(ratePerSquareMetre)} per m²</p>
                            {tablesAndChairsIncluded && <p className="mt-0.5 text-[7px] leading-[9px]">Tables and chairs · R2,000</p>}
                            {extensionCordIncluded && <p className="mt-0.5 text-[7px] leading-[9px]">Extension cord · R100</p>}
                            {taxAmount !== null && <p className="mt-0.5 text-[7px] leading-[9px]">Tax ({taxRate}%) · {formatCurrency(taxAmount)}</p>}
                          </div>
                          <p className="text-[16px] font-black leading-5">{quote === null ? 'Tax rate unavailable' : formatCurrency(quote)}</p>
                        </div>

                        {error && <p role="alert" className="text-[8px] font-medium text-rose-700">{error}</p>}
                        {message && <p role="status" className="text-[8px] font-medium text-emerald-700">{message} <Link to="/vendor/applications" className="underline">View my applications</Link></p>}
                        <div className="flex justify-end gap-1.5">
                          <Link to="/vendor/events" className="vendor-button inline-flex min-h-11 items-center rounded-lg border border-neutral-200 px-5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">Cancel</Link>
                          <Button type="submit" className="!min-h-11 !rounded-lg !px-5 !text-sm bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600" loading={submitting} disabled={Boolean(message)}>
                            Send application
                          </Button>
                        </div>
                      </form>
                    )}
                  </section>
                  <article className="col-span-full rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:px-7">
                    <h3 className="text-base font-extrabold text-neutral-900">What happens next</h3>
                    <p className="mt-2 text-sm text-neutral-600">The organizer reviews your application and will contact you with the outcome.</p>
                    <button
                      type="button"
                      aria-expanded={showNextSteps}
                      aria-controls="application-next-steps"
                      onClick={() => setShowNextSteps(open => !open)}
                      className="mt-2 text-sm font-semibold text-rose-700 hover:text-rose-800"
                    >
                      {showNextSteps ? 'Read less' : 'Read more'}
                    </button>
                    {showNextSteps && (
                      <ol id="application-next-steps" className="mt-3 list-inside list-decimal space-y-2 text-sm text-neutral-600">
                        <li>If approved, you get a stand number and an invoice.</li>
                        <li>Pay within 7 days to keep your stand.</li>
                        <li>Add your staff to get door passes.</li>
                      </ol>
                    )}
                  </article>
                </div>
                </>
              )}
            </main>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right font-semibold text-neutral-800">{value}</dd>
    </div>
  );
}

const inputClassName = 'mt-1 h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100';

function formatCurrency(value: number) {
  const amount = new Intl.NumberFormat('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `R${amount.replace(/\u00a0/g, ' ').replace(',', '.')}`;
}

function formatRate(value: number) {
  return `R${new Intl.NumberFormat('en-ZA', { maximumFractionDigits: 2 }).format(value)}`;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function findStaffPassAllocation(
  rules: VendorStaffPassAllocationRule[],
  standType: string,
  standAreaSqm: number,
): number | null {
  const matchingRules = rules
    .filter(rule => rule.standType.toLocaleLowerCase() === standType.toLocaleLowerCase()
      || rule.standType === '*')
    .filter(rule => Number(rule.minStandAreaSqm) <= standAreaSqm
      && (rule.maxStandAreaSqm === null || Number(rule.maxStandAreaSqm) > standAreaSqm))
    .sort((left, right) => {
      const leftMatchesType = left.standType.toLocaleLowerCase() === standType.toLocaleLowerCase();
      const rightMatchesType = right.standType.toLocaleLowerCase() === standType.toLocaleLowerCase();
      if (leftMatchesType !== rightMatchesType) return leftMatchesType ? -1 : 1;
      return Number(right.minStandAreaSqm) - Number(left.minStandAreaSqm);
    });
  return matchingRules[0]?.maxStaffPasses ?? null;
}
