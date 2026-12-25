// The sign-in form's two checks, in plain code. /auth is in the initial graph
// (scripts/audit-bundle-size.mjs), and a schema library plus a form library
// cost it about 24 kB gzip for two fields. `signInFields.test.ts` holds these
// answers equal to zod's.

export interface SignInFields { email: string; password: string }
export type SignInErrors = Partial<Record<keyof SignInFields, string>>;

/** zod 4's own e-mail rule. */
const EMAIL = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

/** What to say under each field; no key where the field is fine. */
export function signInErrors({ email, password }: SignInFields): SignInErrors {
  return {
    ...(EMAIL.test(email) ? {} : { email: 'Please enter a valid email address' }),
    ...(password ? {} : { password: 'Password is required' }),
  };
}
