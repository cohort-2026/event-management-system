import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type StatusContext = 'event' | 'booking' | 'application' | 'invoice' | 'payment' | 'ticket' | 'user';
type Tone = 'neutral' | 'orange' | 'blue' | 'green' | 'rose' | 'purple' | 'ink';

const toneClasses: Record<Tone, string> = {
  neutral: 'border-neutral-200 bg-neutral-100 text-neutral-700',
  orange: 'border-orange-200 bg-orange-50 text-orange-800',
  blue: 'border-blue-200 bg-blue-50 text-blue-800',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rose: 'border-rose-200 bg-rose-50 text-rose-800',
  purple: 'border-purple-200 bg-purple-50 text-purple-800',
  ink: 'border-neutral-900 bg-neutral-900 text-white',
};

const statuses: Record<StatusContext, Record<string, Tone>> = {
  event: {
    DRAFT: 'neutral',
    SUBMITTED: 'orange',
    APPROVED: 'blue',
    PUBLISHED: 'green',
    CANCELLED: 'rose',
    COMPLETED: 'ink',
  },
  booking: {
    PENDING: 'orange',
    CONFIRMED: 'green',
    WAITLISTED: 'orange',
    CANCELLED: 'neutral',
    CHECKED_IN: 'purple',
  },
  application: {
    PENDING_REVIEW: 'orange',
    APPROVED: 'blue',
    REJECTED: 'rose',
    WITHDRAWN: 'neutral',
    PAID: 'green',
  },
  invoice: {
    ISSUED: 'orange',
    UNPAID: 'orange',
    PENDING: 'orange',
    PAID: 'green',
    FAILED: 'rose',
    OVERDUE: 'rose',
    VOID: 'neutral',
    CANCELLED: 'neutral',
  },
  payment: {
    UNPAID: 'neutral',
    PENDING: 'orange',
    PAID: 'green',
    FAILED: 'rose',
    CANCELLED: 'neutral',
    OVERDUE: 'rose',
  },
  ticket: {
    ACTIVE: 'green',
    USED: 'purple',
    CANCELLED: 'neutral',
  },
  user: {
    DRAFT: 'neutral',
    PENDING: 'orange',
    PENDING_REVIEW: 'orange',
    PENDING_APPROVAL: 'orange',
    APPROVED: 'green',
    REJECTED: 'rose',
    INACTIVE: 'neutral',
  },
};

export default function StatusBadge({
  status,
  context = 'event',
  label,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  status: string;
  context?: StatusContext;
  label?: string;
}) {
  const normalizedStatus = status.trim().toUpperCase().replaceAll(' ', '_');
  const tone = statuses[context][normalizedStatus] ?? 'neutral';
  const defaultLabel = status
    .trim()
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, character => character.toUpperCase());

  return (
    <span
      {...props}
      className={cn(
        'inline-flex min-h-6 w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-4',
        toneClasses[tone],
        className,
      )}
    >
      {label ?? defaultLabel}
    </span>
  );
}
