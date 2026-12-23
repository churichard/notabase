import type { NextApiRequest, NextApiResponse } from 'next';
import { MIN_APP_VERSION } from 'constants/appVersion';

/** Returns the oldest version of the app that can still be used. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).end('Method Not Allowed');
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ minVersion: MIN_APP_VERSION });
}
