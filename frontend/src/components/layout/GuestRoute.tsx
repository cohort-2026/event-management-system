import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';
import Spinner from '@/components/legacy/Spinner';
import type { UserRole } from '@/types/user';
import SessionError from '@/components/layout/SessionError';

const dashboardPath: Record<UserRole, string> = {
  ORGANIZER: '/organizer',
  VENDOR: '/vendor',
  ADMIN: '/admin',
  ATTENDEE: '/attendee',
};

export default function GuestRoute() {
  const { user, loading, sessionError } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (sessionError) return <SessionError />;

  // Already logged in → send to their dashboard
  if (user) return <Navigate to={user.mustChangePassword ? '/change-password' : dashboardPath[user.role]} replace />;

  return <Outlet />;
}
