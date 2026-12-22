import type { NextApiRequest, NextApiResponse } from 'next';
import handler from 'pages/api/onboarding';
import getAuthenticatedUser from 'lib/server/getAuthenticatedUser';

const mockFrom = jest.fn();
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (table: string) => mockFrom(table) }),
}));
jest.mock('lib/server/getAuthenticatedUser', () => jest.fn());

type DbError = { code?: string; message: string };
type NoteRow = { user_id: string; title: string };

// Stands in for the user's rows in the database
let onboardedAt: string | null;
let notes: NoteRow[];
let insertErrors: DbError[];
let updateErrors: DbError[];

const insertNotes = jest.fn(async (rows: NoteRow[]) => {
  const error = insertErrors.shift() ?? null;
  if (!error) {
    notes.push(...rows);
  }
  return { error };
});

const usersTable = {
  select: () => ({
    eq: () => ({
      single: async () => ({
        data: { onboarded_at: onboardedAt },
        error: null,
      }),
    }),
  }),
  update: (values: { onboarded_at: string }) => ({
    eq: async () => {
      const error = updateErrors.shift() ?? null;
      if (!error) {
        onboardedAt = values.onboarded_at;
      }
      return { error };
    },
  }),
};

const notesTable = {
  select: () => ({
    eq: (_column: string, userId: string) => ({
      limit: async (count: number) => ({
        data: notes.filter((note) => note.user_id === userId).slice(0, count),
        error: null,
      }),
    }),
  }),
  insert: insertNotes,
};

type MockRes = {
  statusCode: number;
  status: jest.Mock<MockRes, [number]>;
  json: jest.Mock;
  end: jest.Mock;
  setHeader: jest.Mock;
};

const callHandler = async (method = 'POST') => {
  const res: MockRes = {
    statusCode: 0,
    status: jest.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: jest.fn(),
    end: jest.fn(),
    setHeader: jest.fn(),
  };
  await handler(
    { method, headers: {}, body: { userId: 'someone-else' } } as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return res;
};

const STARTER_TITLES = ['Getting Started', 'Linked Note', 'Page Stacking'];
const getTitles = () => notes.map((note) => note.title);

describe('onboarding API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    onboardedAt = null;
    notes = [];
    insertErrors = [];
    updateErrors = [];
    mockFrom.mockImplementation((table: string) =>
      table === 'users' ? usersTable : notesTable
    );
    (getAuthenticatedUser as jest.Mock).mockResolvedValue({
      user: { id: 'user-1' },
      message: null,
    });
  });

  it('rejects other methods', async () => {
    const res = await callHandler('GET');

    expect(res.statusCode).toBe(405);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('rejects requests without a signed-in user', async () => {
    (getAuthenticatedUser as jest.Mock).mockResolvedValue({
      user: null,
      message: 'Not authenticated',
    });

    const res = await callHandler();

    expect(res.statusCode).toBe(401);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('creates the notes for the signed-in user on the first run', async () => {
    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(getTitles()).toEqual(STARTER_TITLES);
    expect(notes.every((note) => note.user_id === 'user-1')).toBe(true);
    expect(insertNotes).toHaveBeenCalledTimes(1);
    expect(onboardedAt).not.toBeNull();
  });

  it('does nothing on a repeat run, even if every note was deleted', async () => {
    await callHandler();
    const firstOnboardedAt = onboardedAt;
    notes = [];

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(notes).toEqual([]);
    expect(onboardedAt).toBe(firstOnboardedAt);
  });

  it('only marks the user as onboarded when they already have notes', async () => {
    notes = [{ user_id: 'user-1', title: 'My note' }];

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(getTitles()).toEqual(['My note']);
    expect(onboardedAt).not.toBeNull();
  });

  it('can be retried after a failed insert', async () => {
    insertErrors = [{ message: 'connection lost' }];

    const failed = await callHandler();
    expect(failed.statusCode).toBe(500);
    expect(onboardedAt).toBeNull();

    const retried = await callHandler();
    expect(retried.statusCode).toBe(204);
    expect(getTitles()).toEqual(STARTER_TITLES);
    expect(onboardedAt).not.toBeNull();
  });

  it('does not duplicate the notes when only marking the user failed', async () => {
    updateErrors = [{ message: 'connection lost' }];

    const failed = await callHandler();
    expect(failed.statusCode).toBe(500);

    const retried = await callHandler();
    expect(retried.statusCode).toBe(204);
    expect(getTitles()).toEqual(STARTER_TITLES);
    expect(onboardedAt).not.toBeNull();
  });

  it('succeeds when another request has just created the notes', async () => {
    insertErrors = [{ code: '23505', message: 'duplicate key value' }];

    const res = await callHandler();

    expect(res.statusCode).toBe(204);
    expect(onboardedAt).not.toBeNull();
  });
});
