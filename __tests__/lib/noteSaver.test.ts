import type { Descendant } from 'slate';
import { toast } from 'react-toastify';
import updateBacklinks from 'editor/backlinks/updateBacklinks';
import updateNote, { type NoteUpdate } from 'lib/api/updateNote';
import {
  changeNote,
  getUnsavedChanges,
  saveAllNotes,
  updateUnsavedContent,
} from 'lib/noteSaver';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

jest.mock('lib/api/updateNote');
jest.mock('editor/backlinks/updateBacklinks');
jest.mock('react-toastify', () => ({
  toast: { error: jest.fn(), warn: jest.fn(), dismiss: jest.fn() },
}));

const [NOTE_ID, OTHER_NOTE_ID] = Object.keys(notes);
const SAVED = { error: null, status: 200 };
const OFFLINE = { error: { message: 'Failed to fetch' }, status: 0 };
const DUPLICATE_TITLE = { error: { code: '23505' }, status: 409 };

const createContent = (text: string): Descendant[] => [
  { id: 'paragraph', type: ElementType.Paragraph, children: [{ text }] },
];

describe('noteSaver', () => {
  const updateNoteMock = updateNote as unknown as jest.Mock;
  const updateBacklinksMock = jest.mocked(updateBacklinks);
  let finishSaves: ((response: unknown) => void)[];

  const holdSaves = () =>
    updateNoteMock.mockImplementation(
      () => new Promise((resolve) => finishSaves.push(resolve))
    );

  const finishSave = async (index: number, response: unknown) => {
    finishSaves[index](response);
    await jest.advanceTimersByTimeAsync(0);
  };

  const getSaves = (): NoteUpdate[] =>
    updateNoteMock.mock.calls.map(([note]) => note);

  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    finishSaves = [];
    updateNoteMock.mockResolvedValue(SAVED);
    store.getState().setNotes(notes);
  });

  afterEach(async () => {
    updateNoteMock.mockResolvedValue(SAVED);
    updateBacklinksMock.mockResolvedValue();
    finishSaves.forEach((finish) => finish(SAVED));
    expect(await saveAllNotes()).toBe(true);
    jest.useRealTimers();
  });

  it('waits until the user stops typing', async () => {
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(900);
    changeNote(NOTE_ID, { content: createContent('ab') });
    await jest.advanceTimersByTimeAsync(900);
    expect(updateNote).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(100);
    expect(getSaves()).toEqual([{ id: NOTE_ID, content: createContent('ab') }]);
  });

  it('sends one save of a note at a time', async () => {
    holdSaves();
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(1000);
    changeNote(NOTE_ID, { content: createContent('ab') });
    await jest.advanceTimersByTimeAsync(10_000);
    expect(updateNote).toHaveBeenCalledTimes(1);

    await finishSave(0, SAVED);
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves()[1].content).toEqual(createContent('ab'));
  });

  it("doesn't hold up saves of other notes", async () => {
    holdSaves();
    changeNote(NOTE_ID, { content: createContent('a') });
    changeNote(OTHER_NOTE_ID, { content: createContent('b') });
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves().map(({ id }) => id)).toEqual([NOTE_ID, OTHER_NOTE_ID]);
  });

  it('retries with longer and longer delays', async () => {
    updateNoteMock.mockResolvedValue(OFFLINE);
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(1000);
    expect(updateNote).toHaveBeenCalledTimes(1);

    for (const [i, delay] of [2, 4, 8, 16, 32, 60, 60].entries()) {
      await jest.advanceTimersByTimeAsync(delay * 1000 - 1);
      expect(updateNote).toHaveBeenCalledTimes(i + 1);
      await jest.advanceTimersByTimeAsync(1);
      expect(updateNote).toHaveBeenCalledTimes(i + 2);
    }
    expect(toast.error).toHaveBeenCalledTimes(1);

    updateNoteMock.mockResolvedValue(SAVED);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();
    expect(toast.dismiss).toHaveBeenCalledWith(`note-save-error-${NOTE_ID}`);
  });

  it.each([401, 408, 429, 500, 503])('retries after a %i', async (status) => {
    updateNoteMock.mockResolvedValueOnce({ error: {}, status });
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(3000);
    expect(updateNote).toHaveBeenCalledTimes(2);
  });

  it('retries as soon as the browser is back online', async () => {
    updateNoteMock.mockResolvedValue(OFFLINE);
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(1000);

    updateNoteMock.mockResolvedValue(SAVED);
    window.dispatchEvent(new Event('online'));
    await jest.advanceTimersByTimeAsync(0);
    expect(updateNote).toHaveBeenCalledTimes(2);
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();
  });

  it('retries with the latest changes', async () => {
    updateNoteMock.mockResolvedValue(OFFLINE);
    changeNote(NOTE_ID, { title: 'New title' });
    await jest.advanceTimersByTimeAsync(1000);
    changeNote(NOTE_ID, { content: createContent('later') });
    await jest.advanceTimersByTimeAsync(1000);

    expect(getSaves()[1]).toEqual({
      id: NOTE_ID,
      title: 'New title',
      content: createContent('later'),
    });
  });

  it("waits for an edit if saving again can't work", async () => {
    updateNoteMock.mockResolvedValue(DUPLICATE_TITLE);
    changeNote(NOTE_ID, { title: 'Taken' });
    await jest.advanceTimersByTimeAsync(300_000);
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining('already a note called Taken'),
      expect.anything()
    );
    expect(await saveAllNotes()).toBe(false);

    updateNoteMock.mockResolvedValue(SAVED);
    changeNote(NOTE_ID, { title: 'Free' });
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves().at(-1)?.title).toBe('Free');
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();
  });

  it('saves an edit made while a save was being rejected', async () => {
    holdSaves();
    changeNote(NOTE_ID, { title: 'Taken' });
    await jest.advanceTimersByTimeAsync(1000);
    changeNote(NOTE_ID, { title: 'Free' });
    await finishSave(0, DUPLICATE_TITLE);
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves()[1].title).toBe('Free');
  });

  it("retries if links to the note couldn't be updated", async () => {
    updateBacklinksMock.mockRejectedValueOnce(new Error());
    changeNote(NOTE_ID, { title: 'New title' });
    await jest.advanceTimersByTimeAsync(1000);
    expect(getUnsavedChanges(NOTE_ID)).toBeDefined();

    await jest.advanceTimersByTimeAsync(2000);
    expect(updateBacklinks).toHaveBeenCalledTimes(2);
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();
  });

  it('stops retrying links that keep failing', async () => {
    updateBacklinksMock.mockRejectedValue(new Error());
    changeNote(NOTE_ID, { title: 'New title' });
    await jest.advanceTimersByTimeAsync(600_000);
    expect(updateBacklinks).toHaveBeenCalledTimes(6);
  });

  it("saves its own copy, since reloading notes empties the store's", async () => {
    changeNote(NOTE_ID, { content: createContent('a') });
    store.getState().updateNote({ id: NOTE_ID, content: [] });
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves()[0].content).toEqual(createContent('a'));
  });

  it('saves content that was changed outside of the editor', async () => {
    updateUnsavedContent(NOTE_ID, createContent('not edited by the user'));
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();

    changeNote(NOTE_ID, { content: createContent('old link') });
    updateUnsavedContent(NOTE_ID, createContent('new link'));
    await jest.advanceTimersByTimeAsync(1000);
    expect(getSaves()[0].content).toEqual(createContent('new link'));
  });

  it('forgets a note that was deleted', async () => {
    changeNote(NOTE_ID, { content: createContent('a') });
    store.getState().deleteNote(NOTE_ID);
    await jest.advanceTimersByTimeAsync(1000);
    expect(updateNote).not.toHaveBeenCalled();
    expect(getUnsavedChanges(NOTE_ID)).toBeUndefined();
  });

  it('saves everything at once, including edits during a save', async () => {
    holdSaves();
    changeNote(NOTE_ID, { content: createContent('a') });
    await jest.advanceTimersByTimeAsync(1000);
    changeNote(NOTE_ID, { content: createContent('ab') });

    const result = saveAllNotes();
    await finishSave(0, SAVED);
    expect(getSaves()[1].content).toEqual(createContent('ab'));
    await finishSave(1, SAVED);
    expect(await result).toBe(true);
  });
});
