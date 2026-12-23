import { act, fireEvent, render, screen } from '@testing-library/react';
import OutdatedAppModal from 'components/OutdatedAppModal';
import { APP_VERSION, MIN_APP_VERSION } from 'constants/appVersion';
import updateNote from 'lib/api/updateNote';
import { changeNote, saveAllNotes } from 'lib/noteSaver';
import { store } from 'lib/store';
import notes from '__fixtures__/notes';

jest.mock('lib/api/updateNote');

const [NOTE_ID] = Object.keys(notes);

describe('OutdatedAppModal', () => {
  const updateNoteMock = updateNote as unknown as jest.Mock;
  const fetchMock = jest.fn();
  const originalFetch = global.fetch;

  const setMinVersion = (minVersion: unknown) =>
    fetchMock.mockResolvedValue({ json: async () => ({ minVersion }) });

  const advance = (ms: number) =>
    act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

  const renderModal = async () => {
    // Dialogs are rendered inside of this element
    render(
      <div id="app-container">
        <OutdatedAppModal />
      </div>
    );
    await advance(0);
  };

  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = fetchMock.mockReset();
    updateNoteMock.mockReset().mockResolvedValue({ error: null, status: 200 });
    store.getState().setNotes(notes);
  });

  afterEach(async () => {
    updateNoteMock.mockResolvedValue({ error: null, status: 200 });
    await act(async () => void (await saveAllNotes()));
    jest.useRealTimers();
    global.fetch = originalFetch;
  });

  it('never makes the current version outdated', () => {
    expect(MIN_APP_VERSION).toBeLessThanOrEqual(APP_VERSION);
  });

  it.each([APP_VERSION, undefined, 'x'])(
    'does nothing if the minimum version is %s',
    async (minVersion) => {
      setMinVersion(minVersion);
      await renderModal();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }
  );

  it('checks again after coming online', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await renderModal();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    setMinVersion(APP_VERSION + 1);
    window.dispatchEvent(new Event('online'));
    await advance(0);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('checks at most once a minute when the user returns to the tab', async () => {
    setMinVersion(APP_VERSION);
    await renderModal();
    document.dispatchEvent(new Event('visibilitychange'));
    await advance(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new Event('visibilitychange'));
    await advance(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('saves changes right away and stays open', async () => {
    changeNote(NOTE_ID, { title: 'New title' });
    setMinVersion(APP_VERSION + 1);
    await renderModal();
    expect(updateNote).toHaveBeenCalledWith({
      id: NOTE_ID,
      title: 'New title',
    });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it("goes back to the note only while changes can't be saved", async () => {
    updateNoteMock.mockResolvedValue({ error: { code: '23505' }, status: 409 });
    changeNote(NOTE_ID, { title: 'Taken' });
    setMinVersion(APP_VERSION + 1);
    await renderModal();
    expect(screen.queryByText('Back to note')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Reload'));
    await advance(0);
    fireEvent.click(screen.getByText('Back to note'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    updateNoteMock.mockResolvedValue({ error: null, status: 200 });
    act(() => changeNote(NOTE_ID, { title: 'Free' }));
    await advance(1000);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
