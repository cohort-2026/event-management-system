export type VendorApplicationStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

export interface VendorProfile {
  id: string;
  businessName: string;
  businessType: string;
  businessAddress: string;
  businessDescription: string;
  businessRegistrationNumber: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  productsServices: string[];
  supportingDocumentUrls: string[];
  status: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  profileCompletionStatus?: 'COMPLETE' | 'INCOMPLETE';
  completionPercentage?: number;
  documentSubmissionStatus?: 'NOT_SUBMITTED' | 'ACTION_REQUIRED' | 'PENDING_REVIEW' | 'VERIFIED';
  createdAt: string;
  updatedAt: string;
}

export interface PendingVendorProfile extends VendorProfile {
  user: {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
    isActive: boolean;
    createdAt: string;
    vendorDocuments: VendorDocument[];
  };
}

export type UpdateVendorProfileDto = Omit<
  VendorProfile,
  'id' | 'status' | 'rejectionReason' | 'reviewedAt' | 'createdAt' | 'updatedAt'
  | 'profileCompletionStatus' | 'completionPercentage' | 'documentSubmissionStatus'
>;

export interface VendorApplication {
  id: string;
  eventId: string;
  vendorId: string;
  companyName: string;
  registrationNumber: string;
  description: string;
  requestedStandType: string;
  requestedStandSize: string;
  standDescription: string;
  supportingInformation?: string | null;
  standAreaSqm: number | string;
  standRatePerSqm: number | string;
  tablesAndChairsAmount: number | string;
  extensionCordAmount: number | string;
  quotedAmount: number | string;
  allocatedStaffPasses: number;
  assignedStand?: string | null;
  status: VendorApplicationStatus;
  decidedById?: string | null;
  decidedAt?: string | null;
  rejectionReason?: string | null;
  invoiceId?: string;
  invoice?: VendorInvoice | null;
  staffMembers?: VendorStaffMember[];
  createdAt: string;
  vendor?: {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
    isActive?: boolean;
    vendorProfile?: {
      businessName: string;
      businessType?: string;
      businessAddress: string;
      businessDescription?: string;
      businessRegistrationNumber?: string;
      contactPerson?: string;
      contactEmail?: string;
      contactPhone: string;
      productsServices?: string[];
      supportingDocumentUrls?: string[];
      logoUrl?: string | null;
    } | null;
  };
  decidedBy?: {
    firstname: string;
    lastname: string;
  } | null;
  event?: {
    id: string;
    title: string;
    date: string;
    venue: string;
    startTime?: string;
    endTime?: string;
    status?: string;
  };
}

export interface VendorInvoice {
  id: string;
  invoiceNumber: string;
  amount: number | string;
  taxRate: number | string;
  taxAmount: number | string;
  currency: string;
  status: 'ISSUED' | 'PAID' | 'VOID' | 'OVERDUE';
  emailStatus?: 'PENDING' | 'SENT' | 'FAILED';
  emailSentAt?: string | null;
  issuedAt: string;
  dueAt: string;
  vendorPayment?: {
    id: string;
    paymentReference: string;
    status: VendorPaymentStatus;
    paymentType: 'SIMULATED';
    transactionDate?: string | null;
  } | null;
}

export type VendorPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'OVERDUE';

export interface VendorPayment {
  id: string;
  paymentReference: string;
  invoiceNumber: string;
  eventName: string;
  amount: number | string;
  currency: string;
  status: VendorPaymentStatus;
  paymentType: 'SIMULATED';
  transactionDate?: string | null;
  createdAt: string;
}

export interface VendorStaffMember {
  id: string;
  applicationId: string;
  name: string;
  email: string;
  entryPassId: string;
  checkedInAt: string | null;
}

export interface VendorStaffWithEvent extends VendorStaffMember {
  application: {
    id: string;
    event: {
      id: string;
      title: string;
      date: string;
      venue: string;
    };
  };
}

export interface VendorStaffPassAllocationRule {
  standType: string;
  minStandAreaSqm: number | string;
  maxStandAreaSqm: number | string | null;
  maxStaffPasses: number;
}

export interface VendorDocument {
  id: string;
  originalName: string;
  sizeBytes: number;
  status?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  vendor?: {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
  };
  reviewedBy?: {
    id: string;
    firstname: string;
    lastname: string;
  } | null;
}

export type CreateVendorApplicationDto = Pick<
  VendorApplication,
  'eventId' | 'requestedStandType' | 'requestedStandSize' | 'standDescription' | 'supportingInformation'
> & { staffMembers: AddStaffMemberDto[]; tablesAndChairsIncluded: boolean; extensionCordIncluded: boolean };
export type AddStaffMemberDto = Pick<VendorStaffMember, 'name' | 'email'>;
