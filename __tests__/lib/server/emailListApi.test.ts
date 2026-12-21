import type { NextApiRequest, NextApiResponse } from 'next';
import handler from 'pages/api/email-list';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';
import { addToEmailList } from 'lib/server/emailList';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({})),
}));
jest.mock('lib/server/getAuthenticatedUser', () => jest.fn());
jest.mock('lib/server/emailList', () => ({ addToEmailList: jest.fn() }));

const mockedGetAuthenticatedUser = getAuthenticatedUser as jest.Mock;
const mockUser = (user: Record<string, unknown> | null) =>
  mockedGetAuthenticatedUser.mockResolvedValue(
    user
      ? { user, message: null }
      : { user: null, message: 'Not authenticated' }
  );
const mockedAddToEmailList = addToEmailList as jest.Mock;

type MockRes = {
  statusCode: number;
  status: jest.Mock<MockRes, [number]>;
  json: jest.Mock<MockRes>;
  end: jest.Mock<MockRes>;
  setHeader: jest.Mock;
};

const createRes = (): MockRes => {
  const res: MockRes = {
    statusCode: 0,
    status: jest.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: jest.fn(() => res),
    end: jest.fn(() => res),
    setHeader: jest.fn(),
  };
  return res;
};

const callHandler = async (method = 'POST') => {
  const res = createRes();
  await handler(
    { method, headers: {} } as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return res;
};

describe('email list API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects other methods without crashing', async () => {
    const res = await callHandler('GET');

    expect(res.statusCode).toBe(405);
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(mockedGetAuthenticatedUser).not.toHaveBeenCalled();
  });

  it('rejects requests without a signed-in user', async () => {
    mockUser(null);

    const res = await callHandler();

    expect(res.statusCode).toBe(401);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });

  it('does not add unconfirmed addresses', async () => {
    mockUser({
      email: 'new@example.com',
      email_confirmed_at: null,
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(403);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });

  it('adds a newly confirmed address from the session', async () => {
    mockUser({
      email: 'new@example.com',
      email_confirmed_at: new Date().toISOString(),
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(mockedAddToEmailList).toHaveBeenCalledWith('new@example.com');
  });

  it('skips addresses confirmed long ago', async () => {
    mockUser({
      email: 'old@example.com',
      email_confirmed_at: '2022-01-01T00:00:00Z',
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });
});
