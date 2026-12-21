import { FormEvent, useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import {
  isAuthApiError,
  isAuthSessionMissingError,
} from '@supabase/supabase-js';
import LogoWithText from 'components/LogoWithText';
import LandingLayout from 'components/landing/LandingLayout';
import supabase from 'lib/supabase';

// Reset emails link here with ?token_hash=...&type=recovery. The token is only
// verified when the new password is submitted: email security scanners open
// links (and run scripts and click buttons) before people do, and verifying on
// page load would let them use up the one-time token.
export default function ResettingPassword() {
  const router = useRouter();
  const tokenHash =
    typeof router.query.token_hash === 'string'
      ? router.query.token_hash
      : null;

  const [newPassword, setNewPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTokenVerified, setIsTokenVerified] = useState(false);
  const [isLinkInvalid, setIsLinkInvalid] = useState(false);
  const [showConfirmationMessage, setShowConfirmationMessage] = useState(false);

  // Links from older emails verify before redirecting here, and report a used
  // or expired token as error_code=otp_expired in the URL
  useEffect(() => {
    const url = `${window.location.search}${window.location.hash}`;
    if (url.includes('error_code=')) {
      setIsLinkInvalid(true);
    }
  }, []);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setIsLoading(true);

      if (tokenHash && !isTokenVerified) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'recovery',
        });
        if (error) {
          if (isAuthApiError(error) && error.code === 'otp_expired') {
            setIsLinkInvalid(true);
          } else {
            toast.error(error.message);
          }
          setIsLoading(false);
          return;
        }
        // The token is used up now, so a retry (e.g. after a weak password
        // error) only needs to update the password
        setIsTokenVerified(true);
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (isAuthSessionMissingError(error)) {
        setIsLinkInvalid(true);
      } else if (error) {
        toast.error(error.message);
      } else {
        setShowConfirmationMessage(true);
      }

      setIsLoading(false);
    },
    [newPassword, tokenHash, isTokenVerified]
  );

  return (
    <LandingLayout showNavbar={false} showFooter={false}>
      <Head>
        <title>Reset your password | Notabase</title>
      </Head>
      <div className="min-h-screen bg-gray-50">
        <div className="container p-8 md:p-24">
          <div className="mb-6 flex items-center justify-center">
            <LogoWithText />
          </div>
          <div className="card mx-auto md:p-12">
            <p className="-mt-2 pb-6 text-center text-xl">
              Reset your password
            </p>
            {isLinkInvalid ? (
              <div className="text-center">
                <p className="pb-6 text-gray-700">
                  This reset link has expired or has already been used.
                </p>
                <Link href="/reset" className="btn inline-block">
                  Send a new link
                </Link>
              </div>
            ) : (
              <form onSubmit={onSubmit}>
                <div>
                  <label htmlFor="password" className="block text-gray-700">
                    New password
                  </label>
                  <input
                    type="password"
                    name="password"
                    id="password"
                    autoComplete="new-password"
                    className="input mt-2 w-full py-2"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                  />
                </div>
                <button
                  className={`btn mt-6 w-full ${
                    isLoading && 'cursor-wait opacity-50'
                  }`}
                  disabled={isLoading}
                >
                  Set new password
                </button>
                {showConfirmationMessage ? (
                  <div className="mt-4 text-primary-500">
                    Your new password has been successfully set! You can now log
                    into your account.
                  </div>
                ) : null}
              </form>
            )}
          </div>
          <p className="mt-4 text-center text-sm text-gray-700">
            <Link
              href="/login"
              className="text-primary-600 hover:text-primary-700"
            >
              Return to sign in
            </Link>
          </p>
        </div>
      </div>
    </LandingLayout>
  );
}
