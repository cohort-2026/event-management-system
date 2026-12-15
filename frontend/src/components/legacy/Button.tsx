import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline' | 'brand';
type Size    = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const base = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-rose-600 disabled:cursor-not-allowed disabled:opacity-50';

const variants: Record<Variant, string> = {
  primary:   'bg-[#0c0a09] text-white shadow-xs hover:bg-neutral-800',
  secondary: 'border border-neutral-200 bg-neutral-100 text-neutral-800 hover:bg-neutral-200',
  danger:    'bg-rose-600 text-white shadow-xs hover:bg-rose-700',
  ghost:     'text-neutral-700 hover:bg-neutral-100',
  outline:   'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100',
  brand:     'bg-linear-to-r from-rose-600 to-orange-500 text-white shadow-xs hover:brightness-95',
};

const sizes: Record<Size, string> = {
  sm: 'min-h-9 px-3 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'min-h-11 px-6 text-sm',
};

export default function Button({
  variant = 'primary', size = 'md', loading = false,
  disabled, children, className = '', ...props
}: ButtonProps) {
  return (
    <button
      data-dashboard-button={variant}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      )}
      {children}
    </button>
  );
}
