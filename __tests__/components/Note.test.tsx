import { act, fireEvent, render, screen } from '@testing-library/react';
import { Editor, Transforms } from 'slate';
import Note from 'components/Note';
import activeEditorsStore from 'lib/activeEditorsStore';
import updateNote, { NoteUpdate } from 'lib/api/updateNote';
import { saveAllNotes } from 'lib/noteSaver';
import { store } from 'lib/store';
import { AuthContext } from 'utils/useAuth';
import nextRouterMock from '__mocks__/next-router';
import notes from '__fixtures__/notes';

jest.mock('lib/api/updateNote', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const NOTE_ID = 'note-0';

describe('Note', () => {
  const updateNoteMock = updateNote as unknown as jest.Mock;
  let pendingSaves: ((response: { error: unknown }) => void)[];

  const renderNote = async () => {
    const auth = {
      isLoaded: true,
      user: {
        id: '1',
        app_metadata: {},
        user_metadata: {},
        aud: '',
        created_at: new Date().toISOString(),
      },
      signIn: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
    };
    render(
      <AuthContext.Provider value={auth}>
        <Note noteId={NOTE_ID} />
      </AuthContext.Provider>
    );
    await advance(0);
  };

  const advance = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  const typeInEditor = (text: string) =>
    act(async () => {
      const editor = activeEditorsStore.getActiveEditor(NOTE_ID);
      Transforms.insertText(editor, text, { at: Editor.end(editor, []) });
    });

  const typeTitle = (title: string) => {
    const element = screen.getByTestId('note-title');
    element.textContent = title;
    fireEvent.input(element);
  };

  const finishSave = (index: number, error: unknown = null) =>
    act(async () => pendingSaves[index]({ error }));

  const getSave = (index: number): NoteUpdate =>
    updateNoteMock.mock.calls[index][0];

  const getSavedText = (index: number) =>
    JSON.stringify(getSave(index).content);

  const hasUnsavedChangesWarning = () =>
    !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  beforeEach(() => {
    jest.useFakeTimers();
    pendingSaves = [];
    updateNoteMock.mockReset();
    updateNoteMock.mockImplementation(
      () => new Promise((resolve) => pendingSaves.push(resolve))
    );

    const router = {
      pathname: '/app/note/[noteId]',
      query: { noteId: NOTE_ID },
      asPath: '',
      push: jest.fn(),
      events: { on: jest.fn(), off: jest.fn(), emit: jest.fn() },
    };
    nextRouterMock.useRouter.mockImplementation(() => router);

    act(() => {
      store.getState().setNotes(notes);
      store.getState().setNoteContentLoaded(NOTE_ID, true);
      store.getState().setIsBacklinkIndexLoaded(true);
    });
  });

  afterEach(async () => {
    // Changes are still saved after a note is closed, so finish saving them
    updateNoteMock.mockResolvedValue({ error: null });
    pendingSaves.forEach((resolve) => resolve({ error: null }));
    await act(async () => void (await saveAllNotes()));
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('saves an edit once', async () => {
    await renderNote();
    await typeInEditor('first');
    expect(hasUnsavedChangesWarning()).toBe(true);

    await advance(1000);
    expect(getSavedText(0)).toContain('first');

    await finishSave(0);
    expect(hasUnsavedChangesWarning()).toBe(false);

    await advance(5000);
    expect(updateNoteMock).toHaveBeenCalledTimes(1);
  });

  it('saves content typed while a save is in flight', async () => {
    await renderNote();
    await typeInEditor('first');
    await advance(1000);

    await typeInEditor(' second');
    await finishSave(0);
    expect(hasUnsavedChangesWarning()).toBe(true);

    await advance(1000);
    expect(updateNoteMock).toHaveBeenCalledTimes(2);
    expect(getSavedText(1)).toContain('first second');

    await finishSave(1);
    expect(hasUnsavedChangesWarning()).toBe(false);
  });

  it('saves a title typed while a save is in flight', async () => {
    await renderNote();
    typeTitle('First');
    await advance(1000);
    expect(getSave(0).title).toBe('First');

    typeTitle('Second');
    await finishSave(0);
    expect(hasUnsavedChangesWarning()).toBe(true);

    await advance(1000);
    expect(updateNoteMock).toHaveBeenCalledTimes(2);
    expect(getSave(1).title).toBe('Second');

    await finishSave(1);
    expect(hasUnsavedChangesWarning()).toBe(false);
  });

  it('saves content typed while a title save is in flight', async () => {
    await renderNote();
    typeTitle('First');
    await advance(1000);
    expect(getSave(0).content).toBeUndefined();

    await typeInEditor('content');
    await finishSave(0);
    await advance(1000);

    expect(updateNoteMock).toHaveBeenCalledTimes(2);
    expect(getSavedText(1)).toContain('content');
    expect(getSave(1).title).toBeUndefined();
  });

  it('keeps the unsaved changes warning when a save fails', async () => {
    await renderNote();
    await typeInEditor('first');
    await advance(1000);
    await finishSave(0, { code: 'unknown', message: 'offline' });

    expect(hasUnsavedChangesWarning()).toBe(true);
  });
});
