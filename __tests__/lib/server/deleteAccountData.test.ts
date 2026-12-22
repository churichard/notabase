import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteAccountData } from 'lib/server/deleteAccountData';
import { removeFromEmailList } from 'lib/server/emailList';
import type { Database } from 'types/supabase';

type Result = { data?: unknown; error: { message: string } | null };

const createDeps = () => {
  const calls: string[] = [];
  const tableResults: Record<string, Result> = {};
  const listResults: Result[] = [];

  const query = (table: string, op: string) => ({
    eq: jest.fn((column: string, value: string) => {
      calls.push(`${op} ${table} ${column}=${value}`);
      return Promise.resolve(
        tableResults[`${op} ${table}`] ?? { data: null, error: null }
      );
    }),
  });

  const supabase = {
    from: jest.fn((table: string) => ({
      update: jest.fn(() => query(table, 'update')),
      delete: jest.fn(() => query(table, 'delete')),
    })),
    storage: {
      from: jest.fn(() => ({
        list: jest.fn((folder: string) => {
          calls.push(`list ${folder}`);
          return Promise.resolve(
            listResults.shift() ?? { data: [], error: null }
          );
        }),
        remove: jest.fn((paths: string[]) => {
          calls.push(`remove assets ${paths.join(',')}`);
          return Promise.resolve({ data: null, error: null });
        }),
      })),
    },
    auth: {
      admin: {
        deleteUser: jest.fn((id: string) => {
          calls.push(`delete auth user ${id}`);
          return Promise.resolve({ data: null, error: null });
        }),
      },
    },
  };

  const removeEmail = jest.fn((email: string) => {
    calls.push(`remove email ${email}`);
    return Promise.resolve();
  });

  return {
    calls,
    tableResults,
    listResults,
    supabase,
    removeEmail,
    deps: {
      supabase: supabase as unknown as SupabaseClient<Database>,
      removeFromEmailList: removeEmail,
    },
  };
};

describe('deleteAccountData', () => {
  const account = {
    userId: 'user-1',
    email: 'person@example.com',
  };

  it('removes the mailing-list contact, files and rows before the auth user', async () => {
    const { calls, listResults, deps } = createDeps();
    listResults.push({
      data: [
        { id: 'a', name: 'one.png' },
        { id: 'b', name: 'two.png' },
      ],
      error: null,
    });

    await deleteAccountData(account, deps);

    expect(calls).toEqual([
      'remove email person@example.com',
      'list user-1',
      'remove assets user-1/one.png,user-1/two.png',
      'list user-1',
      'list suspended/user-1',
      'update users id=user-1',
      'delete subscriptions user_id=user-1',
      'delete sites user_id=user-1',
      'delete notes user_id=user-1',
      'delete users id=user-1',
      'delete auth user user-1',
    ]);
  });

  it('skips the mailing list when there is no email', async () => {
    const { removeEmail, supabase, deps } = createDeps();

    await deleteAccountData({ userId: 'user-1', email: undefined }, deps);

    expect(removeEmail).not.toHaveBeenCalled();
    expect(supabase.auth.admin.deleteUser).toHaveBeenCalledWith('user-1');
  });

  it('keeps the account when the mailing list fails', async () => {
    const { calls, supabase, removeEmail, deps } = createDeps();
    removeEmail.mockRejectedValueOnce(new Error('EmailOctopus is down'));

    await expect(deleteAccountData(account, deps)).rejects.toThrow(
      'EmailOctopus is down'
    );
    expect(calls).toEqual([]);
    expect(supabase.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it('keeps the account when a database delete fails', async () => {
    const { tableResults, supabase, deps } = createDeps();
    tableResults['delete notes'] = { error: { message: 'notes failed' } };

    await expect(deleteAccountData(account, deps)).rejects.toThrow(
      'notes failed'
    );
    expect(supabase.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes a suspended user's files", async () => {
    const { calls, listResults, deps } = createDeps();
    listResults.push(
      { data: [], error: null },
      { data: [{ id: 'a', name: 'one.png' }], error: null }
    );

    await deleteAccountData(account, deps);

    expect(calls).toContain('remove assets suspended/user-1/one.png');
  });

  it('ignores folder entries when deleting files', async () => {
    const { calls, listResults, deps } = createDeps();
    listResults.push({
      data: [{ id: null, name: 'folder' }],
      error: null,
    });

    await deleteAccountData(account, deps);

    expect(calls.filter((call) => call.startsWith('remove assets'))).toEqual(
      []
    );
  });
});

describe('removeFromEmailList', () => {
  const originalKey = process.env.EMAILOCTOPUS_KEY;
  const fetchMock = jest.fn();

  beforeEach(() => {
    process.env.EMAILOCTOPUS_KEY = 'test-key';
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterAll(() => {
    process.env.EMAILOCTOPUS_KEY = originalKey;
  });

  it('deletes the contact by the MD5 of the lowercased email', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });

    await removeFromEmailList(' Person@Example.com ');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://emailoctopus.com/api/1.6/lists/bc3bdbe2-f3de-11eb-96e5-06b4694bee2a/contacts/7de8517bce4457e8390aa4006a1880fb?api_key=test-key',
      { method: 'DELETE' }
    );
  });

  it('treats a contact that is not on the list as removed', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve({
          error: { code: 'MEMBER_NOT_FOUND', message: 'Not found' },
        }),
    });

    await expect(
      removeFromEmailList('person@example.com')
    ).resolves.toBeUndefined();
  });

  it('throws on a 404 without a contact-not-found code', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      json: () => Promise.reject(new Error('not json')),
    });

    await expect(removeFromEmailList('person@example.com')).rejects.toThrow(
      'status 404'
    );
  });

  it('throws on other errors', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: () =>
        Promise.resolve({
          error: { code: 'API_KEY_INVALID', message: 'Invalid API key' },
        }),
    });

    await expect(removeFromEmailList('person@example.com')).rejects.toThrow(
      'Invalid API key'
    );
  });
});
