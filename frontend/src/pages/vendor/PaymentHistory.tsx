import { useEffect, useState } from 'react';
import PageWrapper from '@/components/layout/PageWrapper';
import VendorSidebar, { VendorMenuButton } from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import { getMyVendorPayments } from '@/services/paymentService';
import type { VendorPayment } from '@/types/vendor';

export default function PaymentHistory() {
  const [payments, setPayments] = useState<VendorPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyVendorPayments()
      .then(response => { if (active) setPayments(response.data.data); })
      .catch(() => { if (active) setError('Unable to load simulated payment history.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <PageWrapper appearance="light">
      <div className="flex min-h-screen bg-[#fafafa]">
        <VendorSidebar />
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-11 items-center justify-between border-b border-[#e7e7e7] bg-white px-4">
            <div className="flex items-center gap-2"><VendorMenuButton /><span className="text-xs font-extrabold">Payment history</span></div>
            <div className="flex items-center gap-2"><VendorSearchField /><NotificationBell appearance="header" /></div>
          </header>
          <main className="px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-5">
              <h1 className="text-xl font-extrabold text-neutral-950">Simulated Payment History</h1>
              <p className="mt-1 text-sm text-neutral-500">No real payments or money transfers occurred.</p>
            </div>
            {loading ? <p className="py-10 text-center text-sm text-neutral-500">Loading payment history…</p> :
              error ? <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</p> :
                payments.length === 0 ? <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">No simulated transactions yet.</div> :
                  <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
                    <table className="min-w-full text-left text-sm">
                      <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500">
                        <tr><th className="px-4 py-3">Payment reference</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Type</th></tr>
                      </thead>
                      <tbody>
                        {payments.map(payment => (
                          <tr key={payment.id} className="border-b border-neutral-100 last:border-b-0">
                            <td className="max-w-48 break-all px-4 py-3 font-mono text-xs font-bold">{payment.paymentReference}</td>
                            <td className="px-4 py-3 font-semibold">{payment.invoiceNumber}</td>
                            <td className="px-4 py-3">{payment.eventName}</td>
                            <td className="px-4 py-3 font-semibold">{formatPrice(Number(payment.amount), payment.currency)}</td>
                            <td className="px-4 py-3 text-neutral-600">{payment.transactionDate ? formatDate(payment.transactionDate) : 'Not completed'}</td>
                            <td className="px-4 py-3"><Status status={payment.status} /></td>
                            <td className="px-4 py-3"><span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">SIMULATED</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>}
          </main>
        </div>
      </div>
    </PageWrapper>
  );
}

function Status({ status }: { status: VendorPayment['status'] }) {
  const classes: Record<VendorPayment['status'], string> = {
    UNPAID: 'bg-neutral-100 text-neutral-700',
    PENDING: 'bg-sky-50 text-sky-700',
    PAID: 'bg-emerald-50 text-emerald-700',
    FAILED: 'bg-rose-50 text-rose-700',
    CANCELLED: 'bg-neutral-100 text-neutral-700',
    OVERDUE: 'bg-amber-50 text-amber-800',
  };
  return <span className={`rounded-full px-2 py-1 text-xs font-bold ${classes[status]}`}>{status}</span>;
}

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(amount);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
}
