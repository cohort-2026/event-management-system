import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import type { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, CameraOff, LoaderCircle, Search, TicketCheck, UserRound, Zap } from 'lucide-react';
import { getEventAttendance, getEventRegistrations, getManagedEvent, searchEventStaffPasses, type EventAttendanceSummary, type EventRegistration, type EventStaffPass } from '@/services/eventService';
import { checkInTicket, scanTicketQr, type TicketCheckInResult } from '@/services/ticketService';
import type { Event } from '@/types/event';

const errorMessage = (error: unknown, fallback: string) =>
  axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? fallback : fallback;

type CheckInFeedback = {
  kind: 'success' | 'already_checked_in' | 'invalid' | 'error';
  title: string;
  message: string;
  ticket?: TicketCheckInResult;
  attendee?: TicketCheckInResult['attendee'];
  ticketType?: string;
  checkedInAt?: string | null;
};

const checkInError = (error: unknown): CheckInFeedback => {
  if (!axios.isAxiosError<{ message?: string }>(error)) {
    return { kind: 'error', title: 'Connection problem', message: 'Check-in could not reach the server. Try again.' };
  }
  const status = error.response?.status;
  const message = error.response?.data?.message?.toLowerCase() ?? '';
  if (status === 400) {
    return { kind: 'invalid', title: 'Invalid QR code', message: 'The QR code could not be validated.' };
  }
  if (status === 403) {
    return { kind: 'error', title: 'Organizer access required', message: 'Your account is not authorized to check in tickets.' };
  }
  if (status === 404) {
    return { kind: 'invalid', title: 'Invalid code or ticket', message: 'This code or ticket is invalid for this event.' };
  }
  if (status === 409 && message.includes('payment')) {
    return { kind: 'error', title: 'Payment not completed', message: 'This ticket cannot be checked in until its payment is confirmed.' };
  }
  if (status === 409 && message.includes('booking')) {
    return { kind: 'error', title: 'Booking not confirmed', message: 'This ticket is not eligible for check-in.' };
  }
  if (status === 409 && message.includes('event')) {
    return { kind: 'invalid', title: 'Invalid code or ticket', message: 'This code or ticket is invalid for this event.' };
  }
  if (status === 409) {
    return { kind: 'error', title: 'Ticket invalid', message: 'This ticket is cancelled or not eligible for check-in.' };
  }
  return { kind: 'error', title: 'Check-in failed', message: 'The ticket could not be checked in. Try again.' };
};

const cameraErrorDetails = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

const isCameraUnavailable = (details: string): boolean =>
  /NotFoundError|DevicesNotFoundError|OverconstrainedError|ConstraintNotSatisfiedError/i.test(details);

const cameraStartMessage = (error: unknown): string => {
  const details = cameraErrorDetails(error);
  if (/NotAllowedError|PermissionDeniedError|permission denied/i.test(details)) {
    return 'Camera permission was denied. Allow camera access in your browser and device settings, then try again.';
  }
  if (isCameraUnavailable(details)) {
    return 'No compatible camera was found. Connect a camera or use guest search.';
  }
  if (/NotReadableError|TrackStartError/i.test(details)) {
    return 'The camera is unavailable or in use by another app. Close other camera apps and try again.';
  }
  return 'The camera could not start. Check camera permissions and device settings, or use guest search.';
};

