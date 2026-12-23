import { Descendant, Node } from 'slate';
import updateBacklinks from 'editor/backlinks/updateBacklinks';
import updateNote from 'lib/api/updateNote';
import loadNotesContent from 'lib/api/loadNotesContent';
import activeEditorsStore from 'lib/activeEditorsStore';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

jest.mock('lib/api/updateNote');
jest.mock('lib/api/loadNotesContent');
jest.mock('lib/api/loadBacklinkIndex');

const getLinkingContent = (text: string): Descendant[] => [
  {
    id: 'paragraph',
    type: ElementType.Paragraph,
    children: [
      { text },
      {
        id: 'link',
        type: ElementType.NoteLink,
        noteId: 'renamed',
        noteTitle: 'Old title',
        children: [{ text: 'Old title' }],
      },
      { text: '' },
    ],
  },
];

const getRenamedContent = (text: string) => [
  { children: [{ text }, { noteTitle: 'New title' }, { text: '' }] },
];

describe('updateBacklinks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(updateNote).mockResolvedValue({
      data: null,
      error: { code: '', message: '' },
    });
  });

  it('keeps text that is outside of a block', async () => {
    const [note] = Object.values(notes);
    const content: Descendant[] = [
      { text: 'loose' },
      {
        id: 'paragraph',
        type: ElementType.Paragraph,
        children: [
          { text: 'see ' },
          {
            id: 'link',
            type: ElementType.NoteLink,
            noteId: 'renamed',
            noteTitle: 'Old title',
            children: [{ text: 'Old title' }],
          },
          { text: '' },
        ],
      },
    ];
    store.getState().setBacklinkNotes({ [note.id]: { ...note, content } });
    jest
      .mocked(loadNotesContent)
      .mockResolvedValue(new Map([[note.id, content]]));

    await updateBacklinks('New title', 'renamed');

    expect(updateNote).toHaveBeenCalledTimes(1);
    const saved = jest.mocked(updateNote).mock.calls[0][0].content ?? [];
    expect(saved).toHaveLength(2);
    expect(Node.string(saved[0])).toBe('loose');
    expect(saved[1]).toMatchObject({
      children: [{ text: 'see ' }, { noteTitle: 'New title' }, { text: '' }],
    });
  });

  describe('when the note has been opened in this tab', () => {
    const [, note] = Object.values(notes);

    const rename = async () => {
      const content = getLinkingContent('edited elsewhere ');
      store.getState().setNotes({ [note.id]: note });
      store.getState().setBacklinkNotes({ [note.id]: { ...note, content } });
      jest
        .mocked(loadNotesContent)
        .mockResolvedValue(new Map([[note.id, content]]));
      activeEditorsStore.addActiveEditor(note.id);
      const editor = activeEditorsStore.getActiveEditor(note.id);
      editor.children = getLinkingContent('typed here ');

      await updateBacklinks('New title', 'renamed');

      expect(updateNote).toHaveBeenCalledTimes(1);
      const saved = jest.mocked(updateNote).mock.calls[0][0].content ?? [];
      expect(store.getState().notes[note.id].content).toEqual(saved);
      return { editor, saved };
    };

    it('keeps edits from another device if the note is closed', async () => {
      const { saved } = await rename();

      expect(saved).toMatchObject(getRenamedContent('edited elsewhere '));
    });

    it('keeps unsaved typing if the note is open', async () => {
      const closeNote = activeEditorsStore.markAsOpen(note.id);

      const { editor, saved } = await rename();
      closeNote();

      expect(saved).toMatchObject(getRenamedContent('typed here '));
      expect(editor.children).toEqual(saved);
    });
  });
});
