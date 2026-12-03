import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import AuthCard from '@/components/auth/AuthCard';
import Button from '@/components/legacy/Button';
import Input from '@/components/legacy/Input';
import { setupOrganizerPassword } from '@/services/organizerService';
import { ShieldCheck } from 'lucide-react';
import { isStrongPassword, isValidEmailAddress, PASSWORD_RULES } from '@/utils/formValidation';

export default function SetupPassword() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const email = searchParams.get('email') ?? '';
  const token = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!isValidEmailAddress(email) || !/^[a-f0-9]{64}$/i.test(token)) {
      setError('This password setup link is incomplete. Ask your administrator for a new invitation.');
      return;
    }
    const errors: typeof fieldErrors = {};
    if (!isStrongPassword(password)) errors.password = 'Choose a password that meets all the listed requirements.';
    if (!confirmPassword) errors.confirmPassword = 'Confirm your password.';
    else if (password !== confirmPassword) errors.confirmPassword = 'The passwords do not match.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const response = await setupOrganizerPassword({ email, token, password });
      navigate('/login', { replace: true, state: { passwordResetSuccess: true, passwordSetupMessage: response.data.message } });
    } catch (err) {
      setError(axios.isAxiosError(err)
        ? (err.response?.data?.message ?? 'Your password could not be set. Please try again.')
        : 'Your password could not be set. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard title="Set up your organiser account" description={email ? `Create a permanent password for ${email}.` : 'Use the setup link from your invitation email.'} icon={ShieldCheck}>
      <div className="mb-4 flex justify-center">
        <span className="rounded-full border border-rose-100 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">Organizer invitation</span>
      </div>
      {error && <p role="alert" className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{error}</p>}
      <form className="space-y-4" onSubmit={handleSubmit}>
        <Input label="Email" type="email" value={email} disabled />
        <Input label="Password" type="password" autoComplete="new-password" showPasswordToggle value={password} onChange={event => { setPassword(event.target.value); setFieldErrors(current => ({ ...current, password: undefined, confirmPassword: confirmPassword && confirmPassword !== event.target.value ? 'The passwords do not match.' : undefined })); }} error={fieldErrors.password} required minLength={8} maxLength={128} aria-describedby="setup-password-rules" />
        <Input label="Confirm password" type="password" autoComplete="new-password" showPasswordToggle value={confirmPassword} onChange={event => { setConfirmPassword(event.target.value); setFieldErrors(current => ({ ...current, confirmPassword: event.target.value && event.target.value !== password ? 'The passwords do not match.' : undefined })); }} error={fieldErrors.confirmPassword} required minLength={8} maxLength={128} />
        <ul id="setup-password-rules" className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-neutral-600">
          {PASSWORD_RULES.map(rule => <li key={rule.label}>{rule.label}</li>)}
        </ul>
        <Button type="submit" loading={saving} className="h-10 w-full !bg-gradient-to-r !from-rose-600 !to-orange-500 !text-white hover:!brightness-105">Activate account</Button>
      </form>
      <p className="mt-4 text-center text-[11px] text-neutral-500">This invitation link expires in 48 hours.</p>
    </AuthCard>
  );
}