export default function CheckIn() {
  const { id = '' } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistration[] | null>(null);
  const [attendance, setAttendance] = useState<EventAttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [cameraError, setCameraError] = useState('');
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<EventRegistration | null>(null);
  const [feedback, setFeedback] = useState<CheckInFeedback | null>(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [staffMatches, setStaffMatches] = useState<EventStaffPass[]>([]);
  const [staffSearchBusy, setStaffSearchBusy] = useState(false);
  const [staffSearchError, setStaffSearchError] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<EventStaffPass | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const startingRef = useRef<Promise<null> | null>(null);
  const stoppingRef = useRef<Promise<void> | null>(null);
  const mountedRef = useRef(false);
  const scannedRef = useRef(false);
  const checkInBusyRef = useRef(false);
  const cameraGenerationRef = useRef(0);

  const stopCamera = useCallback(async () => {
    cameraGenerationRef.current += 1;
    if (stoppingRef.current) return stoppingRef.current;
    const scanner = scannerRef.current;
    if (!scanner) return;
    scannerRef.current = null;
    const starting = startingRef.current;
    const stopping = (async () => {
      try {
        if (starting) {
          try {
            await starting;
          } catch {
            return;
          }
        }
        await scanner.stop();
      } catch (error) {
        console.error('Could not stop the scanner camera:', error);
        if (mountedRef.current) setCameraError('The camera could not be stopped. Close this page to release it.');
      } finally {
        if (mountedRef.current) {
          setCameraActive(false);
          setTorchAvailable(false);
          setTorchOn(false);
        }
      }
    })();
    stoppingRef.current = stopping;
    await stopping;
    stoppingRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void stopCamera();
    };
  }, [stopCamera]);

  const refreshAttendance = useCallback(async () => {
    const [attendanceResult, registrationsResult] = await Promise.allSettled([
      getEventAttendance(id),
      getEventRegistrations(id),
    ]);
    if (mountedRef.current) {
      if (attendanceResult.status === 'fulfilled') setAttendance(attendanceResult.value.data.data);
      if (registrationsResult.status === 'fulfilled') setRegistrations(registrationsResult.value.data.data);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.all([getManagedEvent(id), getEventRegistrations(id), getEventAttendance(id)])
      .then(([eventResponse, registrationsResponse, attendanceResponse]) => {
        if (!active) return;
        setEvent(eventResponse.data.data);
        setRegistrations(registrationsResponse.data.data);
        setAttendance(attendanceResponse.data.data);
      })
      .catch(error => {
        if (active) setLoadError(errorMessage(error, 'Event or guest list could not be loaded.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id, retry]);

  useEffect(() => {
    const query = search.trim();
    if (!query) return;
    let active = true;
    const timer = setTimeout(() => {
      searchEventStaffPasses(id, query)
        .then(response => { if (active) setStaffMatches(response.data.data); })
        .catch(error => {
          if (active) setStaffSearchError(errorMessage(error, 'Staff passes could not be searched. Try again.'));
        })
        .finally(() => { if (active) setStaffSearchBusy(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [id, search]);

  const submitCheckIn = async (request: () => ReturnType<typeof scanTicketQr>) => {
    if (checkInBusyRef.current) return;
    checkInBusyRef.current = true;
    setCheckInBusy(true);
    setFeedback(null);
    try {
      const response = await request();
      const ticket = response.data.data;
      if (ticket.passType !== 'staff') setAttendance(current => {
        if (!current) return current;
        const totalCheckedInTickets = current.totalCheckedInTickets + 1;
        return {
          ...current,
          totalCheckedInTickets,
          totalNotYetCheckedInTickets: Math.max(0, current.totalNotYetCheckedInTickets - 1),
          attendancePercentage: current.totalConfirmedTickets === 0
            ? 0
            : Number(((totalCheckedInTickets / current.totalConfirmedTickets) * 100).toFixed(2)),
        };
      });
      setFeedback({
        kind: 'success',
        title: 'Checked in',
        message: `${ticket.event.title} · ${ticket.referenceNumber}`,
        ticket,
        attendee: response.data.attendee,
        ticketType: response.data.ticketType,
        checkedInAt: response.data.checkedInAt,
      });
      try {
        await refreshAttendance();
      } catch {
        // The successful ticket response remains authoritative; attendance can be refreshed later.
      }
    } catch (error) {
      const payload = axios.isAxiosError<{
        status?: string;
        attendee?: TicketCheckInResult['attendee'];
        ticketType?: string;
        checkedInAt?: string | null;
        data?: TicketCheckInResult;
      }>(error) ? error.response?.data : undefined;
      if (payload?.status === 'already_checked_in' && payload.data) {
        setFeedback({
          kind: 'already_checked_in',
          title: 'Already checked in',
          message: 'This attendee was checked in previously.',
          ticket: payload.data,
          attendee: payload.attendee ?? payload.data.attendee,
          ticketType: payload.ticketType ?? payload.data.ticketType,
          checkedInAt: payload.checkedInAt ?? payload.data.checkedInAt,
        });
      } else if (payload?.status === 'invalid') {
        setFeedback({
          kind: 'invalid',
          title: 'Invalid code or ticket',
          message: 'This code or ticket is invalid for this event.',
        });
      } else {
        setFeedback(checkInError(error));
      }
    } finally {
      checkInBusyRef.current = false;
      if (mountedRef.current) setCheckInBusy(false);
    }
  };

  const startCamera = async () => {
    if (cameraBusy || scannerRef.current || selected || selectedStaff || !registrations) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable. Use HTTPS or localhost, or search for a guest below.');
      return;
    }

    setCameraBusy(true);
    setCameraError('');
    setFeedback(null);
    setSelected(null);
    scannedRef.current = false;
    const generation = ++cameraGenerationRef.current;
    try {
      if (stoppingRef.current) await stoppingRef.current;
      if (!mountedRef.current || cameraGenerationRef.current !== generation) return;
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
      if (!mountedRef.current || cameraGenerationRef.current !== generation) return;
      const scanner = new Html5Qrcode('organizer-qr-reader', {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
      });
      scannerRef.current = scanner;
      const onScan = (decodedText: string) => {
        if (scannedRef.current || checkInBusyRef.current || !mountedRef.current) return;
        scannedRef.current = true;
        void submitCheckIn(() => scanTicketQr(decodedText.trim(), id));
      };
      const scanConfig = { fps: 10, qrbox: (width: number, height: number) => {
        const size = Math.floor(Math.min(width, height) * 0.65);
        return { width: size, height: size };
      } };
      const starting = (async () => {
        try {
          return await scanner.start({ facingMode: 'environment' }, scanConfig, onScan, () => {});
        } catch (error) {
          if (!isCameraUnavailable(cameraErrorDetails(error)) ||
            !mountedRef.current || cameraGenerationRef.current !== generation) throw error;
          console.warn('Preferred camera unavailable; trying the default camera:', error);
          return scanner.start({ facingMode: 'environment' }, { ...scanConfig, videoConstraints: {} }, onScan, () => {});
        }
      })();
      startingRef.current = starting;
      await starting;
      if (!mountedRef.current || scannerRef.current !== scanner) return;
      setCameraActive(true);
      if (typeof MediaStreamTrack !== 'undefined' && typeof MediaStreamTrack.prototype.getCapabilities === 'function') {
        try {
          setTorchAvailable(scanner.getRunningTrackCameraCapabilities().torchFeature().isSupported());
        } catch (error) {
          console.error('Could not inspect camera light capabilities:', error);
          setCameraError('Camera light controls are unavailable. Scanning is still active.');
        }
      }
    } catch (error) {
      console.error('Could not start the scanner camera:', error);
      if (mountedRef.current) {
        setCameraError(cameraStartMessage(error));
      }
      await stopCamera();
    } finally {
      startingRef.current = null;
      if (mountedRef.current) setCameraBusy(false);
    }
  };

  const toggleTorch = async () => {
    const scanner = scannerRef.current;
    if (!scanner || !cameraActive) return;
    try {
      await scanner.getRunningTrackCameraCapabilities().torchFeature().apply(!torchOn);
      setTorchOn(current => !current);
      setCameraError('');
    } catch (error) {
      console.error('Could not change the camera torch:', error);
      setCameraError('The camera light could not be changed.');
    }
  };

  const updateSearch = (value: string) => {
    setSearch(value);
    setStaffMatches([]);
    setStaffSearchError('');
    setStaffSearchBusy(Boolean(value.trim()));
  };

  const selectGuest = (registration: EventRegistration) => {
    void stopCamera();
    setSelected(registration);
    setSelectedStaff(null);
    setFeedback(null);
    updateSearch('');
  };

  const selectStaffPass = (staff: EventStaffPass) => {
    void stopCamera();
    setSelected(null);
    setSelectedStaff(staff);
    setFeedback(null);
    updateSearch('');
  };

  const resetForNext = () => {
    setSelected(null);
    setSelectedStaff(null);
    setFeedback(null);
    scannedRef.current = false;
  };

  const checkedIn = attendance?.totalCheckedInTickets;
  const screenBackground = feedback?.kind === 'success'
    ? 'bg-emerald-600'
    : feedback?.kind === 'already_checked_in'
      ? 'bg-rose-600'
      : feedback?.kind === 'invalid'
        ? 'bg-neutral-600'
        : 'bg-black';
  const query = search.trim().toLowerCase();
  const matches = query && registrations
    ? registrations.filter(registration =>
      `${registration.attendee.firstname} ${registration.attendee.lastname} ${ticketsFor(registration).map(ticket => ticket.referenceNumber).join(' ')}`
        .toLowerCase().includes(query)).slice(0, 10)
    : [];

  return (
    <main className={`min-h-screen min-h-dvh text-white transition-colors duration-300 ${screenBackground}`}>
      <div
        aria-hidden={Boolean(feedback && feedback.kind !== 'error')}
        className={`mx-auto flex min-h-screen min-h-dvh max-w-lg flex-col px-4 pb-8 pt-5 transition-opacity duration-200 ${feedback && feedback.kind !== 'error' ? 'pointer-events-none opacity-0' : ''}`}
      >
        <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 bg-black px-4">
          <Link to={id ? `/organizer/events/${id}` : '/organizer/events'} aria-label="Close scanner" className="rounded-lg p-2 text-2xl text-white hover:bg-white/10">×</Link>
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-300">Organizer check-in</p>
            <p className="mt-0.5 text-xs text-white/60">Scan a ticket or staff pass, or find a guest</p>
          </div>
          <button type="button" disabled={!torchAvailable || !cameraActive} onClick={() => void toggleTorch()} aria-label={torchOn ? 'Turn camera light off' : 'Turn camera light on'} aria-pressed={torchOn} className={`flex h-11 w-11 items-center justify-center rounded-xl border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-35 ${torchOn ? 'border-orange-400/50 bg-orange-500/15 text-orange-200' : 'border-white/10 bg-white/[0.04] text-white hover:bg-white/10'}`}>
            <Zap aria-hidden="true" size={20} fill={torchOn ? 'currentColor' : 'none'} />
          </button>
        </header>

        <section aria-label="Event attendance" className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-[#141414] px-4 py-3.5">
          <div className="min-w-0 pr-3">
            <p className="truncate text-sm font-semibold text-white">{event?.title ?? 'Event attendance'}</p>
            <p className="mt-0.5 text-xs text-white/60">Tickets checked in</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="text-2xl font-bold tabular-nums text-white">{checkedIn ?? '—'}</span>
            <span className="text-sm text-white/50"> / {attendance?.totalConfirmedTickets ?? '—'}</span>
          </p>
        </section>

        <div className="mt-3 flex gap-3 rounded-xl border border-orange-300/20 bg-orange-300/[0.07] px-3.5 py-3 text-sm leading-5 text-orange-50/90">
          <TicketCheck aria-hidden="true" className="mt-0.5 shrink-0 text-orange-300" size={18} />
          <p>Every QR code is validated with the event check-in service. Searching will not check anyone in until you confirm their ticket or staff pass.</p>
        </div>

        {loading ? (
          <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-white/70"><LoaderCircle aria-hidden="true" className="animate-spin" size={18} />Loading event and guest list…</p>
        ) : loadError ? (
          <div role="alert" className="mt-5 rounded-2xl border border-rose-400/40 bg-rose-950/60 p-5 text-white">
            <div className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" className="mt-0.5 shrink-0 text-rose-300" size={22} />
              <div><p className="font-semibold">Could not load check-in</p><p className="mt-1 text-sm leading-5 text-rose-100/90">{loadError}</p></div>
            </div>
            <button type="button" onClick={() => { setLoadError(''); setLoading(true); setRetry(value => value + 1); }} className="mt-4 min-h-11 w-full rounded-xl border border-rose-200/30 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">Try again</button>
          </div>
        ) : event && registrations && (
          <>
            <section aria-label="QR ticket scanner" className="mt-5 overflow-hidden rounded-3xl border border-white/10 bg-[#111] shadow-[0_16px_60px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between px-4 pb-3 pt-4">
                <div>
                  <h1 className="text-base font-bold tracking-tight">Scan a ticket or staff pass</h1>
                  <p className="mt-1 text-xs text-white/60">{cameraActive ? 'Camera is live · align the QR code in the frame' : 'Fast, secure entry validation'}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${cameraActive ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-white/60'}`}>
                  {cameraActive ? 'Live' : 'Ready'}
                </span>
              </div>
              <div className="relative mx-3 mb-3 flex min-h-[19rem] flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#080808] sm:min-h-[21rem]">
                <div id="organizer-qr-reader" className="w-full" />
                {cameraBusy && !cameraActive && <p role="status" className="flex items-center gap-2 py-6 text-sm text-white/80"><LoaderCircle aria-hidden="true" className="animate-spin text-orange-300" size={18} />Starting camera…</p>}
                {!cameraActive && !cameraBusy && !selected && !selectedStaff && (
                  <div className="flex w-full flex-col items-center px-5 py-8 text-center">
                    <div aria-hidden="true" className="relative flex h-40 w-40 items-center justify-center rounded-[1.65rem] border border-orange-400/20 bg-orange-400/[0.04] text-orange-300">
                      <span className="absolute inset-0 rounded-[1.65rem] border-2 border-orange-400/50" />
                      <Camera aria-hidden="true" size={42} strokeWidth={1.5} />
                      <span className="absolute -left-1 -top-1 h-5 w-5 rounded-tl-lg border-l-[3px] border-t-[3px] border-orange-400" />
                      <span className="absolute -right-1 -top-1 h-5 w-5 rounded-tr-lg border-r-[3px] border-t-[3px] border-orange-400" />
                      <span className="absolute -bottom-1 -left-1 h-5 w-5 rounded-bl-lg border-b-[3px] border-l-[3px] border-orange-400" />
                      <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-br-lg border-b-[3px] border-r-[3px] border-orange-400" />
                    </div>
                    <p className="mt-5 max-w-xs text-sm font-medium leading-5 text-white/90">Ask the guest to open their ticket, then hold its QR code steady in the scan frame.</p>
                    <p className="mt-2 text-xs text-white/50">Keep the code bright and fully visible.</p>
                    <button type="button" disabled={cameraBusy} onClick={() => void startCamera()} className="mt-5 flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-black transition hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 disabled:opacity-50">
                      <Camera aria-hidden="true" size={18} />
                      Start camera
                    </button>
                  </div>
                )}
                {cameraActive && (
                  <>
                    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(68vw,16rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-orange-400/25">
                      <span className="absolute -left-0.5 -top-0.5 h-8 w-8 rounded-tl-xl border-l-[3px] border-t-[3px] border-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.45)]" />
                      <span className="absolute -right-0.5 -top-0.5 h-8 w-8 rounded-tr-xl border-r-[3px] border-t-[3px] border-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.45)]" />
                      <span className="absolute -bottom-0.5 -left-0.5 h-8 w-8 rounded-bl-xl border-b-[3px] border-l-[3px] border-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.45)]" />
                      <span className="absolute -bottom-0.5 -right-0.5 h-8 w-8 rounded-br-xl border-b-[3px] border-r-[3px] border-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.45)]" />
                    </div>
                    <button type="button" onClick={() => void stopCamera()} className="absolute bottom-3 flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-black/85 px-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-300">
                      <CameraOff aria-hidden="true" size={16} />Stop camera
                    </button>
                  </>
                )}
              </div>
            </section>
            {cameraError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-950/60 px-4 py-3 text-sm leading-5 text-rose-100"><AlertCircle aria-hidden="true" className="mt-0.5 shrink-0 text-rose-300" size={18} />{cameraError}</p>}

            {checkInBusy && <p role="status" className="mt-4 flex items-center gap-3 rounded-2xl border border-sky-300/25 bg-sky-950/60 p-4 text-sm font-medium text-sky-100"><LoaderCircle aria-hidden="true" className="animate-spin" size={20} />Validating ticket with the event service…</p>}

            {feedback?.kind === 'error' && (
              <section role="alert" className="mt-4 rounded-xl border border-rose-500 bg-rose-950 p-4">
                <h1 className="font-bold text-white">{feedback.title}</h1>
                <p className="mt-2 text-sm text-white">{feedback.message}</p>
                <button type="button" onClick={resetForNext} className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-bold text-black">Scan or search next</button>
              </section>
            )}

            {selected && (
              <section role="status" className="mt-4 rounded-2xl border border-orange-300/30 bg-[#141414] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-300/10 text-orange-200"><UserRound aria-hidden="true" size={20} /></span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200/80">Guest selected</p>
                    <h2 className="truncate text-base font-bold">{selected.attendee.firstname} {selected.attendee.lastname}</h2>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/[0.05] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Booking</p><p className="mt-1 text-xs font-semibold text-white">{selected.status}</p></div>
                  <div className="rounded-xl bg-white/[0.05] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Payment</p><p className="mt-1 text-xs font-semibold text-white">{selected.paymentStatus}</p></div>
                </div>
                <div className="mt-3 space-y-2">
                  {ticketsFor(selected).length ? ticketsFor(selected).map(ticket => (
                    <div key={ticket.id} className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">{ticket.type} ticket</p>
                          <p className="mt-1 break-all font-mono text-xs text-white/70">{ticket.referenceNumber}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${ticket.status === 'ACTIVE' ? 'bg-emerald-400/15 text-emerald-300' : ticket.status === 'USED' ? 'bg-white/10 text-white/70' : 'bg-rose-400/15 text-rose-200'}`}>{ticket.status}</span>
                      </div>
                      {ticket.status === 'ACTIVE' && feedback?.ticket?.id !== ticket.id ? (
                        <button type="button" disabled={checkInBusy} onClick={() => void submitCheckIn(() => checkInTicket(ticket.id, id))} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
                          {checkInBusy ? 'Checking in…' : 'Check in ticket'}
                        </button>
                      ) : <p className="mt-2 text-xs font-medium text-white/60">{ticket.status === 'USED' ? 'Already checked in' : 'This ticket is not eligible for entry'}</p>}
                    </div>
                  )) : <p className="rounded-xl bg-white/[0.05] p-3 text-sm text-white/70">No ticket issued for this guest.</p>}
                </div>
                <button type="button" onClick={resetForNext} className="mt-4 min-h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-300">Choose another guest</button>
              </section>
            )}

            {selectedStaff && (
              <section role="status" className="mt-4 rounded-2xl border border-orange-300/30 bg-[#141414] p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200/80">Staff pass selected</p>
                <h2 className="mt-1 text-base font-bold">{selectedStaff.name}</h2>
                <p className="mt-1 break-all font-mono text-xs text-white/70">{selectedStaff.entryPassId}</p>
                <p className="mt-2 text-sm text-white/70">
                  {selectedStaff.checkedInAt ? `Already checked in · ${new Date(selectedStaff.checkedInAt).toLocaleString('en-ZA')}` : 'Not checked in'}
                </p>
                <button type="button" disabled={checkInBusy} onClick={() => void submitCheckIn(() => scanTicketQr(selectedStaff.entryPassId, id))} className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
                  {checkInBusy ? 'Checking in…' : selectedStaff.checkedInAt ? 'Verify staff pass' : 'Check in staff pass'}
                </button>
                <button type="button" onClick={resetForNext} className="mt-4 min-h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-300">Choose another guest</button>
              </section>
            )}

            <section className="mt-5">
              <label htmlFor="guest-search" className="mb-2 block text-sm font-semibold text-white/90">Find a guest or staff member</label>
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" size={18} />
                <input id="guest-search" type="search" maxLength={120} value={search} onChange={event => updateSearch(event.target.value)} placeholder="Name, ticket or staff pass reference" className="min-h-12 w-full rounded-xl border border-white/15 bg-[#141414] py-3 pl-11 pr-4 text-base text-white placeholder:text-white/45 focus:border-orange-300/60 focus:outline focus:outline-2 focus:outline-orange-400/60" />
              </div>
              <p className="mt-2 text-xs leading-5 text-white/50">Select a guest or staff member to review their pass before checking in.</p>
            </section>
            {query && (
              <div className="mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
                {matches.length || staffMatches.length ? (
                  <ul className="divide-y divide-white/10">
                    {matches.map(registration => (
                      <li key={registration.id}>
                        <button type="button" onClick={() => selectGuest(registration)} className="w-full px-4 py-3.5 text-left transition hover:bg-white/[0.07] focus-visible:bg-white/[0.07] focus-visible:outline-none">
                          <span className="block text-sm font-semibold text-white">{registration.attendee.firstname} {registration.attendee.lastname}</span>
                          <span className="mt-1 block break-all font-mono text-xs text-white/60">{ticketsFor(registration).map(ticket => ticket.referenceNumber).join(' · ') || 'No ticket issued'}</span>
                        </button>
                      </li>
                    ))}
                    {staffMatches.map(staff => (
                      <li key={`staff-${staff.id}`}>
                        <button type="button" onClick={() => selectStaffPass(staff)} className="w-full px-4 py-3.5 text-left transition hover:bg-white/[0.07] focus-visible:bg-white/[0.07] focus-visible:outline-none">
                          <span className="block text-sm font-semibold text-white">{staff.name} · Staff pass</span>
                          <span className="mt-1 block break-all font-mono text-xs text-white/60">{staff.entryPassId}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : !staffSearchBusy && !staffSearchError ? <p className="px-4 py-4 text-sm text-white/70">No guests or staff match this search.</p> : null}
                {staffSearchBusy && <p role="status" className="px-4 py-3 text-sm text-white/70">Searching staff passes…</p>}
                {staffSearchError && <p role="alert" className="px-4 py-3 text-sm text-rose-200">{staffSearchError}</p>}
              </div>
            )}
            <p className="mt-6 text-center text-xs leading-5 text-white/45">{event.title} · {event.venue}</p>
          </>
        )}
      </div>
      {feedback && feedback.kind !== 'error' && (
        <section
          role={feedback.kind === 'invalid' ? 'alert' : 'status'}
          onClick={resetForNext}
          className={`fixed inset-0 z-50 flex min-h-screen min-h-dvh flex-col items-center justify-between ${screenBackground} overflow-y-auto px-6 pb-8 pt-12 text-center text-white`}
        >
          <div className="w-full max-w-sm">
            <div aria-hidden="true" className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white text-6xl font-bold shadow-lg ${feedback.kind === 'success' ? 'text-emerald-700' : feedback.kind === 'already_checked_in' ? 'text-rose-600' : 'text-neutral-600'}`}>
              {feedback.kind === 'success' ? '✓' : feedback.kind === 'already_checked_in' ? '×' : '!'}
            </div>
            <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.25em] text-white/90">
              {feedback.kind === 'success' ? 'Welcome in' : feedback.kind === 'already_checked_in' ? 'Do not admit' : 'Check ticket'}
            </p>
            <h1 className="mt-2 text-4xl font-black leading-tight text-white">
              {feedback.kind === 'success' ? 'Checked in' : feedback.kind === 'already_checked_in' ? 'Already checked in' : feedback.title}
            </h1>
            {feedback.attendee && (
              <p className="mt-3 text-3xl font-extrabold leading-tight text-white">
                {feedback.attendee.firstname} {feedback.attendee.lastname}
              </p>
            )}
            {feedback.kind === 'invalid' ? (
              <p className="mt-4 text-lg font-semibold text-white">{feedback.message}</p>
            ) : (
              <>
                {feedback.ticketType && <p className="mt-2 text-lg text-white">{feedback.ticketType}</p>}
                {feedback.kind === 'already_checked_in' && (
                  <p className="mt-5 rounded-xl bg-black/15 p-4 text-base font-semibold text-white">
                    First scanned{feedback.checkedInAt
                      ? ` at ${new Date(feedback.checkedInAt).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                    {feedback.ticket?.referenceNumber ? ` · ${feedback.ticket.referenceNumber}` : ''}
                  </p>
                )}
              </>
            )}
          </div>
          <button type="button" onClick={resetForNext} className="w-full max-w-sm rounded-xl bg-white px-5 py-4 text-base font-bold text-neutral-900 shadow-lg">
            Tap to scan next
          </button>
        </section>
      )}
    </main>
  );
}

function ticketsFor(registration: EventRegistration) {
  return registration.tickets ?? (registration.ticket ? [registration.ticket] : []);
}
