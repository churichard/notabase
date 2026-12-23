import { Descendant, Node } from 'slate';
import deleteBacklinks from 'editor/backlinks/deleteBacklinks';
import loadNotesContent from 'lib/api/loadNotesContent';
import updateNote from 'lib/api/updateNote';
import activeEditorsStore from 'lib/activeEditorsStore';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

jest.mock('lib/api/loadNotesContent');
jest.mock('lib/api/loadBacklinkIndex');
jest.mock('lib/api/updateNote');

const getLinkingContent = (text: string): Descendant[] => [
  {
    id: 'paragraph',
    type: ElementType.Paragraph,
    children: [
      { text },
      {
        id: 'link',
        type: ElementType.NoteLink,
        noteId: 'deleted',
        noteTitle: 'Title',
        children: [{ text: 'Title' }],
      },
      { text: '' },
    ],
  },
];

describe('deleteBacklinks', () => {
  const [note] = Object.values(notes);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const deleteLinkedNote = async () => {
    const content = getLinkingContent('edited elsewhere ');
    store.getState().setNotes({ [note.id]: note });
    store.getState().setBacklinkNotes({ [note.id]: { ...note, content } });
    jest
      .mocked(loadNotesContent)
      .mockResolvedValue(new Map([[note.id, content]]));
    activeEditorsStore.addActiveEditor(note.id);
    const editor = activeEditorsStore.getActiveEditor(note.id);
    editor.children = getLinkingContent('typed here ');

    await deleteBacklinks('deleted');

    expect(updateNote).toHaveBeenCalledTimes(1);
    const saved = jest.mocked(updateNote).mock.calls[0][0].content;
    expect(store.getState().notes[note.id].content).toEqual(saved);
    return { editor, saved };
  };

  it('keeps edits from another device if the note is closed', async () => {
    const { saved } = await deleteLinkedNote();

    expect(saved).toMatchObject([
      { children: [{ text: 'edited elsewhere Title' }] },
    ]);
  });

  it('keeps unsaved typing if the note is open', async () => {
    const closeNote = activeEditorsStore.markAsOpen(note.id);

    const { editor, saved } = await deleteLinkedNote();
    closeNote();

    expect(saved).toMatchObject([{ children: [{ text: 'typed here Title' }] }]);
    expect(Node.string(editor)).toBe('typed here Title');
  });
});
