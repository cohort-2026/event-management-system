import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import { getMyVendorPayments } from '@/services/paymentService';
import type { VendorPayment } from '@/types/vendor';
import StatusBadge from '@/components/ui/StatusBadge';

export default function PaymentHistory() {
  const [payments, setPayments] = useState<VendorPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getMyVendorPayments(page)
      .then(response => {
        if (!active) return;
        setPayments(response.data.data);
        setTotal(response.data.pagination.total);
        setTotalPages(response.data.pagination.totalPages);
      })
      .catch(() => { if (active) setError('Unable to load payment history. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, reloadKey]);

  return (
    <PageWrapper appearance="light">
      <div className="flex min-h-screen bg-[#fafafa]">
        <VendorSidebar />
        <div className="min-w-0 flex-1">
          <DashboardNavbar
            title={<span className="text-xs font-extrabold">Payment history</span>}
            actions={<><VendorSearchField /><NotificationBell appearance="header" /></>}
          />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Vendor account</p>
                <h1 className="mt-1 font-heading text-2xl font-bold text-neutral-950">Payment history</h1>
                <p className="mt-2 text-sm text-neutral-600">Review invoice transactions for your event stands.</p>
              </div>
              <Link to="/vendor/applications" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-neutral-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                View applications
              </Link>
            </div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm font-semibold text-amber-950">Payment environment</p>
              <p className="text-sm text-amber-900">Transactions shown are simulated. No real money is transferred.</p>
            </div>
            {error ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                <p>{error}</p>
                <button type="button" onClick={() => { setLoading(true); setError(''); setReloadKey(current => current + 1); }} className="mt-3 font-semibold underline underline-offset-2">
                  Retry
                </button>
              </div>
            ) : loading ? (
              <div role="status" className="rounded-xl border border-neutral-200 bg-white py-12 text-center text-sm text-neutral-500">Loading payment history…</div>
            ) : payments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
                <h2 className="font-semibold text-neutral-900">No payment activity yet</h2>
                <p className="mt-2 text-sm text-neutral-500">When you pay an issued stand invoice, its transaction will appear here.</p>
                <Link to="/vendor/applications" className="mt-4 inline-flex text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
                  Go to My applications
                </Link>
              </div>
            ) : (
              <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm" aria-label="Stand payment transactions">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-4">
                  <div>
                    <h2 className="font-bold text-neutral-900">Stand transactions</h2>
                    <p className="mt-1 text-xs text-neutral-500">{total} transaction{total === 1 ? '' : 's'} recorded</p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-[800px] w-full text-left text-sm">
                    <thead className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold text-neutral-500">
                      <tr>
                        <th scope="col" className="px-5 py-3">Transaction</th>
                        <th scope="col" className="px-4 py-3">Invoice / event</th>
                        <th scope="col" className="px-4 py-3">Amount</th>
                        <th scope="col" className="px-4 py-3">Date</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-5 py-3">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {payments.map(payment => (
                        <tr key={payment.id}>
                          <td className="max-w-52 px-5 py-4">
                            <p className="truncate font-mono text-xs font-semibold text-neutral-800" title={payment.paymentReference}>{payment.paymentReference}</p>
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-semibold text-neutral-900">{payment.invoiceNumber}</p>
                            <p className="mt-0.5 text-xs text-neutral-500">{payment.eventName}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 font-semibold text-neutral-900">{formatPrice(Number(payment.amount), payment.currency)}</td>
                          <td className="whitespace-nowrap px-4 py-4 text-neutral-600">{payment.transactionDate ? formatDate(payment.transactionDate) : 'Not completed'}</td>
                          <td className="px-4 py-4"><StatusBadge status={payment.status} context="payment" /></td>
                          <td className="px-5 py-4"><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">Simulated</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-5 py-4">
                    <p className="text-xs text-neutral-500">Page {page} of {totalPages}</p>
                    <div className="flex gap-2">
                      <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setError(''); setPage(current => current - 1); }} className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                      <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setError(''); setPage(current => current + 1); }} className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </main>
        </div>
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
