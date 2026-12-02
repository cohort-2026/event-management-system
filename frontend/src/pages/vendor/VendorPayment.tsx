import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/legacy/Modal';
import {
  getVendorInvoicePayment,
  processVendorInvoicePayment,
  type VendorInvoicePaymentView,
} from '@/services/paymentService';

interface VendorPaymentProps {
  invoiceId: string | null;
  onClose: () => void;
}

export default function VendorPayment({ invoiceId, onClose }: VendorPaymentProps) {
  if (!invoiceId) return null;
  return <VendorPaymentDialog key={invoiceId} invoiceId={invoiceId} onClose={onClose} />;
}

function VendorPaymentDialog({ invoiceId, onClose }: VendorPaymentProps & { invoiceId: string }) {
  const [payment, setPayment] = useState<VendorInvoicePaymentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submittedState, setSubmittedState] = useState(false);
  const [confirmCancellation, setConfirmCancellation] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);

  useEffect(() => {
    let active = true;
    getVendorInvoicePayment(invoiceId)
      .then(response => { if (active) setPayment(response.data.data); })
      .catch(loadError => {
        if (active) setError(getErrorMessage(loadError, 'Payment details could not be loaded.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [invoiceId]);

  const paymentIsFinal = payment?.invoice.status === 'PAID' ||
    payment?.payment?.status === 'PAID' ||
    payment?.payment?.status === 'CANCELLED';

  const requestClose = () => {
    if (processing) return;
    if (paymentIsFinal) {
      onClose();
      return;
    }
    setConfirmCancellation(true);
    setError('');
  };

  const runOutcome = async (outcome: 'SUCCESS' | 'FAILED' | 'CANCELLED') => {
    if (!invoiceId || submitted.current || processing) return;
    if (outcome !== 'CANCELLED' && !confirmed) {
      setError('Confirm the transaction before continuing.');
      return;
    }
    submitted.current = true;
    setSubmittedState(true);
    setProcessing(true);
    setError('');
    try {
      const response = await processVendorInvoicePayment(invoiceId, outcome);
      setPayment(response.data.data);
      setConfirmCancellation(false);
      if (outcome === 'FAILED') {
        submitted.current = false;
        setSubmittedState(false);
      }
    } catch (submitError) {
      submitted.current = false;
      setSubmittedState(false);
      setError(getErrorMessage(submitError, 'The simulated payment could not be processed.'));
    } finally {
      setProcessing(false);
    }
  };

  const confirmCancelPayment = async () => {
    if (!payment || !invoiceId) {
      onClose();
      return;
    }
    await runOutcome('CANCELLED');
  };

  return (
    <Modal open={Boolean(invoiceId)} onClose={requestClose} title="Simulated invoice payment" size="md">
      {confirmCancellation ? (
        <div className="space-y-5">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <h3 className="font-bold text-amber-950">Cancel this payment?</h3>
            <p className="mt-2 text-sm leading-5 text-amber-900">
              Are you sure you want to cancel the simulated payment for this invoice? The payment will not be marked as paid.
            </p>
          </div>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={processing}
              onClick={() => setConfirmCancellation(false)}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              Keep paying
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={() => void confirmCancelPayment()}
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {processing ? 'Cancelling…' : 'Yes, cancel payment'}
            </button>
          </div>
        </div>
      ) : loading ? (
        <p role="status" className="py-8 text-center text-sm text-neutral-500">Loading invoice details…</p>
      ) : !payment ? (
        <div>
          <p role={error ? 'alert' : undefined} className="text-sm text-neutral-700">{error || 'Invoice payment details are unavailable.'}</p>
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={requestClose} className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700">Close</button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs font-bold text-amber-900">
            SIMULATED PAYMENT ENVIRONMENT — no real money is transferred
          </p>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Invoice</p>
              <h3 className="mt-1 text-lg font-extrabold text-neutral-950">{payment.invoice.invoiceNumber}</h3>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700">
              {payment.payment?.status ?? payment.invoice.status}
            </span>
          </div>
          <dl className="grid gap-3 rounded-xl bg-neutral-50 p-4 text-sm sm:grid-cols-2">
            <Detail label="Event" value={payment.event.title} />
            <Detail label="Vendor" value={payment.vendor.vendorProfile?.businessName || `${payment.vendor.firstname} ${payment.vendor.lastname}`} />
            <Detail label="Stand" value={`${payment.application.assignedStand ? `Stand ${payment.application.assignedStand}` : 'Assigned stand'} · ${payment.application.requestedStandSize}`} />
            <Detail label="Invoice amount" value={formatPrice(payment.invoice.amount, payment.invoice.currency)} />
            <Detail label="Due date" value={formatDate(payment.invoice.dueAt)} />
            <Detail label="Payment reference" value={payment.payment?.paymentReference || 'Generated after confirmation'} />
          </dl>

          {error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

          {payment.payment?.status === 'PAID' || payment.invoice.status === 'PAID' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <p className="font-extrabold text-emerald-800">Simulated payment successful</p>
              <p className="mt-1 text-sm text-emerald-700">The invoice is marked PAID. No real payment was made.</p>
              <button type="button" onClick={onClose} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Close</button>
            </div>
          ) : payment.payment?.status === 'CANCELLED' ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-center">
              <p className="font-bold text-neutral-800">Simulated payment cancelled</p>
              <p className="mt-1 text-sm text-neutral-600">The invoice remains unpaid.</p>
              <button type="button" onClick={onClose} className="mt-4 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700">Close</button>
            </div>
          ) : (
            <>
              {payment.payment?.status === 'FAILED' && (
                <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  The last simulated attempt failed. The invoice is still unpaid; you can retry.
                </p>
              )}
              <label className="flex items-start gap-3 rounded-lg border border-neutral-200 p-3 text-sm text-neutral-700">
                <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-0.5" />
                I confirm that I want to run this internally simulated transaction.
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <button type="button" disabled={processing || submittedState || !confirmed} onClick={() => void runOutcome('SUCCESS')} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  {processing ? 'Processing…' : 'Simulate success'}
                </button>
                <button type="button" disabled={processing || submittedState || !confirmed} onClick={() => void runOutcome('FAILED')} className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  Simulate failure
                </button>
                <button type="button" disabled={processing || submittedState} onClick={() => setConfirmCancellation(true)} className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-50">
                  Cancel payment
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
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

function getErrorMessage(error: unknown, fallback: string) {
  return axios.isAxiosError<{ message?: string }>(error)
    ? error.response?.data.message ?? fallback
    : fallback;
}
