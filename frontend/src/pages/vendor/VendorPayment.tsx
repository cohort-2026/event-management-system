import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import VendorSidebar, { VendorMenuButton } from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import Spinner from '@/components/legacy/Spinner';
import {
  getVendorInvoicePayment,
  processVendorInvoicePayment,
  type VendorInvoicePaymentView,
} from '@/services/paymentService';

export default function VendorPayment() {
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get('invoiceId') ?? '';
  const [payment, setPayment] = useState<VendorInvoicePaymentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);

  useEffect(() => {
    if (!invoiceId) {
      setLoading(false);
      return;
    }
    let active = true;
    getVendorInvoicePayment(invoiceId)
      .then(response => { if (active) setPayment(response.data.data); })
      .catch(loadError => {
        if (active) setError(axios.isAxiosError<{ message?: string }>(loadError)
          ? loadError.response?.data.message ?? 'Payment details could not be loaded.'
          : 'Payment details could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [invoiceId]);

  const runOutcome = async (outcome: 'SUCCESS' | 'FAILED' | 'CANCELLED') => {
    if (submitted.current || processing) return;
    if (outcome !== 'CANCELLED' && !confirmed) {
      setError('Confirm the transaction before continuing.');
      return;
    }
    submitted.current = true;
    setProcessing(true);
    setError('');
    try {
      const response = await processVendorInvoicePayment(invoiceId, outcome);
      setPayment(response.data.data);
    } catch (submitError) {
      submitted.current = false;
      setError(axios.isAxiosError<{ message?: string }>(submitError)
        ? submitError.response?.data.message ?? 'The simulated payment could not be processed.'
        : 'The simulated payment could not be processed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PageWrapper appearance="light">
      <div className="flex min-h-screen bg-[#fafafa]">
        <VendorSidebar />
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-11 items-center justify-between border-b border-[#e7e7e7] bg-white px-4">
            <div className="flex items-center gap-2"><VendorMenuButton /><span className="text-xs font-extrabold">Simulated invoice payment</span></div>
            <div className="flex items-center gap-2"><VendorSearchField /><NotificationBell appearance="header" /></div>
          </header>
          <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
            {loading ? <div className="flex justify-center py-20"><Spinner /></div> : !invoiceId || !payment ? (
              <section className="rounded-xl border border-neutral-200 bg-white p-8 text-center">
                <p className="font-semibold">{error || 'No invoice reference was provided.'}</p>
                <Link to="/vendor/applications" className="mt-4 inline-block text-sm font-bold text-rose-700">Back to applications</Link>
              </section>
            ) : (
              <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="bg-amber-50 px-5 py-3 text-center">
                  <p className="text-xs font-bold text-amber-900">SIMULATED PAYMENT ENVIRONMENT — no real money is transferred</p>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Invoice</p>
                      <h1 className="mt-1 text-xl font-extrabold text-neutral-950">{payment.invoice.invoiceNumber}</h1>
                    </div>
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700">{payment.payment?.status ?? payment.invoice.status}</span>
                  </div>
                  <dl className="mt-5 grid gap-3 rounded-xl bg-neutral-50 p-4 text-sm sm:grid-cols-2">
                    <Detail label="Event" value={payment.event.title} />
                    <Detail label="Vendor" value={payment.vendor.vendorProfile?.businessName || `${payment.vendor.firstname} ${payment.vendor.lastname}`} />
                    <Detail label="Stand" value={`${payment.application.assignedStand ? `Stand ${payment.application.assignedStand}` : 'Assigned stand'} · ${payment.application.requestedStandSize}`} />
                    <Detail label="Invoice amount" value={formatPrice(payment.invoice.amount, payment.invoice.currency)} />
                    <Detail label="Due date" value={formatDate(payment.invoice.dueAt)} />
                    <Detail label="Payment reference" value={payment.payment?.paymentReference || 'Generated after confirmation'} />
                  </dl>

                  {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

                  {payment.invoice.status === 'PAID' || payment.payment?.status === 'PAID' ? (
                    <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                      <p className="text-lg font-extrabold text-emerald-800">Simulated payment successful</p>
                      <p className="mt-1 text-sm text-emerald-700">The invoice is marked PAID. Staff passes are available.</p>
                      <Link to="/vendor/applications" className="mt-4 inline-block rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white">View applications</Link>
                    </div>
                  ) : (
                    <>
                      <label className="mt-5 flex items-start gap-3 rounded-lg border border-neutral-200 p-3 text-sm text-neutral-700">
                        <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-0.5" />
                        I confirm that I want to run this internally simulated transaction.
                      </label>
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <button type="button" disabled={processing || submitted.current || !confirmed} onClick={() => void runOutcome('SUCCESS')} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                          Simulate Successful Payment
                        </button>
                        <button type="button" disabled={processing || submitted.current || !confirmed} onClick={() => void runOutcome('FAILED')} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                          Simulate Failed Payment
                        </button>
                        <button type="button" disabled={processing || submitted.current} onClick={() => void runOutcome('CANCELLED')} className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-50">
                          Cancel Payment
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </PageWrapper>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-neutral-500">{label}</dt><dd className="mt-1 break-words font-semibold text-neutral-900">{value}</dd></div>;
}

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}
