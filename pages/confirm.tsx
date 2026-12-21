import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { isAuthApiError } from '@supabase/supabase-js';
import LogoWithText from 'components/LogoWithText';
import LandingLayout from 'components/landing/LandingLayout';
import supabase from 'lib/supabase';
import {
  clearPendingConfirmationEmail,
  getPendingConfirmationEmail,
} from 'utils/pendingConfirmation';

// Signup confirmation emails contain a code instead of a link. Email security
// scanners open every link in an email, which would confirm bot signups and use
// up the one-time token before the person gets to it, but they can't type a
// code into this form.
export default function Confirm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    setEmail((current) => current || getPendingConfirmationEmail() || '');
  }, []);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setIsLoading(true);

      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'email',
      });

      if (!error) {
        clearPendingConfirmationEmail();
        await router.replace('/app');
        return;
      }

      if (isAuthApiError(error) && error.code === 'otp_expired') {
        toast.error(
          'That code is incorrect or has expired. Check the code or send a new one.'
        );
      } else {
        toast.error(error.message);
      }
      setIsLoading(false);
    },
    [email, code, router]
  );

  const onResend = useCallback(async () => {
    if (!email.trim()) {
      toast.error('Enter your email address first.');
      return;
    }

    setIsResending(true);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success('We sent you a new code.');
    }
    setIsResending(false);
  }, [email]);

  return (
    <LandingLayout showNavbar={false} showFooter={false}>
      <Head>
        <title>Confirm your email | Notabase</title>
      </Head>
      <div className="min-h-screen bg-gray-50">
        <div className="container p-8 md:p-24">
          <div className="mb-6 flex items-center justify-center">
            <LogoWithText />
          </div>
          <div className="card mx-auto md:p-12">
            <p className="-mt-2 pb-4 text-center text-xl">Confirm your email</p>
            <p className="pb-6 text-sm text-gray-600">
              We sent a confirmation code to your email. Enter it below to
              finish signing up.
            </p>
            <form onSubmit={onSubmit}>
              <div>
                <label htmlFor="email" className="block text-gray-700">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  id="email"
                  autoComplete="email"
                  className="input mt-2 w-full py-2"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              <div className="mt-4">
                <label htmlFor="code" className="block text-gray-700">
                  Confirmation code
                </label>
                <input
                  type="text"
                  name="code"
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,10}"
                  maxLength={10}
                  className="input mt-2 w-full py-2 tracking-widest"
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, ''))
                  }
                  required
                />
              </div>
              <button
                type="submit"
                className={`btn mt-6 w-full ${
                  isLoading && 'cursor-wait opacity-50'
                }`}
                disabled={isLoading}
              >
                Confirm email
              </button>
            </form>
            <p className="mt-4 text-center text-sm text-gray-600">
              Didn&apos;t get a code?{' '}
              <button
                type="button"
                className="link"
                onClick={onResend}
                disabled={isResending}
              >
                Send a new code
              </button>
            </p>
          </div>
          <p className="mt-4 text-center text-sm text-gray-700">
            Already confirmed?{' '}
            <Link
              href="/login"
              className="text-primary-600 hover:text-primary-700"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </LandingLayout>
  );
}
