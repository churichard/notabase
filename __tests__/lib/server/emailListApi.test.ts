import type { NextApiRequest, NextApiResponse } from 'next';
import handler from 'pages/api/email-list';
import { getUserFromRequest } from 'lib/server/auth';
import { addToEmailList } from 'lib/server/emailList';
import { getSafeRedirectPath } from 'lib/server/redirectPath';

jest.mock('lib/server/auth', () => ({ getUserFromRequest: jest.fn() }));
jest.mock('lib/server/emailList', () => ({ addToEmailList: jest.fn() }));

const mockedGetUser = getUserFromRequest as jest.Mock;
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
    expect(mockedGetUser).not.toHaveBeenCalled();
  });

  it('rejects requests without a signed-in user', async () => {
    mockedGetUser.mockResolvedValue(null);

    const res = await callHandler();

    expect(res.statusCode).toBe(401);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });

  it('does not add unconfirmed addresses', async () => {
    mockedGetUser.mockResolvedValue({
      email: 'new@example.com',
      email_confirmed_at: null,
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(403);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });

  it('adds a newly confirmed address from the session', async () => {
    mockedGetUser.mockResolvedValue({
      email: 'new@example.com',
      email_confirmed_at: new Date().toISOString(),
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(mockedAddToEmailList).toHaveBeenCalledWith('new@example.com');
  });

  it('skips addresses confirmed long ago', async () => {
    mockedGetUser.mockResolvedValue({
      email: 'old@example.com',
      email_confirmed_at: '2022-01-01T00:00:00Z',
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(mockedAddToEmailList).not.toHaveBeenCalled();
  });
});

describe('getSafeRedirectPath', () => {
  it.each([
    ['/app/note/1', '/app/note/1'],
    ['//evil.example.com', '/app'],
    ['https://evil.example.com', '/app'],
    [undefined, '/app'],
  ])('maps %p to %p', (input, expected) => {
    expect(getSafeRedirectPath(input)).toBe(expected);
  });
});
