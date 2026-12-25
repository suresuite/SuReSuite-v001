import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { signInErrors } from '../signInFields';

/** The schema the form had before. */
const schema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
const byZod = (v: { email: string; password: string }) => {
  const r = schema.safeParse(v);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

const EMAILS = [
  '', ' ', 'a', 'a@b', 'a@b.c', 'a@b.co', 'A.B+tag@Example.CO.UK', 'a..b@example.com', '.a@example.com', 'a.@example.com',
  "o'neil@example.com", 'a@-example.com', 'a@ex-ample.com', 'a@example.c0m', ' a@example.com', 'a@example.com ', 'a b@example.com',
  'a@@example.com', 'a@example..com', 'a_b-c@sub.example.org', 'a@example.com\n', '\u00fc@example.com', 'a@m\u00fcller.de', 'a@1.2.3.4',
];

describe('the sign-in form', () => {
  it.each(EMAILS)('says about %j what zod says', (email) => {
    for (const password of ['', ' ', 'secret']) expect(signInErrors({ email, password })).toEqual(byZod({ email, password }));
  });
  it('accepts a normal sign-in', () => {
    expect(signInErrors({ email: 'user@example.com', password: 'x' })).toEqual({});
  });
});
