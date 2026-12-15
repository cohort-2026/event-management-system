import { useEffect, useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import axios from "axios";
import Button from "@/components/legacy/Button";
import Input from "@/components/legacy/Input";
import { resetPassword, requestPasswordReset } from "@/services/authService";
import { LockKeyhole } from "lucide-react";
import { isStrongPassword, isValidEmailAddress, PASSWORD_RULES } from "@/utils/formValidation";

interface FieldErrors {
  code?: string;
  password?: string;
  confirmPassword?: string;
}

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const email = searchParams.get("email") ?? "";
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const handlePasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextPassword = event.target.value;
    const passwordIsValid = isStrongPassword(nextPassword);
    setPassword(nextPassword);
    setFieldErrors((current) => ({
      ...current,
      password: nextPassword && !passwordIsValid
        ? "Password does not meet all requirements"
        : undefined,
      confirmPassword: confirmPassword && nextPassword !== confirmPassword
        ? "Passwords do not match"
        : undefined,
    }));
  };

  const handleConfirmPasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextConfirmPassword = event.target.value;
    setConfirmPassword(nextConfirmPassword);
    setFieldErrors((current) => ({
      ...current,
      confirmPassword: nextConfirmPassword && nextConfirmPassword !== password
        ? "Passwords do not match"
        : undefined,
    }));
  };

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!/^\d{6}$/.test(code)) {
      next.code = "Enter the six-digit code sent to your email.";
    }
    if (!password) {
      next.password = "Password is required";
    } else if (!isStrongPassword(password)) {
      next.password = "Password does not meet all requirements";
    }
    if (!confirmPassword) {
      next.confirmPassword = "Please confirm your password";
    } else if (password !== confirmPassword) {
      next.confirmPassword = "Passwords do not match";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || resending) return;

    setServerError("");
    setNotice("");

    if (!isValidEmailAddress(email)) {
      setServerError("Your email address is missing. Please try again.");
      return;
    }

    setResending(true);

    try {
      const response = await requestPasswordReset(email);
      setResendCooldown(response.data.retryAfter ?? 60);
      setNotice(response.data.message || "A new password reset code has been sent.");
      setCode("");
      setFieldErrors((current) => ({ ...current, code: undefined }));
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const retryAfter = err.response?.data?.retryAfter;
        if (typeof retryAfter === "number") setResendCooldown(retryAfter);
        setServerError(
          err.response?.data?.message ??
            "Failed to resend OTP. Please try again.",
        );
      } else {
        setServerError("Failed to resend OTP. Please try again.");
      }
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setServerError("");
    setNotice("");

    if (!isValidEmailAddress(email)) {
      setServerError("The reset link does not contain a valid email address. Request a new reset code.");
      return;
    }
    if (!validate()) return;

    setLoading(true);
    try {
      await resetPassword({ email, code, password });
      navigate("/login", {
        replace: true,
        state: { passwordResetSuccess: true },
      });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setServerError(
          err.response?.data?.message ??
            "Your password could not be reset. Please try again.",
        );
      } else {
        setServerError("Your password could not be reset. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4 py-8">
      <div className="w-full">
        <div className="mx-auto w-full max-w-[380px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-md sm:p-7">
          <Link to="/" className="mb-5 flex justify-center" aria-label="EventMS home">
            <span className="flex size-10 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-sm">
              <LockKeyhole aria-hidden="true" className="size-5" />
            </span>
          </Link>

          <h1 className="text-center text-xl font-extrabold tracking-tight text-neutral-950">
            Reset your password
          </h1>
          <p className="mt-2 mb-5 text-center text-sm text-neutral-600">
            Enter the six-digit code sent to{" "}
            <span className="font-semibold text-neutral-900">
              {email || "your email"}
            </span>
            , then choose a new password.
          </p>

          {notice && (
            <div
              role="status"
              className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
            >
              {notice}
            </div>
          )}
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              label="Enter OTP code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => {
                const nextCode = event.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(nextCode);
                setFieldErrors((current) => ({
                  ...current,
                  code: nextCode && !/^\d{6}$/.test(nextCode)
                    ? "Enter the six-digit code sent to your email."
                    : undefined,
                }));
              }}
              error={fieldErrors.code}
              placeholder="000000"
              className="text-center font-mono tracking-[0.3em]"
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              maxLength={128}
              showPasswordToggle
              value={password}
              onChange={handlePasswordChange}
              error={fieldErrors.password}
            />
            <div className="-mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs" aria-live="polite">
              {PASSWORD_RULES.map((rule) => {
                const passed = rule.test(password);
                return (
                  <span key={rule.label} className={passed ? "text-emerald-600" : "text-neutral-400"}>
                    <span className="mr-1 font-semibold">{passed ? "✓" : "○"}</span>{rule.label}
                  </span>
                );
              })}
            </div>
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              maxLength={128}
              showPasswordToggle
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              error={fieldErrors.confirmPassword}
              helperText={confirmPassword && password === confirmPassword ? "Passwords match" : undefined}
            />
            <Button
              type="submit"
              loading={loading}
              className="h-10 w-full !bg-neutral-950 !text-white hover:!bg-neutral-800"
              size="lg"
            >
              Save new password
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2 text-center text-sm">
            <span className="text-neutral-600">Didn't receive the code?</span>
            <button
              type="button"
              onClick={handleResendCode}
              disabled={resendCooldown > 0 || resending || loading || !email}
              className="font-semibold !text-rose-600 hover:underline disabled:cursor-not-allowed disabled:!text-neutral-400"
            >
              {resending
                ? "Sending..."
                : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend code"}
            </button>
            <div className="flex basis-full items-center justify-center gap-1.5 pt-2">
              <span className="text-neutral-600">Already have your password?</span>
              <Link
                to="/login"
                className="font-semibold !text-rose-600 hover:underline"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
