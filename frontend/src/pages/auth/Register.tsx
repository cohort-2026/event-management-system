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
  { value: 'ORGANIZER', label: 'Organizer', desc: 'Host events. An admin approves your organisation profile first.' },
  { value: 'VENDOR',    label: 'Vendor',    desc: 'Apply for stands. Submit your business profile for approval.' },
];

const ROLE_IMAGES: Record<RegistrationRole, string> = {
  ATTENDEE: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=85',
  ORGANIZER: 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1400&q=85',
  VENDOR: 'https://media.timeout.com/images/106287344/image.jpg',
};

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
  const selectedRole = ROLES.find(role => role.value === form.role);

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

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-screen items-center justify-center bg-neutral-50 p-5">
      <div className="grid w-full max-w-[1000px] gap-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_12px_40px_rgba(12,10,9,0.12)] max-lg:mx-auto lg:h-[calc(100vh-2.5rem)] lg:grid-cols-[minmax(280px,0.72fr)_minmax(360px,1.28fr)]">
      <aside className="relative isolate flex flex-col overflow-hidden rounded-2xl bg-black p-5 text-white sm:p-8 lg:min-h-0 lg:px-10 lg:py-8">
        <Link to="/" className="flex items-center gap-3 !text-white" aria-label="EventMS home">
          <img src="/iii.png" alt="" className="size-12 rounded-xl border border-white/20 bg-white object-contain shadow-md" />
          <span className="text-base font-extrabold tracking-tight">EventMS</span>
        </Link>
        {selectedRole ? (
          <div className="mt-10 max-w-md lg:mt-auto lg:mb-auto">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-neutral-400">Selected role</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{selectedRole.label}</h1>
            <p className="mt-5 max-w-sm text-sm leading-7 text-neutral-300 sm:text-base">{selectedRole.desc}</p>
            <div className="mt-5 overflow-hidden rounded-xl border border-white/15 bg-neutral-900 shadow-lg">
              <img
                src={ROLE_IMAGES[selectedRole.value]}
                alt={`${selectedRole.label} event experience`}
                className="h-[180px] w-full object-cover sm:h-[210px]"
              />
            </div>
          </div>
        ) : (
          <div className="mt-10 max-w-md lg:mt-auto lg:mb-auto">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-neutral-400">Choose your role</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">How will you use EventMS?</h1>
            <p className="mt-5 max-w-sm text-sm leading-7 text-neutral-300 sm:text-base">Select attendee, organizer or vendor on the registration card to see what this account can do.</p>
          </div>
        )}
        <p className="mt-8 text-xs leading-relaxed text-neutral-500 lg:mt-auto lg:pt-8">Your role determines which event tools are available after your email is verified.</p>
      </aside>

      <section className="flex items-center justify-center px-5 py-8 sm:px-8 lg:min-h-0 lg:px-10 lg:py-4">
        <div className="w-full max-w-[340px] rounded-2xl bg-white px-4 py-3 sm:px-5 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:p-4">
          <div className="flex items-center justify-center gap-2.5 text-center">
            <img
              src="/iii.png"
              alt="EventMS"
              className="size-9 rounded-xl border border-neutral-200 object-contain shadow-sm"
            />
            <span className="text-lg font-extrabold tracking-tight text-neutral-950">EventMS</span>
          </div>
          <h2 className="mt-2 text-center text-lg font-extrabold tracking-tight text-neutral-950">Create your account</h2>
          <p className="mt-0.5 text-center text-[11px] text-neutral-600">Choose how you&apos;ll use EventMS.</p>
          <p className="mt-1.5 text-center text-[11px] text-neutral-600">Already registered? <Link to="/login" className="font-semibold !text-rose-600 hover:underline">Sign in</Link></p>

          {serverError && <div role="alert" className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">{serverError}</div>}

          <div className="mt-1.5 space-y-1">
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-neutral-900">I am registering as</legend>
              <div className="grid grid-cols-3 gap-2">
                {ROLES.map(role => (
                  <button
                    key={role.value}
                    type="button"
                    aria-pressed={form.role === role.value}
                    onClick={() => {
                      setForm(current => ({ ...current, role: role.value }));
                      setErrors(current => ({ ...current, role: undefined }));
                      setServerError('');
                    }}
                    className={`h-9 rounded-lg border px-2 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 ${
                      form.role === role.value
                        ? 'border-neutral-950 bg-neutral-950 text-white shadow-sm ring-2 ring-neutral-300'
                        : 'border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800'
                    }`}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
              {errors.role && <p id="registration-role-error" role="alert" className="mt-2 text-xs font-bold text-rose-700">{errors.role}</p>}
            </fieldset>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input label="First name" className="h-10 py-2" autoComplete="given-name" maxLength={80} required value={form.firstname} onChange={set('firstname')} error={errors.firstname} placeholder="e.g. Solomon" />
              <Input label="Last name" className="h-10 py-2" autoComplete="family-name" maxLength={80} required value={form.lastname} onChange={set('lastname')} error={errors.lastname} placeholder="e.g. Khoza" />
            </div>
            <Input label="Email" className="h-10 py-2" type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" />
            <Input label="Password" className="h-10 py-2" type="password" autoComplete="new-password" showPasswordToggle required maxLength={128} value={form.password} onChange={handlePasswordChange} error={errors.password} placeholder="Create a password" />
            <div className="-mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]" aria-live="polite">
              {PASSWORD_RULES.map(rule => {
                const passed = rule.test(form.password);
                return <span key={rule.label} className={passed ? 'font-medium text-emerald-700' : 'text-neutral-500'}>{passed ? '✓' : '○'} {rule.label}</span>;
              })}
            </div>
            <Input label="Confirm password" className="h-10 py-2" type="password" autoComplete="new-password" showPasswordToggle required value={form.confirmPassword} onChange={handleConfirmPasswordChange} error={errors.confirmPassword} helperText={form.confirmPassword && form.password === form.confirmPassword ? 'Passwords match' : undefined} />
          </div>

          <div className="sticky bottom-0 mt-1 bg-white pt-1">
            <p className="mb-0.5 text-[10px] text-neutral-500">A verification code will be sent to your email.</p>
            <Button type="submit" variant="brand" loading={loading} className="h-9 w-full !border-0 !bg-gradient-to-r !from-rose-600 !to-orange-500 !text-white shadow-sm hover:!from-rose-700 hover:!to-orange-600" size="lg">
              {selectedRole ? `Create ${selectedRole.label} account` : 'Create account'}
            </Button>
          </div>
        </div>
      </section>
      </div>
    </form>
  );
}