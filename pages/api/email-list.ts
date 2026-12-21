import type { NextApiRequest, NextApiResponse } from 'next';
import { addToEmailList } from 'lib/server/emailList';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Invalid params' });
  }

  try {
    await addToEmailList(email);
    res.status(200).end();
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : 'There was a problem updating the email list.';
    res.status(500).json({ message });
  }
}
