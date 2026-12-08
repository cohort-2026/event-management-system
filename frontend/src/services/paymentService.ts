import api from '@/services/api';
import type { BookingStatus, PaymentStatus } from '@/types/booking';
import type { VendorPayment } from '@/types/vendor';

export interface PaymentView {
  booking: {
    reference: string;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    quantity: number;
    totalAmount: number;
    event: { title: string; startTime: string };
    ticketType: { name: string } | null;
    items: Array<{ ticketTypeName: string; quantity: number; unitPrice: number; total: number }>;
  };
  payment: {
    status: PaymentStatus;
    amount: number;
    currency: string;
    simulated: boolean;
    createdAt: string | null;
  };
  tickets: Array<{
    id: string;
    referenceNumber: string;
    type: string;
    status: string;
    issuedAt: string;
    ticketTypeName: string | null;
  }>;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const getMyPayment = (bookingId: string) =>
  api.get<ApiResponse<PaymentView>>(`/payments/${encodeURIComponent(bookingId)}`);

export const processSimulatedPayment = (bookingId: string, outcome: 'SUCCESS' | 'FAILED') =>
  api.post<ApiResponse<PaymentView>>(`/payments/${encodeURIComponent(bookingId)}/process`, { outcome });

export interface VendorInvoicePaymentView {
  invoice: {
    id: string;
    invoiceNumber: string;
    amount: number;
    taxRate: number;
    taxAmount: number;
    currency: string;
    status: 'ISSUED' | 'PAID' | 'VOID' | 'OVERDUE';
    issuedAt: string;
    dueAt: string;
  };
  event: { id: string; title: string; venue: string; date: string; startTime: string };
  application: { id: string; assignedStand: string | null; requestedStandType: string; requestedStandSize: string };
  vendor: {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
    organizationName?: string | null;
    vendorProfile?: { businessName: string; contactPerson: string; contactEmail: string; contactPhone: string } | null;
  };
  payment: {
    id: string;
    paymentReference: string;
    amount: number;
    currency: string;
    status: VendorPayment['status'];
    paymentType: 'SIMULATED';
    transactionDate: string | null;
  } | null;
  simulated: true;
}

export interface OrganizerVendorPayment extends VendorPayment {
  vendor: {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
  };
}

export const getVendorInvoicePayment = (invoiceId: string) =>
  api.get<ApiResponse<VendorInvoicePaymentView>>(`/payments/vendor/invoices/${encodeURIComponent(invoiceId)}`);

export const processVendorInvoicePayment = (
  invoiceId: string,
  outcome: 'SUCCESS' | 'FAILED' | 'CANCELLED',
) =>
  api.post<ApiResponse<VendorInvoicePaymentView>>(
    `/payments/vendor/invoices/${encodeURIComponent(invoiceId)}/process`,
    { confirmed: true, outcome },
  );

export const getMyVendorPayments = (page = 1, limit = 20) =>
  api.get<ApiResponse<VendorPayment[]> & { pagination: { page: number; limit: number; total: number; totalPages: number } }>(
    '/payments/vendor/history',
    { params: { page, limit } },
  );

export const getOrganizerVendorPayments = (page = 1, limit = 5) =>
  api.get<ApiResponse<OrganizerVendorPayment[]> & { pagination: { page: number; limit: number; total: number; totalPages: number } }>(
    '/payments/organizer/history',
    { params: { page, limit } },
  );
