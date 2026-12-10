import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '@/services/authService';
import Input from '@/components/legacy/Input';
import Button from '@/components/legacy/Button';
import type { RegistrationRole } from '@/types/user';
import axios from 'axios';
import { isStrongPassword, isValidEmailAddress, PASSWORD_RULES } from '@/utils/formValidation';

interface FieldErrors {
  firstname?: string;
  lastname?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  role?: string;
}

const ROLES: { value: RegistrationRole; label: string; desc: string }[] = [
  { value: 'ATTENDEE',  label: 'Attendee',  desc: 'Book events and get QR tickets. Ready after you verify your email.' },
  { value: 'ORGANIZER', label: 'Organiser', desc: 'Host events. An admin approves your organisation profile first.' },
  { value: 'VENDOR',    label: 'Vendor',    desc: 'Apply for stands. Submit your business profile for approval.' },
];

const roleBenefits: Record<RegistrationRole, string[]> = {
  ATTENDEE: ['Browse and book events', 'Get tickets by email with a QR code', 'Track your bookings'],
  ORGANIZER: ['Create and manage events', 'Review registrations', 'Access event reports'],
  VENDOR: ['Discover vendor opportunities', 'Apply for event stands', 'Manage your applications'],
};

const lightInputClassName = '!border-neutral-300 !bg-white !py-2 !text-neutral-950 placeholder:!text-neutral-400 focus:!border-orange-500 focus:!ring-orange-500';
const lightLabelClassName = '!text-xs !leading-4 !text-neutral-700';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: '' as RegistrationRole | '',
  });
  const [errors, setErrors]           = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading]         = useState(false);

  const set = (field: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm(current => ({ ...current, [field]: event.target.value }));
      setErrors(current => ({ ...current, [field]: undefined }));
      setServerError('');
    };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const password = e.target.value;
    const passwordIsValid = isStrongPassword(password);
    setForm(f => ({ ...f, password }));
    setErrors(current => ({
      ...current,
      password: password && !passwordIsValid ? 'Password does not meet all requirements' : undefined,
      confirmPassword: form.confirmPassword && password !== form.confirmPassword ? 'Passwords do not match' : undefined,
    }));
  };

  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const confirmPassword = e.target.value;
    setForm(f => ({ ...f, confirmPassword }));
    setErrors(current => ({
      ...current,
      confirmPassword: confirmPassword && confirmPassword !== form.password ? 'Passwords do not match' : undefined,
    }));
  };

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!form.firstname.trim()) next.firstname = 'First name is required';
    else if (form.firstname.trim().length > 80) next.firstname = 'Use 80 characters or fewer';
    if (!form.lastname.trim()) next.lastname = 'Last name is required';
    else if (form.lastname.trim().length > 80) next.lastname = 'Use 80 characters or fewer';
    if (!form.email.trim()) next.email = 'Email is required';
    else if (!isValidEmailAddress(form.email)) {
      next.email = 'Enter a valid email address (254 characters or fewer)';
    }
    if (!form.password) next.password = 'Password is required';
    else if (!isStrongPassword(form.password)) next.password = 'Password does not meet all requirements';
    if (!form.confirmPassword) next.confirmPassword = 'Please confirm your password';
    else if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    if (!form.role)              next.role      = 'Please select a role';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    const role = form.role;
    if (!role) return;
    setLoading(true);
    try {
      await register({
        firstname: form.firstname,
        lastname: form.lastname,
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role,
      });
      navigate('/verify-email', { replace: true, state: { email: form.email.trim().toLowerCase() } });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const msg = err.response?.data?.message;
        setServerError(err.response?.status === 409 ? 'An account with this email already exists.' : (msg ?? 'Something went wrong.'));
      } else {
        setServerError('Your account could not be created. Please try again.');
      }
    } finally { setLoading(false); }
  };

  const selectedRole = ROLES.find(role => role.value === form.role);
  const sidebarBenefits = form.role
    ? roleBenefits[form.role]
    : ['Browse and book events', 'Host and manage events', 'Apply for vendor stands'];

  return (
    <form onSubmit={handleSubmit} noValidate className="fixed inset-0 z-40 min-h-screen overflow-y-auto overscroll-contain bg-white text-neutral-950 md:grid md:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="relative isolate flex flex-col overflow-hidden bg-gradient-to-br from-orange-700 via-orange-600 to-purple-800 px-5 py-6 text-white sm:px-8 md:sticky md:top-0 md:h-screen md:px-8 md:py-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-24 -z-10 size-80 rounded-full opacity-35 [background-image:repeating-radial-gradient(circle_at_center,transparent_0_8px,rgba(255,255,255,.32)_9px_11px,transparent_12px_21px)]" />
        <Link to="/" className="flex items-center gap-2 !text-white" aria-label="EventMS home">
          <img src="/eventms-logo.png" alt="" className="size-10 rounded-lg object-contain" />
          <span className="text-sm font-extrabold tracking-tight">EventMS</span>
        </Link>

        <div className="mt-8 md:my-auto">
          <h1 className="text-2xl font-black tracking-tight">{selectedRole?.label ?? 'Choose your role'}</h1>
          <p className="mt-2 max-w-xs text-sm font-medium leading-relaxed">
            {selectedRole?.desc ?? 'Choose a role to see how EventMS helps you take part in great events.'}
          </p>
          <ul className="mt-6 divide-y divide-white/25 border-y border-white/25">
            {sidebarBenefits.map(benefit => (
              <li key={benefit} className="flex items-start gap-3 py-3 text-sm font-semibold">
                <span aria-hidden="true" className="mt-0.5 font-black text-white">+</span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-white/75 md:mt-0 md:pt-6">
          Your role determines which event tools are available after your email is verified.
        </p>
      </aside>

      <section className="flex min-h-screen items-center justify-center bg-white px-4 py-3 sm:px-6 sm:py-4 md:px-8 md:py-2">
        <div className="w-full max-w-[400px] rounded-2xl border border-neutral-200 bg-white p-3 text-neutral-950 shadow-lg sm:p-4">
          <header className="mb-2">
            <Link to="/" className="mb-2 flex flex-col items-center justify-center gap-1" aria-label="EventMS home">
              <img src="/eventms-logo.png" alt="" className="size-12 rounded-lg bg-white object-contain sm:size-14" />
              <span className="text-base font-extrabold tracking-tight text-neutral-950">EventMS</span>
            </Link>
            <h2 className="text-xl font-extrabold tracking-tight text-neutral-950">Create your account</h2>
            <p className="mt-1 text-xs text-neutral-600">Choose how you&apos;ll use the platform.</p>
          </header>

          <fieldset className="mb-2">
            <legend className="sr-only">Choose an account type</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {ROLES.map(role => (
                <label key={role.value} className={`flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-1.5 text-center text-[11px] font-bold transition-colors hover:border-transparent hover:bg-gradient-to-br hover:from-orange-700 hover:via-orange-600 hover:to-purple-800 hover:text-white sm:text-xs ${form.role === role.value ? 'border-orange-500 bg-orange-500 text-neutral-950' : 'border-neutral-300 bg-white text-neutral-700'}`}>
                  <input type="radio" name="role" value={role.value} checked={form.role === role.value} required={role.value === ROLES[0].value} aria-describedby={errors.role ? 'registration-role-error' : undefined} onChange={() => {
                    setForm(current => ({ ...current, role: role.value }));
                    setErrors(current => ({ ...current, role: undefined }));
                    setServerError('');
                  }} className="peer sr-only" />
                  <span className="peer-focus-visible:rounded peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-orange-300">{role.label}</span>
                </label>
              ))}
            </div>
            {errors.role && <p id="registration-role-error" role="alert" className="mt-2 text-xs font-semibold text-orange-700">{errors.role}</p>}
          </fieldset>

          {serverError && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">{serverError}</div>}

          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input label="First name" labelClassName={lightLabelClassName} className={lightInputClassName} autoComplete="given-name" maxLength={80} required value={form.firstname} onChange={set('firstname')} error={errors.firstname} placeholder="e.g. Solomon" />
              <Input label="Last name" labelClassName={lightLabelClassName} className={lightInputClassName} autoComplete="family-name" maxLength={80} required value={form.lastname} onChange={set('lastname')} error={errors.lastname} placeholder="e.g. Khoza" />
            </div>
            <Input label="Email" labelClassName={lightLabelClassName} className={lightInputClassName} type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input label="Password" labelClassName={lightLabelClassName} className={lightInputClassName} type="password" autoComplete="new-password" showPasswordToggle required maxLength={128} value={form.password} onChange={handlePasswordChange} error={errors.password} placeholder="*********" />
              <Input label="Confirm password" labelClassName={lightLabelClassName} className={lightInputClassName} type="password" autoComplete="new-password" showPasswordToggle required value={form.confirmPassword} onChange={handleConfirmPasswordChange} error={errors.confirmPassword} helperText={form.confirmPassword && form.password === form.confirmPassword ? 'Passwords match' : undefined} placeholder="*********" />
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]" aria-live="polite">
              {PASSWORD_RULES.map(rule => {
                const passed = rule.test(form.password);
                return <span key={rule.label} className={passed ? 'font-medium text-orange-700' : 'text-neutral-500'}>{passed ? '✓' : '○'} {rule.label}</span>;
              })}
            </div>
          </div>

          <p className="mt-3 text-xs text-neutral-600">A verification code will be sent to your email.</p>
          <Button type="submit" variant="brand" loading={loading} className="mt-2 h-10 w-full !bg-gradient-to-r !from-[#ed1744] !to-[#ff6a00] !text-white shadow-none hover:!brightness-105" size="lg">
            Create {form.role ? `${selectedRole?.label.toLowerCase()} account` : 'account'}
          </Button>
          <p className="mt-3 text-center text-sm text-neutral-600">Already have an account? <Link to="/login" className="font-semibold !text-orange-700 hover:underline">Sign in</Link></p>
        </div>
      </section>
    </form>
  );
}
