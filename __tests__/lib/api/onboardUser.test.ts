import onboardUser from 'lib/api/onboardUser';
import getAuthHeaders from 'lib/api/getAuthHeaders';
import supabaseMock from '__mocks__/supabase';

jest.mock('lib/api/getAuthHeaders', () => jest.fn());
jest.mock('utils/posthog', () => ({ capturePostHogException: jest.fn() }));

const mockUserData = (data: { onboarded_at: string | null } | null) =>
  supabaseMock.single.mockResolvedValueOnce({ data });

describe('onboardUser', () => {
  const originalFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock;
    (getAuthHeaders as jest.Mock).mockResolvedValue({
      Authorization: 'Bearer token',
    });
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('asks the server for starter notes if the user has not been onboarded', async () => {
    mockUserData({ onboarded_at: null });
    fetchMock.mockResolvedValue({ ok: true });

    await expect(onboardUser('1')).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith('/api/onboarding/', {
      method: 'POST',
      headers: { Authorization: 'Bearer token' },
    });
  });

  it.each([
    ['has already been onboarded', { onboarded_at: '2026-01-01T00:00:00Z' }],
    ['could not be loaded', null],
  ])('does not call the server if the user %s', async (_case, data) => {
    mockUserData(data);

    await expect(onboardUser('1')).resolves.toBe(false);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shares one request between overlapping calls', async () => {
    mockUserData({ onboarded_at: null });
    fetchMock.mockResolvedValue({ ok: true });

    await expect(
      Promise.all([onboardUser('1'), onboardUser('1')])
    ).resolves.toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // A later call checks the user again
    mockUserData({ onboarded_at: '2026-01-01T00:00:00Z' });
    await expect(onboardUser('1')).resolves.toBe(false);
  });

  it('does not throw if the request fails', async () => {
    mockUserData({ onboarded_at: null });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(onboardUser('1')).resolves.toBe(false);

    mockUserData({ onboarded_at: null });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(onboardUser('1')).resolves.toBe(false);
  });
});
