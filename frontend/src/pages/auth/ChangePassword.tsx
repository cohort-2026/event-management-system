import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AuthCard from '@/components/auth/AuthCard';
import Input from '@/components/legacy/Input';
import Button from '@/components/legacy/Button';
import { useAuth } from '@/context/useAuth';
import { changePassword } from '@/services/authService';
import { LockKeyhole } from 'lucide-react';
import { isStrongPassword, PASSWORD_RULES } from '@/utils/formValidation';
import { getReturnPath } from '@/lib/returnPath';

const PERMANENT_PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { label: 'One uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { label: 'One number', test: (value: string) => /\d/.test(value) },
  { label: 'One special character', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
];

export default function ChangePassword() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ currentPassword?: string; newPassword?: string; confirmation?: string }>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const errors: typeof fieldErrors = {};
    if (!currentPassword) errors.currentPassword = 'Enter your current password.';
    if (newPassword.length < 8 || newPassword.length > 128) errors.newPassword = 'Your new password must be between 8 and 128 characters.';
    else if (user?.mustChangePassword && !isStrongPassword(newPassword)) {
      errors.newPassword = 'Your permanent password must meet all the listed requirements.';
    }
    if (!confirmation) errors.confirmation = 'Confirm your new password.';
    else if (newPassword !== confirmation) errors.confirmation = 'The new passwords do not match.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      const response = await changePassword({ currentPassword, newPassword });
      setUser(response.data.data);
      navigate(getReturnPath(location.state) ?? '/', { replace: true });
    } catch (err) {
      setError(axios.isAxiosError(err)
        ? (err.response?.data?.message ?? 'Your password could not be changed.')
        : 'Your password could not be changed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title={user?.mustChangePassword ? 'Choose a new password' : 'Update your password'} description={user?.mustChangePassword ? 'Replace your temporary password to continue.' : 'Change your password to keep your account secure.'} icon={LockKeyhole}>
      {user?.mustChangePassword && <div role="status" className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">You signed in with a temporary password. Choose your own to continue.</div>}
      {error && <p role="alert" className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{error}</p>}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Current password" type="password" autoComplete="current-password" showPasswordToggle value={currentPassword} onChange={event => { setCurrentPassword(event.target.value); setFieldErrors(current => ({ ...current, currentPassword: undefined })); }} error={fieldErrors.currentPassword} required />
        <Input label="New password" type="password" autoComplete="new-password" showPasswordToggle value={newPassword} onChange={event => { setNewPassword(event.target.value); setFieldErrors(current => ({ ...current, newPassword: undefined, confirmation: confirmation && confirmation !== event.target.value ? 'The new passwords do not match.' : undefined })); }} error={fieldErrors.newPassword} required minLength={8} maxLength={128} />
        {user?.mustChangePassword && <ul aria-live="polite" className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">{PASSWORD_RULES.map(rule => {
          const passed = rule.test(newPassword);
          return <li key={rule.label} className={passed ? 'font-medium text-emerald-700' : 'text-neutral-500'}>{passed ? '✓' : '○'} {rule.label}</li>;
        })}</ul>}
        <Input label="Confirm new password" type="password" autoComplete="new-password" showPasswordToggle value={confirmation} onChange={event => { setConfirmation(event.target.value); setFieldErrors(current => ({ ...current, confirmation: event.target.value && event.target.value !== newPassword ? 'The new passwords do not match.' : undefined })); }} error={fieldErrors.confirmation} required minLength={8} maxLength={128} />
        <Button type="submit" loading={loading} className="h-10 w-full !bg-neutral-950 !text-white hover:!bg-neutral-800">Update password</Button>
      </form>
    </AuthCard>
  );
}
