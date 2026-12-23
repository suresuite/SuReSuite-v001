import { useAuth } from '@/hooks/useAuth';
import { Link } from 'react-router-dom';
import { EXPIRY_WARNING_DAYS, describeExpiry, passwordStatus, shouldWarn } from '@/lib/auth/passwordPolicy';

/**
 * Warns when the password expires within `EXPIRY_WARNING_DAYS` calendar days. Once a
 * change is REQUIRED it stays silent: `RoleGuard` has already sent the user to
 * /profile, and that page says so itself (PLAN.md §4 D206).
 */
const PasswordExpiryBanner = () => {
  const { user } = useAuth();
  const status = passwordStatus(user);
  if (!shouldWarn(status)) return null;

  // Lean on purpose: one line under the page header, in the "waits for you" amber, with a small pulsing light.
  return (
    <div role="status" data-testid="password-expiry"
      className="flex min-h-8 items-center gap-2 border-b border-[#9a6206]/25 bg-[#9a6206]/10 px-[clamp(0.75rem,4vw,1.125rem)] py-1 text-[12px] leading-tight text-[#7a4d05] md:px-6">
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
        <span className="absolute inline-flex h-full w-full rounded-full bg-[#d98a0b] opacity-70 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d98a0b]" />
      </span>
      <span className="min-w-0 flex-1 truncate" title={`Shown from ${EXPIRY_WARNING_DAYS} days before expiry`}>{describeExpiry(status)}</span>
      <Link to="/profile?tab=password" className="flex min-h-11 shrink-0 items-center font-semibold underline underline-offset-2 hover:no-underline md:min-h-0">
        Change password
      </Link>
    </div>
  );
};

export default PasswordExpiryBanner;
