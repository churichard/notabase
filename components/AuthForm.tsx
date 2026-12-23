import type { FormEvent } from 'react';
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { useAuth } from 'utils/useAuth';
import { capturePostHogEvent } from 'utils/posthog';
import { setPendingConfirmationEmail } from 'utils/pendingConfirmation';

type Props = {
  signup?: boolean;
};

export default function AuthForm(props: Props) {
  const { signup = false } = props;
  const { signIn, signUp } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setIsLoading(true);

      let error;
      if (signup) {
        const result = await signUp(email, password);
        error = result.error;
      } else {
        // Load the app's code during the request, so it opens sooner
        router.prefetch('/app').catch(() => {});
        const result = await signIn(email, password);
        error = result.error;
      }

      if (error) {
        toast.error(error.message);
        if (error.code === 'email_not_confirmed') {
          setPendingConfirmationEmail(email);
          await router.push('/confirm');
        }
      } else if (signup) {
        // The address joins the email list once it has been confirmed (see
        // useAuth), so bots that never confirm stay off the list.
        capturePostHogEvent('Signup');
        setPendingConfirmationEmail(email);
        await router.push('/confirm');
      }

      setIsLoading(false);
    },
    [signup, email, password, signIn, signUp, router]
  );

  return (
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
        <label htmlFor="password" className="block text-gray-700">
          Password
        </label>
        <input
          type="password"
          name="password"
          id="password"
          className="input mt-2 w-full py-2"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {!signup ? (
          <div className="mt-2">
            <Link href="/reset" className="link text-sm">
              Forgot your password?
            </Link>
          </div>
        ) : null}
      </div>
      <button
        type="submit"
        className={`btn mt-6 w-full ${isLoading && 'cursor-wait opacity-50'}`}
        disabled={isLoading}
      >
        {signup ? 'Sign up' : 'Sign in'}
      </button>
    </form>
  );
}
