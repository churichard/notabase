import { createHash } from 'crypto';

const EMAIL_LIST_ID = 'bc3bdbe2-f3de-11eb-96e5-06b4694bee2a';
const EMAIL_OCTOPUS_API = 'https://emailoctopus.com/api';

export const addToEmailList = async (email: string) => {
  return fetch(`${EMAIL_OCTOPUS_API}/1.5/lists/${EMAIL_LIST_ID}/contacts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.EMAILOCTOPUS_KEY,
      email_address: email,
      status: 'SUBSCRIBED',
    }),
  });
};

/**
 * Permanently deletes the contact from the mailing list. EmailOctopus accepts
 * the MD5 hash of the lowercased email address as the contact id. A contact
 * that isn't on the list counts as removed.
 */
export const removeFromEmailList = async (email: string) => {
  const apiKey = process.env.EMAILOCTOPUS_KEY;
  if (!apiKey) {
    throw new Error('EMAILOCTOPUS_KEY is not set');
  }

  const contactId = createHash('md5')
    .update(email.trim().toLowerCase())
    .digest('hex');
  const url = `${EMAIL_OCTOPUS_API}/1.6/lists/${EMAIL_LIST_ID}/contacts/${contactId}?api_key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, { method: 'DELETE' });
  if (res.ok) {
    return;
  }

  // Only a "contact not found" error means the address is already off the
  // list. A bare 404 could also mean a wrong list id or a retired endpoint.
  const error = (await res.json().catch(() => null))?.error;
  if (error?.code === 'MEMBER_NOT_FOUND') {
    return;
  }

  throw new Error(
    error?.message ??
      `Failed to remove email from mailing list (status ${res.status})`
  );
};
