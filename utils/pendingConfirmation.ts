// The email address waiting for a confirmation code, kept in sessionStorage so
// /confirm can prefill it without putting the address in the URL.
const PENDING_CONFIRMATION_EMAIL_KEY = 'notabase-pending-confirmation-email';

export const setPendingConfirmationEmail = (email: string) =>
  sessionStorage.setItem(PENDING_CONFIRMATION_EMAIL_KEY, email);

export const getPendingConfirmationEmail = () =>
  sessionStorage.getItem(PENDING_CONFIRMATION_EMAIL_KEY);

export const clearPendingConfirmationEmail = () =>
  sessionStorage.removeItem(PENDING_CONFIRMATION_EMAIL_KEY);
