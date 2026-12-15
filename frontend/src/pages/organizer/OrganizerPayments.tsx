import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import OrganizerSidebar from '@/components/layout/OrganizerSidebar';
import OrganizerTopBar from '@/components/layout/OrganizerTopBar';
import Spinner from '@/components/legacy/Spinner';
import StatusBadge from '@/components/ui/StatusBadge';
import { getOrganizerVendorPayments, type OrganizerVendorPayment } from '@/services/paymentService';

export default function OrganizerPayments() {
  const [payments, setPayments] = useState<OrganizerVendorPayment[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getOrganizerVendorPayments(page, 20)
      .then(response => {
        if (!active) return;
        setPayments(response.data.data);
        setTotal(response.data.pagination.total);
        setTotalPages(response.data.pagination.totalPages);
      })
      .catch(() => {
        if (active) setError('Stand payment history could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, reloadKey]);

  return (
    <PageWrapper appearance="light">
      <div className="flex min-h-screen bg-neutral-50">
        <OrganizerSidebar />
        <main className="min-w-0 flex-1">
          <div className="sticky top-0 z-30 bg-white shadow-sm">
            <OrganizerTopBar
              title="Stand payments"
              showTitle={false}
              heading={<h1 className="font-heading">Stand payments</h1>}
              headingDetail="Review vendor invoice transactions across your events."
            />
          </div>
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm text-amber-950">
                These are simulated transactions. No real money is transferred.
              </p>
              <Link to="/organizer/events" className="text-sm font-semibold text-amber-950 underline-offset-4 hover:underline">
                Manage stand requests
              </Link>
            </div>

            {error ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setError('');
                    setReloadKey(current => current + 1);
                  }}
                  className="mt-3 font-semibold underline underline-offset-2"
                >
                  Retry
                </button>
              </div>
            ) : loading ? (
              <div role="status" className="flex min-h-48 items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-500">
                <Spinner /> Loading stand payment history…
              </div>
            ) : payments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
                <h2 className="font-semibold text-neutral-900">No stand transactions yet</h2>
                <p className="mt-2 text-sm text-neutral-500">Vendor invoice transactions will appear here as payments are attempted.</p>
              </div>
            ) : (
              <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm" aria-label="Stand payment history">
                <div className="border-b border-neutral-100 px-5 py-4">
                  <h2 className="font-bold text-neutral-900">Transaction ledger</h2>
                  <p className="mt-1 text-xs text-neutral-500">{total} transaction{total === 1 ? '' : 's'} recorded</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-[900px] w-full text-left text-sm">
                    <thead className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold text-neutral-500">
                      <tr>
                        <th scope="col" className="px-5 py-3">Vendor</th>
                        <th scope="col" className="px-4 py-3">Event</th>
                        <th scope="col" className="px-4 py-3">Invoice</th>
                        <th scope="col" className="px-4 py-3">Payment reference</th>
                        <th scope="col" className="px-4 py-3">Amount</th>
                        <th scope="col" className="px-4 py-3">Date</th>
                        <th scope="col" className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {payments.map(payment => (
                        <tr key={payment.id}>
                          <td className="px-5 py-4">
                            <p className="font-semibold text-neutral-900">{payment.vendor.firstname} {payment.vendor.lastname}</p>
                            <p className="mt-0.5 text-xs text-neutral-500">{payment.vendor.email}</p>
                          </td>
                          <td className="px-4 py-4 text-neutral-700">{payment.eventName}</td>
                          <td className="px-4 py-4 font-semibold text-neutral-800">{payment.invoiceNumber}</td>
                          <td className="max-w-52 px-4 py-4">
                            <span className="block truncate font-mono text-xs text-neutral-700" title={payment.paymentReference}>{payment.paymentReference}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 font-semibold text-neutral-900">{formatPrice(Number(payment.amount), payment.currency)}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-600">{payment.transactionDate ? formatDate(payment.transactionDate) : 'Not completed'}</td>
                          <td className="px-5 py-4">
                            <div className="space-y-1">
                              <StatusBadge status={payment.status} context="payment" />
                              <span className="block text-[11px] text-neutral-500">Simulated</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-5 py-4">
                    <p className="text-xs text-neutral-500">Page {page} of {totalPages}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={page <= 1 || loading}
                        onClick={() => { setLoading(true); setError(''); setPage(current => current - 1); }}
                        className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages || loading}
                        onClick={() => { setLoading(true); setError(''); setPage(current => current + 1); }}
                        className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>
    </PageWrapper>
  );
}

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(amount);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
}
